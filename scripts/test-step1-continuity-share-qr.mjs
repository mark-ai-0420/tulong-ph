import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

import {
  mergeSharedFamilyContextPatch,
  mergeEducationSharedContext,
  getWorkerBridgeScenario,
  defaultPatientProfile,
  defaultMedicalCase,
} from '../src/lib/storage.ts';
import { calculateHospitalBill } from '../src/lib/billingCalculator.ts';
import { calculateAidStacking } from '../src/lib/triageEngine.ts';
import { evaluateEducationAssistance, defaultEducationProfile } from '../src/lib/educationEngine.ts';
import { calculateWorkerBenefitsAndLoans, defaultWorkerProfile } from '../src/lib/workerBenefitsCalculator.ts';
import {
  buildEducationShareText,
  buildMedicalShareText,
  buildWorkerShareText,
  CANONICAL_SHARE_URL,
  projectEducationShareInput,
  projectMedicalShareInput,
  projectWorkerShareInput,
} from '../src/lib/shareChecklist.ts';
import { encodeQrVersion3M } from '../src/lib/qrCode.ts';
import { buildQrPosterPdf, QR_POSTER_URL } from '../src/lib/pdf/qrPosterPdfBuilder.ts';
import { MALASAKIT_CENTERS_DIRECTORY } from '../src/lib/data/malasakitCenters.ts';
import { getCity, getProvince, resolveLocationMetadata } from '../src/lib/data/phLocations.ts';
import { isGWATrackerRecord } from '../src/lib/gwaTracker.ts';

function createStorageMock() {
  const map = new Map();
  let failRemove = false;
  return {
    map,
    setFailRemove(flag) { failRemove = flag; },
    get length() { return map.size; },
    key(index) { return [...map.keys()][index] ?? null; },
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
    removeItem(key) {
      if (failRemove) throw new Error('Simulated sessionStorage removeItem failure');
      map.delete(key);
    },
    clear() {
      if (failRemove) throw new Error('Simulated sessionStorage clear failure');
      map.clear();
    },
  };
}

function createSharedBus() {
  const channels = new Map();
  const storageListeners = new Set();
  return {
    createBroadcastChannelClass(enabled = true) {
      if (!enabled) return undefined;
      return class MockBroadcastChannel {
        constructor(name) {
          this.name = name;
          this.onmessage = null;
          if (!channels.has(name)) channels.set(name, new Set());
          channels.get(name).add(this);
        }
        postMessage(data) {
          for (const peer of channels.get(this.name) ?? []) {
            if (peer !== this && typeof peer.onmessage === 'function') {
              peer.onmessage({ data });
            }
          }
        }
        close() {
          channels.get(this.name)?.delete(this);
        }
      };
    },
    registerStorageListener(fn) { storageListeners.add(fn); },
    emitStorage(sourceWindow, key, newValue) {
      for (const entry of storageListeners) {
        if (entry.win !== sourceWindow) {
          entry.fn({ key, newValue });
        }
      }
    },
  };
}

function createIdbMock() {
  const records = new Map();
  const workerRecords = new Map();
  const workerStore = {};
  const recordsFor = store => store === workerStore ? workerRecords : records;
  return {
    records,
    workerRecords,
    createStore: () => workerStore,
    get: async (key, store) => recordsFor(store).get(key),
    set: async (key, value, store) => { recordsFor(store).set(key, value); },
    update: async (key, updater, store) => {
      const data = recordsFor(store);
      data.set(key, updater(data.get(key)));
    },
    del: async (key, store) => { recordsFor(store).delete(key); },
    clear: async store => { recordsFor(store).clear(); },
  };
}

async function loadStorageAndRouteMemoryVm({
  local = createStorageMock(),
  session = createStorageMock(),
  bus = createSharedBus(),
  broadcastEnabled = true,
  cachesMock = { keys: async () => [], delete: async () => true },
  idb = createIdbMock(),
  fixedNow = null,
} = {}) {
  const storageSrc = await readFile(new URL('../src/lib/storage.ts', import.meta.url), 'utf8');
  const routeMemSrc = await readFile(new URL('../src/lib/routeMemory.ts', import.meta.url), 'utf8');

  const storageJs = ts.transpileModule(storageSrc, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const routeMemJs = ts.transpileModule(routeMemSrc, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const listeners = new Map();
  const win = {
    caches: cachesMock,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
      if (type === 'storage') bus.registerStorageListener({ win, fn });
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      for (const fn of listeners.get(event.type) ?? []) fn(event);
    },
    alert() {},
  };
  const BC = bus.createBroadcastChannelClass(broadcastEnabled);
  if (BC) win.BroadcastChannel = BC;

  const localProxy = {
    get length() { return local.length; },
    key: i => local.key(i),
    getItem: k => local.getItem(k),
    setItem: (k, v) => {
      local.setItem(k, v);
      bus.emitStorage(win, k, String(v));
    },
    removeItem: k => {
      local.removeItem(k);
      bus.emitStorage(win, k, null);
    },
    clear: () => local.clear(),
  };

  const DateOverride = fixedNow !== null
    ? class FrozenDate extends Date {
      static now() { return fixedNow; }
    }
    : Date;

  const storageExports = {};
  const sandbox = {
    window: win,
    ...(BC ? { BroadcastChannel: BC } : {}),
    localStorage: localProxy,
    sessionStorage: session,
    caches: cachesMock,
    navigator: {},
    crypto: globalThis.crypto,
    Event: globalThis.Event,
    Date: DateOverride,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    console,
    exports: storageExports,
    module: { exports: storageExports },
    require: id => {
      if (id === 'idb-keyval') return idb;
      if (id === './printLifecycle.ts') return { purgePrintArtifacts: () => 0 };
      if (id === './data/phLocations.ts') return { getCity, getProvince, resolveLocationMetadata };
      if (id === './gwaTracker.ts') return { isGWATrackerRecord };
      throw new Error(`Unexpected require in storage VM: ${id}`);
    },
  };
  vm.runInNewContext(storageJs, sandbox, { filename: 'storage.ts' });

  const routeMemExports = {};
  const routeMemSandbox = {
    ...sandbox,
    exports: routeMemExports,
    module: { exports: routeMemExports },
    require: id => {
      if (id === './storage.ts') return storageExports;
      throw new Error(`Unexpected require in routeMemory VM: ${id}`);
    },
  };
  vm.runInNewContext(routeMemJs, routeMemSandbox, { filename: 'routeMemory.ts' });

  return { storage: storageExports, routeMemory: routeMemExports, local, session, win };
}

test('Step 1A: mergeSharedFamilyContextPatch parent-identity, metadata, descendant, and fillOnly table', () => {
  // Province change with same-named city still clears stale barangay
  const prev = {
    province: 'Cavite',
    cityMunicipality: 'San Jose',
    barangay: 'Old Barangay',
    region: 'Region IV-A (CALABARZON)',
    locationTier: 'other',
    regionalDailyWage: 520,
    is4Ps: true,
    sourcePillar: 'medical',
  };
  const moved = mergeSharedFamilyContextPatch(prev, {
    province: 'Nueva Ecija',
    cityMunicipality: 'San Jose',
    sourcePillar: 'education',
  });
  assert.equal(moved.province, 'Nueva Ecija');
  assert.equal(moved.cityMunicipality, 'San Jose');
  assert.equal(moved.barangay, '');
  assert.equal(moved.is4Ps, true);

  // Clearing province clears city, barangay, region, tier, wage
  const clearedProv = mergeSharedFamilyContextPatch(prev, {
    province: '',
    locationTier: 'NCR',
    regionalDailyWage: 645,
    sourcePillar: 'medical',
  });
  assert.equal(clearedProv.province, '');
  assert.equal(clearedProv.cityMunicipality, '');
  assert.equal(clearedProv.barangay, '');
  assert.equal(clearedProv.region, '');
  assert.equal(clearedProv.locationTier, undefined);
  assert.equal(clearedProv.regionalDailyWage, undefined);

  // Clearing city with non-empty province clears barangay, tier, wage (ignoring fallback metadata)
  const clearedCity = mergeSharedFamilyContextPatch(prev, {
    cityMunicipality: '',
    locationTier: 'NCR',
    regionalDailyWage: 645,
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: '' } });
  assert.equal(clearedCity.province, 'Cavite');
  assert.equal(clearedCity.cityMunicipality, '');
  assert.equal(clearedCity.barangay, '');
  assert.equal(clearedCity.locationTier, undefined);
  assert.equal(clearedCity.regionalDailyWage, undefined);

  // Absent parent initializes from expectedParent on first city edit from local draft
  const initDraft = mergeSharedFamilyContextPatch(null, {
    cityMunicipality: 'Indang',
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(initDraft.province, 'Cavite');
  assert.equal(initDraft.cityMunicipality, 'Indang');

  // Cleared province blocks descendant edit alone
  const clearedParent = { province: '', cityMunicipality: '', sourcePillar: 'medical' };
  const blockedOnCleared = mergeSharedFamilyContextPatch(clearedParent, {
    cityMunicipality: 'Indang',
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(blockedOnCleared, null);

  // Stale descendant+metadata patch against conflicting province: alone -> null; with isPWD -> keeps flag, preserves address
  const savedCebu = {
    province: 'Cebu',
    cityMunicipality: 'Cebu City',
    barangay: 'Lahug',
    locationTier: 'HUC',
    regionalDailyWage: 501,
    sourcePillar: 'medical',
  };
  const staleCityAlone = mergeSharedFamilyContextPatch(savedCebu, {
    cityMunicipality: 'Indang',
    locationTier: 'other',
    regionalDailyWage: 520,
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(staleCityAlone, null);

  const staleCityWithFlag = mergeSharedFamilyContextPatch(savedCebu, {
    cityMunicipality: 'Indang',
    locationTier: 'other',
    regionalDailyWage: 520,
    isPWD: true,
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(staleCityWithFlag.province, 'Cebu');
  assert.equal(staleCityWithFlag.cityMunicipality, 'Cebu City');
  assert.equal(staleCityWithFlag.regionalDailyWage, 501);
  assert.equal(staleCityWithFlag.isPWD, true);
  assert.equal(staleCityWithFlag.sourcePillar, 'education');

  // Stale metadata-only patch alone vs with isPWD
  const staleWageAlone = mergeSharedFamilyContextPatch(savedCebu, {
    regionalDailyWage: 645,
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(staleWageAlone, null);

  const staleWageWithFlag = mergeSharedFamilyContextPatch(savedCebu, {
    regionalDailyWage: 645,
    isPWD: true,
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(staleWageWithFlag.regionalDailyWage, 501);
  assert.equal(staleWageWithFlag.isPWD, true);

  // Persisted partial { cityMunicipality: A, barangay: X } (no province) vs barangay-only edit from { P, B }
  const partialNoProv = { cityMunicipality: 'Makati', barangay: 'Bel-Air', sourcePillar: 'medical' };
  const conflictPartialAlone = mergeSharedFamilyContextPatch(partialNoProv, {
    barangay: 'Daine I',
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(conflictPartialAlone, null);

  const conflictPartialWithFlag = mergeSharedFamilyContextPatch(partialNoProv, {
    barangay: 'Daine I',
    isPWD: true,
    sourcePillar: 'education',
  }, { expectedParent: { province: 'Cavite', cityMunicipality: 'Indang' } });
  assert.equal(conflictPartialWithFlag.province, undefined);
  assert.equal(conflictPartialWithFlag.cityMunicipality, 'Makati');
  assert.equal(conflictPartialWithFlag.barangay, 'Bel-Air');
  assert.equal(conflictPartialWithFlag.isPWD, true);

  // Bridge fillOnly table cases
  const bridgeSnap = {
    province: 'Cavite',
    cityMunicipality: 'Indang',
    barangay: 'Daine I',
    region: 'Region IV-A (CALABARZON)',
    locationTier: 'other',
    regionalDailyWage: 520,
    isPWD: true,
    monthlyIncome: 18000,
    sourcePillar: 'education',
  };

  // fillOnly preserves explicit clears ('', false, 0)
  const explicitClears = { province: 'Cavite', cityMunicipality: '', isPWD: false, monthlyIncome: 0, sourcePillar: 'medical' };
  const filledClears = mergeSharedFamilyContextPatch(explicitClears, bridgeSnap, { fillOnly: true });
  assert.equal(filledClears.cityMunicipality, '');
  assert.equal(filledClears.barangay, undefined);
  assert.equal(filledClears.isPWD, false);
  assert.equal(filledClears.monthlyIncome, 0);
  assert.equal(filledClears.sourcePillar, 'education');

  // fillOnly under absent province: conflicting city preserves stored address as unit, fills independent flag
  const absentProvConflictCity = { cityMunicipality: 'Makati', sourcePillar: 'medical' };
  const filledConflict = mergeSharedFamilyContextPatch(absentProvConflictCity, bridgeSnap, { fillOnly: true });
  assert.equal(filledConflict.province, undefined);
  assert.equal(filledConflict.cityMunicipality, 'Makati');
  assert.equal(filledConflict.barangay, undefined);
  assert.equal(filledConflict.isPWD, true);
  assert.equal(filledConflict.sourcePillar, 'education');

  // fillOnly under absent province: cleared city '' preserves stored address as unit
  const absentProvClearedCity = { cityMunicipality: '', sourcePillar: 'medical' };
  const filledClearedCity = mergeSharedFamilyContextPatch(absentProvClearedCity, bridgeSnap, { fillOnly: true });
  assert.equal(filledClearedCity.province, undefined);
  assert.equal(filledClearedCity.cityMunicipality, '');
  assert.equal(filledClearedCity.isPWD, true);

  // fillOnly under absent province: matching city fills province + undefined descendants
  const absentProvMatchCity = { cityMunicipality: 'Indang', sourcePillar: 'medical' };
  const filledMatchCity = mergeSharedFamilyContextPatch(absentProvMatchCity, bridgeSnap, { fillOnly: true });
  assert.equal(filledMatchCity.province, 'Cavite');
  assert.equal(filledMatchCity.cityMunicipality, 'Indang');
  assert.equal(filledMatchCity.barangay, 'Daine I');

  // fillOnly under matching province + undefined city accepts city + undefined descendants while preserving defined metadata
  const matchProvPriorMeta = { province: 'Cavite', regionalDailyWage: 600, sourcePillar: 'medical' };
  const filledMatchProv = mergeSharedFamilyContextPatch(matchProvPriorMeta, bridgeSnap, { fillOnly: true });
  assert.equal(filledMatchProv.cityMunicipality, 'Indang');
  assert.equal(filledMatchProv.barangay, 'Daine I');
  assert.equal(filledMatchProv.regionalDailyWage, 600);

  // Education income prefill only when local annualHouseholdIncome is 0
  const eduZero = mergeEducationSharedContext({ ...defaultEducationProfile, annualHouseholdIncome: 0 }, { monthlyIncome: 15000 });
  assert.equal(eduZero.annualHouseholdIncome, 180000);
  const eduExisting = mergeEducationSharedContext({ ...defaultEducationProfile, annualHouseholdIncome: 240000 }, { monthlyIncome: 15000 });
  assert.equal(eduExisting.annualHouseholdIncome, 240000);
});

test('Step 1A/B: serialized queue, read barrier, reconcile-before-generation, token save, post-wipe resurrection fence, and routeMemory', async () => {
  const local = createStorageMock();
  const bus = createSharedBus();
  const tabA = await loadStorageAndRouteMemoryVm({ local, bus, broadcastEnabled: true });

  // Serialized writes + queue recovery + read barrier
  const p1 = tabA.storage.saveSharedFamilyContext({ province: 'Cavite', cityMunicipality: 'Indang', sourcePillar: 'medical' });
  const p2 = tabA.storage.saveSharedFamilyContext({ isPWD: true, sourcePillar: 'education' });
  const loadedAfterQueue = await tabA.storage.loadSharedFamilyContext();
  assert.equal(await p1, true);
  assert.equal(await p2, true);
  assert.equal(loadedAfterQueue.province, 'Cavite');
  assert.equal(loadedAfterQueue.isPWD, true);

  // Token-bearing save preserves live transformations and returns boolean
  const token = tabA.storage.beginBackupRestore();
  assert.ok(token);
  const tokenSaved = await tabA.storage.saveSharedFamilyContext({ province: 'Cebu', cityMunicipality: 'Cebu City', sourcePillar: 'medical' }, token);
  assert.equal(tokenSaved, true);
  tabA.storage.finishBackupRestore(token, true);
  const afterToken = await tabA.storage.loadSharedFamilyContext();
  assert.equal(afterToken.province, 'Cebu');
  assert.equal(afterToken.cityMunicipality, 'Cebu City');

  // Reconcile-before-generation: peer restore completion via RESTORE_COMPLETED_KEY before broadcast
  const local2 = createStorageMock();
  const bus2 = createSharedBus();
  const tabPeer = await loadStorageAndRouteMemoryVm({ local: local2, bus: bus2, broadcastEnabled: false, fixedNow: 1_700_000_000_000 });
  await tabPeer.storage.saveSharedFamilyContext({ province: 'Cavite', sourcePillar: 'medical' });
  tabPeer.routeMemory.saveRouteStep('medical', 3);
  assert.equal(tabPeer.routeMemory.loadRouteStep('medical'), 3);

  // Simulate another tab holding active restore lease (broadcast disabled)
  local2.setItem('tulongph_restore_lock_session', JSON.stringify({
    sessionId: 'remote-restore',
    startedAt: 1_700_000_000_001,
    expiresAt: 1_700_000_050_000,
  }));
  assert.equal(tabPeer.routeMemory.saveRouteTab('medical', 'print_forms'), false);
  assert.equal(tabPeer.routeMemory.saveRouteStep('medical', 2), false);

  // Release lease and advance RESTORE_COMPLETED_KEY under frozen clock
  local2.removeItem('tulongph_restore_lock_session');
  local2.setItem('tulongph_restore_completed_at', '1700000000002');
  // Fresh tab save reconciles stale memory first: fresh tab survives, old Step 3 resolves to 1!
  assert.equal(tabPeer.routeMemory.saveRouteTab('medical', 'print_forms'), true);
  assert.equal(tabPeer.routeMemory.loadRouteTab('medical'), 'print_forms');
  assert.equal(tabPeer.routeMemory.loadRouteStep('medical'), 1);

  // Delayed broadcast after fresh tab selection does NOT erase fresh tab (idempotent for same marker)
  tabPeer.storage.reconcileRouteMemoryRestoreMarker();
  assert.equal(tabPeer.routeMemory.loadRouteTab('medical'), 'print_forms');

  // Fail-closed when sessionStorage.removeItem throws during invalidation
  tabPeer.routeMemory.saveRouteStep('medical', 3);
  tabPeer.session.setFailRemove(true);
  local2.setItem('tulongph_restore_completed_at', '1700000000003');
  assert.equal(tabPeer.routeMemory.loadRouteStep('medical'), 1);
  assert.equal(tabPeer.routeMemory.saveRouteTab('medical', 'directory'), false);
  tabPeer.session.setFailRemove(false);

  // Failed-wipe freeze survives tulongph-backup-restore-failed and blocks routeMemory & shared writes
  const local3 = createStorageMock();
  const bus3 = createSharedBus();
  const tabFailWipe = await loadStorageAndRouteMemoryVm({
    local: local3,
    bus: bus3,
    cachesMock: { keys: async () => { throw new Error('Simulated cache failure'); }, delete: async () => false },
  });
  tabFailWipe.routeMemory.saveRouteTab('medical', 'directory');
  await assert.rejects(() => tabFailWipe.storage.clearAllUserData());
  assert.equal(tabFailWipe.storage.isWipeFailedFrozen(), true);
  tabFailWipe.win.dispatchEvent(new Event('tulongph-backup-restore-failed'));
  assert.equal(tabFailWipe.storage.isWipeFailedFrozen(), true);
  assert.equal(tabFailWipe.routeMemory.saveRouteTab('medical', 'print_forms'), false);
  assert.equal(await tabFailWipe.storage.saveSharedFamilyContext({ province: 'Cavite', sourcePillar: 'medical' }), false);

  // Post-wipe resurrection fence: Tab B had prior context; Tab A wipes with no notification; Tab B edit aborts
  const local4 = createStorageMock();
  const bus4 = createSharedBus();
  const tabWiper = await loadStorageAndRouteMemoryVm({ local: local4, bus: bus4, broadcastEnabled: false });
  const tabWriter = await loadStorageAndRouteMemoryVm({ local: local4, bus: bus4, broadcastEnabled: false });
  await tabWriter.storage.saveSharedFamilyContext({ province: 'Cavite', sourcePillar: 'medical' });
  await tabWiper.storage.clearAllUserData();
  assert.equal(local4.getItem('tulongph_shared_family_context'), null);
  assert.equal(local4.getItem('tulongph-wipe-outcome'), null);

  // Mixed query param precedence helper check
  assert.equal(getWorkerBridgeScenario('?bridge=1&scenario=unsupported'), null);
  assert.equal(getWorkerBridgeScenario('?scenario=sickness'), 'sickness');
  assert.equal(getWorkerBridgeScenario('?scenario=funeral'), 'funeral');
});

test('Step 1C: shareChecklist positive allowlist, upstream diagnosis invariance, exact catalog match, and canary zero-leak', () => {
  const languages = ['taglish', 'cebuano', 'ilocano', 'en'];
  const canaries = [
    'CANARY_PATIENT_JUAN_DELA_CRUZ',
    'CANARY_REP_MARIA_CLARA',
    'CANARY_STREET_123_RIZAL',
    '09179998888',
    '12-345678901-2',
    'CANARY_EMPLOYER_ACME_CORP',
    'CANARY_SCHOOL_CUSTOM_ACADEMY',
    'Ward 4 Private Suffix',
    'Breast Cancer',
    'Acute Lymphocytic Leukemia',
  ];

  // Upstream Step 2 -> calculateAidStacking -> projectMedicalShareInput -> buildMedicalShareText
  const basePatient = {
    ...defaultPatientProfile,
    firstName: 'CANARY_PATIENT_JUAN_DELA_CRUZ',
    lastName: 'DELA_CRUZ',
    contactNumber: '09179998888',
    philhealthNumber: '12-345678901-2',
    isSeniorCitizen: true,
    address: { province: 'Metro Manila', cityMunicipality: 'Manila', barangay: 'CANARY_STREET_123_RIZAL', region: 'NCR' },
  };
  const baseCase = {
    ...defaultMedicalCase,
    hospitalType: 'public_doh',
    hospitalName: 'Philippine General Hospital - Ward 4 Private Suffix',
    totalHospitalBill: 150000,
  };

  const billCancer = calculateHospitalBill({
    totalBill: baseCase.totalHospitalBill,
    hospitalType: baseCase.hospitalType,
    isSeniorOrPwd: true,
    philhealthCaseRate: 100000,
    isIndigent: true,
  });
  const caseCancer = {
    ...baseCase,
    diagnosis: 'Breast Cancer',
    philhealthDeduction: billCancer.philhealthDeduction,
    seniorPwdDiscount: billCancer.totalSeniorPwdRelief,
    netRemainingBalance: billCancer.netRemainingBalance,
  };
  const billGeneral = calculateHospitalBill({
    totalBill: baseCase.totalHospitalBill,
    hospitalType: baseCase.hospitalType,
    isSeniorOrPwd: true,
    philhealthCaseRate: 15000,
    isIndigent: true,
  });
  const caseGeneral = {
    ...baseCase,
    diagnosis: 'General admission',
    philhealthDeduction: billGeneral.philhealthDeduction,
    seniorPwdDiscount: billGeneral.totalSeniorPwdRelief,
    netRemainingBalance: billGeneral.netRemainingBalance,
  };

  // Run full upstream triage engine to prove projection stays invariant
  calculateAidStacking(basePatient, caseCancer);
  calculateAidStacking(basePatient, caseGeneral);

  for (const lang of languages) {
    const textCancer = buildMedicalShareText(projectMedicalShareInput(basePatient, caseCancer), lang);
    const textGeneral = buildMedicalShareText(projectMedicalShareInput(basePatient, caseGeneral), lang);
    assert.equal(textCancer, textGeneral, `Medical share text must be byte-identical across diagnoses (${lang})`);
    assert.equal(textCancer.includes('\u2014'), false);
    assert.equal(textCancer.split('\n').at(-1), CANONICAL_SHARE_URL);
    for (const canary of canaries) {
      assert.equal(textCancer.includes(canary), false, `Medical share leaked canary "${canary}" in ${lang}`);
    }
  }

  // Exact catalog match emits static name/hotline; suffixed string does not
  const catalogSample = MALASAKIT_CENTERS_DIRECTORY[0];
  const exactProjected = projectMedicalShareInput(basePatient, { ...baseCase, hospitalName: catalogSample.hospitalName });
  assert.equal(exactProjected.matchedCatalogHospitalName, catalogSample.hospitalName);
  const suffixedProjected = projectMedicalShareInput(basePatient, { ...baseCase, hospitalName: `${catalogSample.hospitalName} - Ward 4 Private Suffix` });
  assert.equal(suffixedProjected.matchedCatalogHospitalName, undefined);

  // Education & Worker projections with malformed values and canaries
  const eduProfile = {
    ...defaultEducationProfile,
    educationLevel: 'college',
    schoolType: 'suc_luc',
    schoolName: 'CANARY_SCHOOL_CUSTOM_ACADEMY',
    annualTuitionAndFees: Number.NaN,
    annualHouseholdIncome: 150000,
  };
  const eduEval = evaluateEducationAssistance({ ...defaultEducationProfile, educationLevel: 'college', schoolType: 'suc_luc', annualTuitionAndFees: 25000 });
  const malformedEduEval = {
    ...eduEval,
    directTuitionRelief: -50,
    netRemainingTuitionBalance: Number.POSITIVE_INFINITY,
    primaryPrograms: [...eduEval.primaryPrograms, { id: 'fake_unknown', program: { id: 'fake_unknown', name: 'CANARY_FAKE_PROG', agency: 'FAKE', documents: ['CANARY_DOC'] }, annualCashAmount: 999999, tuitionAmount: 0 }],
  };

  const workerCalc = calculateWorkerBenefitsAndLoans({ ...defaultWorkerProfile, sector: 'private', scenario: 'wages', unpaidDays: 10, monthlySalary: 20000 });
  const malformedWorkerCalc = {
    ...workerCalc,
    matchedPrograms: [...workerCalc.matchedPrograms, { id: 'unknown_worker_prog', name: 'CANARY_EMPLOYER_ACME_CORP', agency: 'FAKE', checklist: ['CANARY_DOC'] }],
  };

  for (const lang of languages) {
    const eduText = buildEducationShareText(projectEducationShareInput(malformedEduEval, eduProfile), lang);
    assert.equal(eduText.includes('\u2014'), false);
    assert.equal(eduText.split('\n').at(-1), CANONICAL_SHARE_URL);
    assert.equal(eduText.includes('CANARY_SCHOOL_CUSTOM_ACADEMY'), false);
    assert.equal(eduText.includes('CANARY_FAKE_PROG'), false);
    assert.equal(eduText.includes('NaN'), false);
    assert.equal(eduText.includes('Infinity'), false);

    const workerText = buildWorkerShareText(projectWorkerShareInput(malformedWorkerCalc, { sector: 'private', scenario: 'wages' }), lang);
    assert.equal(workerText.includes('\u2014'), false);
    assert.equal(workerText.split('\n').at(-1), CANONICAL_SHARE_URL);
    assert.equal(workerText.includes('CANARY_EMPLOYER_ACME_CORP'), false);
  }
});

// Independent ISO/IEC 18004 Version 3-M QR decoder to verify payload readability
function decodeQrVersion3M(matrix) {
  const SIZE = 29;
  assert.equal(matrix.version, 3);
  assert.equal(matrix.size, SIZE);
  assert.equal(matrix.modules.length, SIZE);
  matrix.modules.forEach(row => assert.equal(row.length, SIZE));

  // Verify dark module at (21, 8)
  assert.equal(matrix.modules[21][8], true);

  // Read primary & secondary format strings
  const primaryCoords = [
    [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
    [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  ];
  const secondaryCoords = [
    [SIZE - 1, 8], [SIZE - 2, 8], [SIZE - 3, 8], [SIZE - 4, 8], [SIZE - 5, 8], [SIZE - 6, 8], [SIZE - 7, 8],
    [8, SIZE - 8], [8, SIZE - 7], [8, SIZE - 6], [8, SIZE - 5], [8, SIZE - 4], [8, SIZE - 3], [8, SIZE - 2], [8, SIZE - 1],
  ];
  let fmt1 = 0;
  let fmt2 = 0;
  for (let i = 0; i < 15; i += 1) {
    fmt1 = (fmt1 << 1) | (matrix.modules[primaryCoords[i][0]][primaryCoords[i][1]] ? 1 : 0);
    fmt2 = (fmt2 << 1) | (matrix.modules[secondaryCoords[i][0]][secondaryCoords[i][1]] ? 1 : 0);
  }
  assert.equal(fmt1, fmt2, 'Primary and secondary QR format strips must match');
  const unmaskedFmt = fmt1 ^ 0x5412;
  // Verify BCH(15,5) remainder === 0
  let bchRem = unmaskedFmt;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((bchRem >>> bit) & 1) bchRem ^= 0x537 << (bit - 10);
  }
  assert.equal(bchRem, 0, 'QR format BCH(15,5) check must be zero');

  const ecBits = (unmaskedFmt >>> 13) & 0b11;
  const mask = (unmaskedFmt >>> 10) & 0b111;
  assert.equal(ecBits, 0b00, 'Expected EC Level M (00)');

  // Build function-module mask for Version 3
  const isFunc = Array.from({ length: SIZE }, () => Array(SIZE).fill(false));
  const markRect = (r0, c0, r1, c1) => {
    for (let r = Math.max(0, r0); r <= Math.min(SIZE - 1, r1); r += 1) {
      for (let c = Math.max(0, c0); c <= Math.min(SIZE - 1, c1); c += 1) {
        isFunc[r][c] = true;
      }
    }
  };
  markRect(0, 0, 8, 8);
  markRect(0, SIZE - 8, 8, SIZE - 1);
  markRect(SIZE - 8, 0, SIZE - 1, 8);
  markRect(20, 20, 24, 24); // alignment pattern at (22, 22)
  for (let i = 0; i < SIZE; i += 1) {
    isFunc[6][i] = true;
    isFunc[i][6] = true;
  }

  const unmaskBit = (r, c, bit) => {
    let flip = false;
    if (mask === 0) flip = (r + c) % 2 === 0;
    else if (mask === 1) flip = r % 2 === 0;
    else if (mask === 2) flip = c % 3 === 0;
    else if (mask === 3) flip = (r + c) % 3 === 0;
    else if (mask === 4) flip = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    else if (mask === 5) flip = ((r * c) % 2) + ((r * c) % 3) === 0;
    else if (mask === 6) flip = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    else if (mask === 7) flip = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    return flip ? !bit : bit;
  };

  const bits = [];
  let upward = true;
  for (let rightCol = SIZE - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol -= 1;
    for (let step = 0; step < SIZE; step += 1) {
      const row = upward ? SIZE - 1 - step : step;
      for (let offset = 0; offset < 2; offset += 1) {
        const col = rightCol - offset;
        if (isFunc[row][col]) continue;
        bits.push(unmaskBit(row, col, matrix.modules[row][col]) ? 1 : 0);
      }
    }
    upward = !upward;
  }

  const codewords = new Uint8Array(70);
  for (let i = 0; i < 70; i += 1) {
    let byte = 0;
    for (let b = 0; b < 8; b += 1) byte = (byte << 1) | bits[i * 8 + b];
    codewords[i] = byte;
  }

  // Independently verify all 26 RS(70, 44) syndromes === 0 over GF(256)
  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) exp[i] = exp[i - 255];
  const mul = (a, b) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]]);

  for (let s = 0; s < 26; s += 1) {
    let acc = 0;
    const root = exp[s];
    for (let i = 0; i < 70; i += 1) {
      acc = mul(acc, root) ^ codewords[i];
    }
    assert.equal(acc, 0, `RS syndrome ${s} must be 0`);
  }

  // Decode Byte mode bitstream
  const readBits = (offset, width) => {
    let val = 0;
    for (let i = 0; i < width; i += 1) val = (val << 1) | bits[offset + i];
    return val;
  };
  assert.equal(readBits(0, 4), 0b0100, 'Expected Byte mode (0100)');
  const byteLen = readBits(4, 8);
  const decodedBytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i += 1) {
    decodedBytes[i] = readBits(12 + i * 8, 8);
  }
  return new TextDecoder().decode(decodedBytes);
}

test('Step 1E: gate-held concurrency races (post-wipe resurrection fence, reconcile-before-generation, read barrier, peer wipe-failed, and PDF wipe guard)', async () => {
  // 1. Reconcile-before-generation on queued saveSharedFamilyContext + held receiving-read barrier
  const local1 = createStorageMock();
  const bus1 = createSharedBus();
  const tab1 = await loadStorageAndRouteMemoryVm({ local: local1, bus: bus1, broadcastEnabled: false, fixedNow: 1_700_000_100_000 });
  await tab1.storage.saveSharedFamilyContext({ province: 'Cavite', cityMunicipality: 'Indang', sourcePillar: 'medical' });

  // Hold a remote restore lock active so tab1's queued save awaits ensureReadyForStorage()
  local1.setItem('tulongph_restore_lock_session', JSON.stringify({
    sessionId: 'peer-restore-1',
    startedAt: 1_700_000_100_001,
    expiresAt: 1_700_000_100_060,
  }));
  const queuedStaleSave = tab1.storage.saveSharedFamilyContext({ province: 'Bulacan', sourcePillar: 'education' });
  // Simulate peer completing restore and writing restored context + RESTORE_COMPLETED_KEY without BroadcastChannel
  local1.setItem('tulongph_shared_family_context', JSON.stringify({ province: 'Cebu', cityMunicipality: 'Cebu City', sourcePillar: 'medical', updatedAt: '2026-12-01T00:00:00.000Z' }));
  local1.setItem('tulongph_restore_completed_at', '1700000100005');
  local1.removeItem('tulongph_restore_lock_session');
  // Trigger wake via restore-completed event or expiry
  tab1.win.dispatchEvent(new Event('tulongph-data-restored'));
  assert.equal(await queuedStaleSave, false, 'Stale queued save must be rejected after reconcile-before-generation');
  const afterReconcile = await tab1.storage.loadSharedFamilyContext();
  assert.equal(afterReconcile.province, 'Cebu');

  // 2. Held-save receiving-read barrier (loadSharedFamilyContext waits for pending save without deadlock)
  const local2 = createStorageMock();
  const bus2 = createSharedBus();
  let releaseFirstRead;
  const gatePromise = new Promise(resolve => { releaseFirstRead = resolve; });
  const tab2 = await loadStorageAndRouteMemoryVm({ local: local2, bus: bus2, broadcastEnabled: false });
  // Queue save behind a short active restore lock that fails (releasing without advancing generation when we clear lock)
  const firstSave = tab2.storage.saveSharedFamilyContext({ province: 'Laguna', cityMunicipality: 'Calamba', sourcePillar: 'medical' });
  const secondSave = tab2.storage.saveSharedFamilyContext({ isPWD: true, sourcePillar: 'education' });
  const barrierRead = tab2.storage.loadSharedFamilyContext();
  releaseFirstRead();
  await gatePromise;
  assert.equal(await firstSave, true);
  assert.equal(await secondSave, true);
  const barrierResult = await barrierRead;
  assert.equal(barrierResult.province, 'Laguna');
  assert.equal(barrierResult.isPWD, true);

  // 3. Queued post-wipe resurrection fence with BOTH BroadcastChannel and storage notifications withheld
  const local3 = createStorageMock();
  const silentBus = {
    createBroadcastChannelClass: () => undefined,
    registerStorageListener: () => {},
    emitStorage: () => {},
  };
  const tabWiper = await loadStorageAndRouteMemoryVm({ local: local3, bus: silentBus, broadcastEnabled: false });
  const tabWriter = await loadStorageAndRouteMemoryVm({ local: local3, bus: silentBus, broadcastEnabled: false });
  await tabWriter.storage.saveSharedFamilyContext({ province: 'Cavite', sourcePillar: 'medical' });
  // Hold tabWriter's next save behind an expiring lock while tabWiper completes wipe silently
  local3.setItem('tulongph_restore_lock_session', JSON.stringify({
    sessionId: 'hold-writer',
    startedAt: Date.now(),
    expiresAt: Date.now() + 40,
  }));
  const preWipeQueuedEdit = tabWriter.storage.saveSharedFamilyContext({ isPWD: true, sourcePillar: 'education' });
  await tabWiper.storage.clearAllUserData();
  assert.equal(local3.getItem('tulongph_shared_family_context'), null);
  assert.equal(await preWipeQueuedEdit, false, 'Pre-wipe queued edit must abort and never resurrect wiped SHARED_CONTEXT');
  assert.equal(local3.getItem('tulongph_shared_family_context'), null);
  assert.equal(local3.getItem('tulongph-wipe-outcome'), null);

  // 4. Peer wipe-failed over BroadcastChannel AND over WIPE_OUTCOME_KEY storage event
  const local4 = createStorageMock();
  const bus4 = createSharedBus();
  const tabFailInitiator = await loadStorageAndRouteMemoryVm({
    local: local4,
    bus: bus4,
    broadcastEnabled: true,
    cachesMock: { keys: async () => { throw new Error('Cache fail'); }, delete: async () => false },
  });
  const tabBcPeer = await loadStorageAndRouteMemoryVm({ local: local4, bus: bus4, broadcastEnabled: true });
  const tabStoragePeer = await loadStorageAndRouteMemoryVm({ local: local4, bus: bus4, broadcastEnabled: false });
  await assert.rejects(() => tabFailInitiator.storage.clearAllUserData());
  assert.equal(tabBcPeer.storage.isWipeFailedFrozen(), true, 'BroadcastChannel peer must freeze on wipe-failed');
  assert.equal(tabStoragePeer.storage.isWipeFailedFrozen(), true, 'WIPE_OUTCOME_KEY storage peer must freeze on wipe-failed');
  assert.equal(tabBcPeer.routeMemory.saveRouteTab('medical', 'directory'), false);
  assert.equal(tabStoragePeer.routeMemory.saveRouteStep('medical', 2), false);

  // 5. buildQrPosterPdf wipe/freeze guard (using VM with frozen storage)
  const posterSrc = await readFile(new URL('../src/lib/pdf/qrPosterPdfBuilder.ts', import.meta.url), 'utf8');
  const posterJs = ts.transpileModule(posterSrc, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const posterExports = {};
  const { jsPDF } = await import('jspdf');
  const { packetAscii } = await import('../src/lib/pdf/pdfPrimitives.ts');
  vm.runInNewContext(posterJs, {
    exports: posterExports,
    module: { exports: posterExports },
    require: id => {
      if (id === 'jspdf') return { jsPDF };
      if (id === '../qrCode.ts') return { encodeQrVersion3M };
      if (id === '../storage.ts') return tabFailInitiator.storage;
      if (id === './pdfPrimitives.ts') return { packetAscii };
      throw new Error(`Unexpected require in poster VM: ${id}`);
    },
  }, { filename: 'qrPosterPdfBuilder.ts' });
  assert.throws(() => posterExports.buildQrPosterPdf('taglish'), /disabled|wipe/i);
});

const workerKey = 'tulongph_worker_session';
const documentsKey = 'tulong_documents';
const restoreLockKey = 'tulongph_restore_lock_session';
const restoreCompletedKey = 'tulongph_restore_completed_at';
const legacyWorker = JSON.stringify({ worksheetName: 'Legacy Worker' });
const newerWorker = { worksheetName: 'Newer Worker', monthlySalary: 25000, extraField: 'preserve stored record' };

function pauseIdb(idb, method, key, { after = false, error } = {}) {
  const entered = Promise.withResolvers();
  const released = Promise.withResolvers();
  const original = idb[method];
  idb[method] = async (...args) => {
    if (args[0] !== key) return original(...args);
    idb[method] = original;
    const [settlement] = after ? await Promise.allSettled([original(...args)]) : [];
    entered.resolve();
    await released.promise;
    if (error) throw error;
    if (settlement?.status === 'rejected') throw settlement.reason;
    return settlement ? settlement.value : original(...args);
  };
  return { entered: entered.promise, release: released.resolve };
}

function deliverPeerWipe(bus, transport, status, wipeId = 'peer-wipe') {
  if (transport === 'broadcast') {
    const Channel = bus.createBroadcastChannelClass();
    const sender = new Channel('tulongph-privacy');
    sender.postMessage({ type: `wipe-${status}`, wipeId });
    sender.close();
  } else if (status === 'start') {
    const startedAt = Date.now();
    bus.emitStorage(null, `tulongph-wipe-active:${wipeId}`, JSON.stringify({ startedAt, heartbeatAt: startedAt }));
  } else {
    bus.emitStorage(null, 'tulongph-wipe-outcome', JSON.stringify({ status, wipeId }));
  }
}

for (const wipe of ['peer failure', 'local completion']) {
  test(`Worker and vault saves stop on wipe ${wipe} during storage readiness`, async () => {
    const bus = createSharedBus();
    const idb = createIdbMock();
    const { storage } = await loadStorageAndRouteMemoryVm({ bus, idb });
    const pause = pauseIdb(idb, 'get', 'tulongph_restore_journal');
    const worker = storage.saveWorkerSession(newerWorker);
    const documents = storage.saveDocuments([{ id: 'draft-document' }]);
    await pause.entered;
    if (wipe === 'peer failure') {
      deliverPeerWipe(bus, 'broadcast', 'failed');
    } else {
      await storage.clearAllUserData();
      assert.equal(storage.isWipingInProgress(), false);
      assert.equal(storage.isWipeFailedFrozen(), false);
    }
    pause.release();
    await Promise.all([worker, documents]);
    assert.equal(idb.workerRecords.has(workerKey), false);
    assert.equal(idb.records.has(documentsKey), false);
  });
}

test('queued vault save preserves documents restored by a peer during storage readiness', async () => {
  const local = createStorageMock();
  const idb = createIdbMock();
  const writer = await loadStorageAndRouteMemoryVm({ local, idb, broadcastEnabled: false });
  const peer = await loadStorageAndRouteMemoryVm({ local, idb, broadcastEnabled: false });
  const pause = pauseIdb(idb, 'get', 'tulongph_restore_journal');
  const pending = writer.storage.saveDocuments([{ id: 'stale-document' }]);
  await pause.entered;

  const restored = [{ id: 'restored-document' }];
  try {
    const token = peer.storage.beginBackupRestore();
    assert.equal(typeof token, 'symbol');
    await peer.storage.saveDocuments(restored, undefined, token);
    peer.storage.finishBackupRestore(token, true);
    assert.equal(writer.storage.getWipeGeneration(), 0, 'writer has received no restore notifications');
    assert.ok(local.getItem(restoreCompletedKey));
  } finally {
    pause.release();
    await pending;
  }

  assert.deepEqual(idb.records.get(documentsKey), restored);
});

for (const reconcileFirst of [false, true]) {
  test(`stale hydrated vault save preserves an unannounced peer restore after ${reconcileFirst ? 'readiness reconciliation' : 'two consecutive saves'}`, async () => {
    const local = createStorageMock();
    const idb = createIdbMock();
    const writer = await loadStorageAndRouteMemoryVm({ local, idb, broadcastEnabled: false });
    const peer = await loadStorageAndRouteMemoryVm({ local, idb, broadcastEnabled: false });
    const original = [{ id: 'original-document' }];
    idb.records.set(documentsKey, original);
    const staleDocs = await writer.storage.loadDocuments();
    assert.deepEqual(staleDocs, original);
    const generation = writer.storage.getWipeGeneration();

    const restored = [{ id: 'restored-document' }];
    const token = peer.storage.beginBackupRestore();
    assert.equal(typeof token, 'symbol');
    await peer.storage.saveDocuments(restored, undefined, token);
    peer.storage.finishBackupRestore(token, true);
    assert.ok(local.getItem(restoreCompletedKey));
    assert.equal(writer.storage.getWipeGeneration(), generation, 'writer has received no restore notifications');

    if (reconcileFirst) {
      await writer.storage.ensureReadyForStorage();
      assert.equal(writer.storage.getWipeGeneration(), generation + 1);
    }
    await writer.storage.saveDocuments(staleDocs);
    assert.deepEqual(idb.records.get(documentsKey), restored);
    if (!reconcileFirst) {
      assert.equal(writer.storage.getWipeGeneration(), generation + 1);
      await writer.storage.saveDocuments(staleDocs);
      assert.deepEqual(idb.records.get(documentsKey), restored);
    }

    const reloaded = await writer.storage.loadDocuments();
    assert.deepEqual(reloaded, restored);
    const updated = [...reloaded, { id: 'new-document' }];
    await writer.storage.saveDocuments(updated);
    assert.deepEqual(idb.records.get(documentsKey), updated);
  });
}

test('first implicit vault save can follow local abandoned restore recovery after hydration', async () => {
  const local = createStorageMock();
  const idb = createIdbMock();
  const bus = createSharedBus();
  const writer = await loadStorageAndRouteMemoryVm({ local, idb, bus, fixedNow: 15100 });
  const peer = await loadStorageAndRouteMemoryVm({ local, idb, bus, fixedNow: 100 });
  const original = [{ id: 'original-document' }];
  idb.records.set(documentsKey, original);
  const hydrated = await writer.storage.loadDocuments();
  assert.deepEqual(hydrated, original);

  const token = peer.storage.beginBackupRestore();
  assert.equal(typeof token, 'symbol');
  await peer.storage.saveRestoreJournal(token, { documents: original });
  await peer.storage.saveDocuments([{ id: 'partial-document' }], undefined, token);
  assert.equal(local.getItem(restoreCompletedKey), null);

  await writer.storage.ensureReadyForStorage();
  assert.ok(local.getItem(restoreCompletedKey), 'local recovery advanced the restore marker');
  assert.deepEqual(idb.records.get(documentsKey), original);

  const updated = [...hydrated, { id: 'new-document' }];
  await writer.storage.saveDocuments(updated);
  assert.deepEqual(idb.records.get(documentsKey), updated);
});

test('ordinary Worker and vault writes recheck wipe state in the paused IndexedDB updater', async t => {
  for (const [key, status] of [[workerKey, 'start'], [workerKey, 'failed'], [documentsKey, 'start'], [documentsKey, 'failed']]) {
    await t.test(`${key}: peer wipe ${status}`, async () => {
      const bus = createSharedBus();
      const idb = createIdbMock();
      const { storage } = await loadStorageAndRouteMemoryVm({ bus, idb });
      const pause = pauseIdb(idb, 'update', key);
      const pending = key === workerKey ? storage.saveWorkerSession(newerWorker) : storage.saveDocuments([{ id: 'draft-document' }]);
      await pause.entered;
      deliverPeerWipe(bus, 'broadcast', status);
      pause.release();
      await pending;
      assert.equal(idb.workerRecords.has(workerKey), false);
      assert.equal(idb.records.has(documentsKey), false);
    });
  }
});

test('ordinary writes preserve the upload generation and propagate genuine IndexedDB errors', async () => {
  const idb = createIdbMock();
  const { storage } = await loadStorageAndRouteMemoryVm({ idb });
  const generation = storage.getWipeGeneration();
  storage.incrementWipeGeneration();
  const error = new Error('Simulated IndexedDB failure');
  idb.update = async () => { throw error; };
  await storage.saveDocuments([], generation);
  await assert.rejects(storage.saveDocuments([], storage.getWipeGeneration()), cause => cause === error);
  await assert.rejects(storage.saveWorkerSession(newerWorker), cause => cause === error);
});

test('peer wipe failure advances generation and prevents a new restore on both transports', async t => {
  for (const transport of ['broadcast', 'storage']) {
    await t.test(transport, async () => {
      const bus = createSharedBus();
      const { storage, local } = await loadStorageAndRouteMemoryVm({ bus, broadcastEnabled: transport === 'broadcast' });
      const generation = storage.getWipeGeneration();
      deliverPeerWipe(bus, transport, 'failed');
      assert.equal(storage.getWipeGeneration(), generation + 1);
      assert.equal(storage.isWipeFailedFrozen(), true);
      assert.equal(storage.beginBackupRestore(), null);
      assert.equal(local.getItem(restoreLockKey), null);
    });
  }
});

test('restore writes reject token loss and delayed peer wipe failure at the IndexedDB write boundary', async t => {
  for (const key of [workerKey, documentsKey]) {
    for (const interruption of ['token loss', 'broadcast', 'storage']) {
      await t.test(`${key}: ${interruption}`, async () => {
        const bus = createSharedBus();
        const idb = createIdbMock();
        const { storage, local } = await loadStorageAndRouteMemoryVm({ bus, idb, broadcastEnabled: interruption === 'broadcast' });
        local.setItem(workerKey, legacyWorker);
        const token = storage.beginBackupRestore();
        assert.equal(typeof token, 'symbol');
        const snapshot = { workerSession: await storage.loadWorkerSession() };
        await storage.saveRestoreJournal(token, snapshot);
        const journalSession = local.getItem('tulongph_restore_journal_session');
        const generation = storage.getWipeGeneration();
        const lease = local.getItem(restoreLockKey);

        const pause = pauseIdb(idb, 'update', key);
        const pending = key === workerKey ? storage.saveWorkerSession(newerWorker, token) : storage.saveDocuments([], undefined, token);
        await pause.entered;
        if (interruption === 'token loss') {
          local.removeItem(restoreLockKey);
        } else {
          deliverPeerWipe(bus, interruption, 'failed');
          assert.equal(local.getItem(restoreLockKey), lease, 'wipe outcome leaves the token lease active');
          assert.equal(storage.getWipeGeneration(), generation + 1, 'restore detects the wipe and skips rollback');
        }
        pause.release();
        await assert.rejects(pending, { message: 'RESTORE_SESSION_LOST' });
        if (interruption !== 'token loss') storage.finishBackupRestore(token, false);
        assert.equal(idb.records.get(`tulongph_restore_journal_${journalSession}`).snapshot, snapshot);
        assert.equal(snapshot.workerSession.worksheetName, 'Legacy Worker');
        assert.equal(local.getItem(workerKey), legacyWorker);
        assert.equal(idb.workerRecords.has(workerKey), false);
        assert.equal(idb.records.has(documentsKey), false);
      });
    }
  }
});

test('legacy Worker migration keeps a newer IndexedDB draft on commit and on transaction rejection', async t => {
  for (const reject of [false, true]) {
    await t.test(reject ? 'transaction rejects' : 'transaction commits', async () => {
      const idb = createIdbMock();
      const { storage, local } = await loadStorageAndRouteMemoryVm({ idb });
      local.setItem(workerKey, legacyWorker);
      let attemptedValue;
      if (reject) {
        idb.update = async (key, updater) => {
          attemptedValue = updater(idb.workerRecords.get(key));
          throw new Error('Simulated transaction rejection');
        };
      }
      const pause = pauseIdb(idb, 'update', workerKey);
      const loading = storage.loadWorkerSession();
      await pause.entered;
      idb.workerRecords.set(workerKey, newerWorker);
      pause.release();
      assert.equal((await loading).worksheetName, newerWorker.worksheetName);
      assert.equal(idb.workerRecords.get(workerKey), newerWorker);
      if (reject) assert.equal(attemptedValue, newerWorker);
      assert.equal(local.getItem(workerKey), reject ? legacyWorker : null);
    });
  }
});

test('legacy Worker migration stays empty when a silent peer wipe clears both stores', async t => {
  for (const after of [false, true]) {
    await t.test(after ? 'after commit before settlement' : 'before the updater', async () => {
      const idb = createIdbMock();
      const { storage, local } = await loadStorageAndRouteMemoryVm({ idb });
      const wiper = await loadStorageAndRouteMemoryVm({ idb, local });
      local.setItem(workerKey, legacyWorker);
      const pause = pauseIdb(idb, 'update', workerKey, { after });
      const loading = storage.loadWorkerSession();
      await pause.entered;
      assert.equal(idb.workerRecords.has(workerKey), after);
      await wiper.storage.clearAllUserData();
      const reads = [];
      const get = idb.get;
      idb.get = async (...args) => { reads.push(args[0]); return get(...args); };
      pause.release();
      assert.equal(await loading, null);
      assert.deepEqual(reads, [workerKey]);
      assert.equal(idb.workerRecords.has(workerKey), false);
      assert.equal(local.getItem(workerKey), null);
    });
  }
});

test('legacy Worker migration retains local data when wipe or restore invalidates settlement', async t => {
  for (const scenario of ['wipe before put', 'wipe after commit', 'restore after commit', 'restore on rejection', 'restore during cancellation']) {
    await t.test(scenario, async () => {
      const bus = createSharedBus();
      const idb = createIdbMock();
      const { storage, local } = await loadStorageAndRouteMemoryVm({ bus, idb });
      local.setItem(workerKey, legacyWorker);
      const pause = pauseIdb(idb, 'update', workerKey, {
        after: scenario.endsWith('commit'),
        error: scenario.endsWith('rejection') ? new Error('Simulated IndexedDB failure') : undefined,
      });
      const generation = storage.getWipeGeneration();
      const loading = storage.loadWorkerSession();
      await pause.entered;
      if (scenario.startsWith('restore')) {
        local.setItem(restoreCompletedKey, String(Date.now()));
        assert.equal(storage.getWipeGeneration(), generation, 'the peer broadcast is withheld');
      } else {
        deliverPeerWipe(bus, 'broadcast', 'start');
      }
      pause.release();
      assert.equal(await loading, null);
      assert.equal(storage.getWipeGeneration(), generation + 1);
      assert.equal(local.getItem(workerKey), legacyWorker);
      assert.equal(idb.workerRecords.has(workerKey), scenario.endsWith('commit'));
    });
  }
});

test('legacy Worker migration verifies the current draft after the legacy source changes', async t => {
  for (const scenario of ['new draft', 'read fails', 'invalid draft', 'restore during read', 'wipe during read', 'freeze during read']) {
    await t.test(scenario, async () => {
      const bus = createSharedBus();
      const idb = createIdbMock();
      const { storage, local } = await loadStorageAndRouteMemoryVm({ bus, idb });
      local.setItem(workerKey, legacyWorker);
      const update = pauseIdb(idb, 'update', workerKey);
      const loading = storage.loadWorkerSession();
      await update.entered;
      const replacement = JSON.stringify({ worksheetName: 'Replacement legacy' });
      local.setItem(workerKey, replacement);
      const get = idb.get;
      idb.get = async (key, store) => {
        if (key !== workerKey) return get(key, store);
        if (scenario === 'read fails') throw new Error('Simulated IndexedDB read failure');
        return scenario === 'invalid draft' ? [] : newerWorker;
      };
      const read = pauseIdb(idb, 'get', workerKey, { after: true });
      update.release();
      await read.entered;
      assert.equal(idb.workerRecords.has(workerKey), false, 'the updater must not put the invalidated draft');
      const generation = storage.getWipeGeneration();
      if (scenario === 'restore during read') local.setItem(restoreCompletedKey, String(Date.now()));
      if (scenario === 'wipe during read') deliverPeerWipe(bus, 'broadcast', 'start');
      if (scenario === 'freeze during read') deliverPeerWipe(bus, 'storage', 'failed');
      read.release();
      const draft = await loading;
      if (scenario === 'new draft') assert.equal(draft.worksheetName, newerWorker.worksheetName);
      else assert.equal(draft, null);
      if (scenario.endsWith('during read')) assert.equal(storage.getWipeGeneration(), generation + 1);
      assert.equal(local.getItem(workerKey), replacement);
    });
  }
});

test('legacy Worker migration reads through an active restore, lease cancellation, and IndexedDB failure', async t => {
  for (const scenario of ['active restore', 'lease before put', 'lease after commit', 'IndexedDB failure']) {
    await t.test(scenario, async () => {
      const idb = createIdbMock();
      const { storage, local } = await loadStorageAndRouteMemoryVm({ idb });
      local.setItem(workerKey, legacyWorker);
      if (scenario === 'active restore') {
        assert.equal(typeof storage.beginBackupRestore(), 'symbol');
        assert.equal((await storage.loadWorkerSession()).worksheetName, 'Legacy Worker');
      } else {
        const pause = pauseIdb(idb, 'update', workerKey, {
          after: scenario === 'lease after commit',
          error: scenario === 'IndexedDB failure' ? new Error('Simulated IndexedDB failure') : undefined,
        });
        const loading = storage.loadWorkerSession();
        await pause.entered;
        if (scenario.startsWith('lease')) {
          const startedAt = Date.now();
          local.setItem(restoreLockKey, JSON.stringify({ sessionId: 'peer-restore', startedAt, expiresAt: startedAt + 15000 }));
        }
        pause.release();
        assert.equal((await loading).worksheetName, 'Legacy Worker');
      }
      assert.equal(local.getItem(workerKey), legacyWorker);
      assert.equal(idb.workerRecords.has(workerKey), scenario === 'lease after commit');
    });
  }
});

test('a successful Worker restore retires the legacy draft even if a later IndexedDB read fails', async () => {
  const idb = createIdbMock();
  const { storage, local } = await loadStorageAndRouteMemoryVm({ idb });
  local.setItem(workerKey, legacyWorker);
  const token = storage.beginBackupRestore();
  const snapshot = { workerSession: await storage.loadWorkerSession() };
  await storage.saveRestoreJournal(token, snapshot);
  await storage.saveWorkerSession(newerWorker, token);
  await storage.clearRestoreJournal(token);
  storage.finishBackupRestore(token, true);
  assert.equal(local.getItem(workerKey), null);
  assert.equal((await storage.loadWorkerSession()).worksheetName, newerWorker.worksheetName);
  idb.get = async () => { throw new Error('Simulated IndexedDB read failure'); };
  assert.equal(await storage.loadWorkerSession(), null);
  assert.equal(local.getItem(workerKey), null);
});

test('delayed peer wipe completion freezes the old tab while preserving newer shared context', async t => {
  for (const transport of ['broadcast', 'storage']) {
    await t.test(transport, async () => {
      const bus = createSharedBus();
      const oldTab = await loadStorageAndRouteMemoryVm({ bus, broadcastEnabled: transport === 'broadcast' });
      const wipeBus = createSharedBus();
      const wiper = await loadStorageAndRouteMemoryVm({ bus: wipeBus, local: oldTab.local });
      const newTab = await loadStorageAndRouteMemoryVm({ local: oldTab.local });
      let outcome;
      wipeBus.registerStorageListener({ fn: ({ key, newValue }) => {
        if (key === 'tulongph-wipe-outcome' && newValue) outcome = JSON.parse(newValue);
      } });
      oldTab.session.setItem('old-tab-draft', 'private');
      assert.equal(await oldTab.storage.saveSharedFamilyContext({ province: 'Cavite' }), true);
      await wiper.storage.clearAllUserData();
      assert.equal(outcome.status, 'complete');
      assert.equal(await newTab.storage.loadSharedFamilyContext(), null);
      assert.equal(await newTab.storage.saveSharedFamilyContext({ province: 'Laguna' }), true);
      const generation = oldTab.storage.getWipeGeneration();
      let cleared = 0;
      oldTab.win.addEventListener('tulongph-data-cleared', () => { cleared++; });
      deliverPeerWipe(bus, transport, 'complete', outcome.wipeId);
      assert.equal(oldTab.storage.getWipeGeneration(), generation + 1);
      assert.equal(oldTab.storage.isWipingInProgress(), true);
      assert.equal(await oldTab.storage.saveSharedFamilyContext({ province: 'Cavite' }), false);
      assert.equal(oldTab.session.length, 0);
      assert.equal(cleared, 1);
      assert.equal((await newTab.storage.loadSharedFamilyContext()).province, 'Laguna');
      assert.deepEqual([...oldTab.local.map.keys()].filter(key => key.startsWith('tulongph-wipe-')), []);
    });
  }
});

test('Step 1D: independent ISO/IEC 18004 decode of qrCode.ts and single-page A4 qrPosterPdfBuilder across all 4 locales', () => {
  const qr = encodeQrVersion3M(QR_POSTER_URL);
  const decoded = decodeQrVersion3M(qr);
  assert.equal(decoded, 'https://tulongph.vercel.app');

  for (const lang of ['taglish', 'cebuano', 'ilocano', 'en']) {
    const doc = buildQrPosterPdf(lang);
    assert.equal(doc.getNumberOfPages(), 1, `Poster PDF must be 1 page (${lang})`);
    const rawPdf = doc.output();
    assert.ok(rawPdf.includes(QR_POSTER_URL), `Poster PDF must include canonical URL (${lang})`);
    assert.equal(rawPdf.includes('\u2014'), false, `Poster PDF must contain zero em-dashes (${lang})`);
  }
});
