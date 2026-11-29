import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { webcrypto } from 'node:crypto';
import vm from 'node:vm';
import ts from 'typescript';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    api: {
      getItem: key => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => { map.set(key, String(value)); },
      removeItem: key => { map.delete(key); },
      key: idx => Array.from(map.keys())[idx] ?? null,
      get length() { return map.size; },
      clear: () => map.clear(),
    },
  };
}

async function loadIdleController() {
  const source = await readFile(new URL('../src/components/shared/IdlePrivacyGuard.tsx', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    setTimeout,
    clearTimeout,
    require: id => {
      if (id === 'react' || id === 'react/jsx-runtime') return { jsx: () => null, jsxs: () => null, useEffect() {}, useRef: () => ({ current: null }), useState: v => [v, () => {}] };
      if (id === 'lucide-react') return { Clock: () => null, ShieldAlert: () => null, Trash2: () => null };
      if (id === '@/lib/storage') return { clearAllUserData: async () => {} };
      if (id === './CivicDialog') return { CivicDialog: () => null };
      if (id === './civicStyles') return { civicPrimary: '', civicSecondary: '' };
      throw new Error(`Unexpected import: ${id}`);
    },
  }, { filename: 'IdlePrivacyGuard.tsx' });
  return module.exports;
}

async function loadPrintLifecycle() {
  const source = await readFile(new URL('../src/lib/printLifecycle.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const revoked = [];
  const iframes = [];
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module,
    exports: module.exports,
    setTimeout,
    clearTimeout,
    URL: { revokeObjectURL: url => revoked.push(url) },
    document: { querySelectorAll: () => iframes },
  }, { filename: 'printLifecycle.ts' });
  return { ...module.exports, revoked, iframes };
}

async function loadStorageInstance(opts = {}) {
  const {
    local = new Map(),
    nowRef = { value: 1_000_000 },
    records = new Map(),
    workerRecords = new Map(),
    indexedDB: customIndexedDB = undefined,
    caches: customCaches = { keys: async () => [], delete: async () => true },
    hasBroadcastChannel = true,
    bus = null,
    printLifecycle = { purgePrintArtifacts: () => 0 },
    navigator: customNavigator = undefined,
    onBeforeClear = null,
  } = opts;

  const source = await readFile(new URL('../src/lib/storage.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const workerStore = {};
  const recordsFor = store => (store === workerStore ? workerRecords : records);
  const idb = {
    createStore: () => workerStore,
    get: async (key, store) => recordsFor(store).get(key),
    set: async (key, value, store) => recordsFor(store).set(key, value),
    del: async (key, store) => recordsFor(store).delete(key),
    clear: async store => {
      if (onBeforeClear) await onBeforeClear(store === workerStore ? 'worker' : 'default');
      recordsFor(store).clear();
    },
  };

  const listeners = new Map();
  const events = [];
  const intervals = [];
  const channelInstances = [];

  class MockBroadcastChannel {
    constructor(name) {
      this.name = name;
      this.onmessage = null;
      channelInstances.push(this);
      bus?.channels.push(this);
    }
    postMessage(data) {
      bus?.messages.push({ channel: this.name, from: this, data });
      if (bus) {
        for (const peer of bus.channels) {
          if (peer !== this && peer.name === this.name && peer.onmessage) {
            peer.onmessage({ data });
          }
        }
      }
    }
    close() {}
  }

  const localStorageApi = {
    getItem: key => (local.has(key) ? local.get(key) : null),
    setItem: (key, value) => {
      const prev = local.has(key) ? local.get(key) : null;
      local.set(key, String(value));
      bus?.emitStorage?.(localStorageApi, { key, oldValue: prev, newValue: String(value) });
    },
    removeItem: key => {
      const prev = local.has(key) ? local.get(key) : null;
      local.delete(key);
      bus?.emitStorage?.(localStorageApi, { key, oldValue: prev, newValue: null });
    },
    key: idx => Array.from(local.keys())[idx] ?? null,
    get length() { return local.size; },
    clear: () => {
      local.clear();
      bus?.emitStorage?.(localStorageApi, { key: null, oldValue: null, newValue: null });
    },
  };

  const win = {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (list) listeners.set(type, list.filter(item => item !== fn));
    },
    dispatchEvent(ev) { events.push(ev.type); },
    ...(hasBroadcastChannel ? { BroadcastChannel: MockBroadcastChannel } : {}),
    ...(customCaches !== null ? { caches: customCaches } : {}),
  };

  const triggerStorage = ev => (listeners.get('storage') ?? []).forEach(fn => fn(ev));
  if (bus) {
    bus.tabs.push({ localStorageApi, win, triggerStorage });
  }

  const module = { exports: {} };
  const ctx = {
    module,
    exports: module.exports,
    require: id => {
      if (id === 'idb-keyval') return idb;
      if (id === './data/phLocations.ts') return {};
      if (id === './gwaTracker.ts') return { isGWATrackerRecord: () => false };
      if (id === './printLifecycle.ts') return printLifecycle;
      throw new Error(`Unexpected import: ${id}`);
    },
    window: win,
    ...(hasBroadcastChannel ? { BroadcastChannel: MockBroadcastChannel } : {}),
    ...(customIndexedDB !== undefined ? { indexedDB: customIndexedDB } : {}),
    ...(customCaches !== null ? { caches: customCaches } : {}),
    ...(customNavigator !== undefined ? { navigator: customNavigator } : {}),
    localStorage: localStorageApi,
    sessionStorage: { clear() {} },
    Event,
    URL,
    crypto: { randomUUID: () => webcrypto.randomUUID() },
    Date: class extends Date { static now() { return nowRef.value; } },
    setTimeout,
    clearTimeout,
    setInterval: (fn, ms) => {
      const handle = { fn, ms, cleared: false };
      intervals.push(handle);
      return handle;
    },
    clearInterval: handle => { if (handle) handle.cleared = true; },
  };
  vm.runInNewContext(compiled, ctx, { filename: 'storage.ts' });

  return {
    storage: module.exports,
    events,
    listeners,
    intervals,
    localStorageApi,
    triggerStorage: ev => (listeners.get('storage') ?? []).forEach(fn => fn(ev)),
  };
}

test('IdlePrivacyGuard: expiry takes precedence on fresh mount at 15:00 vs extends at 14:59 (including storage-only mode)', async () => {
  const { createIdlePrivacyController, IDLE_ACTIVITY_KEY, IDLE_LIMIT_MS } = await loadIdleController();
  let now = 1_000_000;

  // Fresh mount at 14:59 extends the session
  const store1459 = createMemoryStorage({ [IDLE_ACTIVITY_KEY]: String(now) });
  let wiped1459 = 0;
  now += IDLE_LIMIT_MS - 1000; // 14:59
  const c1 = createIdlePrivacyController({
    now: () => now,
    storage: store1459.api,
    channel: null,
    onWipe: () => { wiped1459 += 1; },
  });
  c1.mount();
  assert.equal(wiped1459, 0);
  assert.equal(Number(store1459.map.get(IDLE_ACTIVITY_KEY)), now);
  c1.dispose();

  // Fresh mount at exactly 15:00 wipes immediately and does NOT publish a fresh timestamp
  const startAt = 2_000_000;
  const store1500 = createMemoryStorage({ [IDLE_ACTIVITY_KEY]: String(startAt) });
  let wiped1500 = 0;
  now = startAt + IDLE_LIMIT_MS; // 15:00
  const c2 = createIdlePrivacyController({
    now: () => now,
    storage: store1500.api,
    channel: null,
    onWipe: () => { wiped1500 += 1; },
  });
  c2.mount();
  assert.equal(wiped1500, 1);
  assert.equal(Number(store1500.map.get(IDLE_ACTIVITY_KEY)), startAt);
  c2.dispose();
});

test('IdlePrivacyGuard: warned tab ignores ordinary input, extends on Keep Working/peer, wakes after expiry before input, and flushes 10s throttle', async () => {
  const { createIdlePrivacyController, IDLE_ACTIVITY_KEY, IDLE_WARNING_AT_MS, IDLE_LIMIT_MS } = await loadIdleController();
  let now = 5_000_000;
  const shared = createMemoryStorage();
  const timers = [];
  const fakeSetTimeout = (fn, delay) => {
    const id = { fn, at: now + delay, cancelled: false };
    timers.push(id);
    return id;
  };
  const fakeClearTimeout = id => { if (id) id.cancelled = true; };

  let warnedState = false;
  let wipeCount = 0;
  const tabA = createIdlePrivacyController({
    now: () => now,
    storage: shared.api,
    channel: null,
    setTimeoutFn: fakeSetTimeout,
    clearTimeoutFn: fakeClearTimeout,
    onWarnChange: w => { warnedState = w; },
    onWipe: () => { wipeCount += 1; },
  });
  tabA.mount();

  // Activity inside 10s throttle window is held in memory until flushed
  now += 3_000;
  tabA.handleLocalActivity();
  assert.equal(Number(shared.map.get(IDLE_ACTIVITY_KEY)), 5_000_000);
  tabA.flushPendingActivity();
  assert.equal(Number(shared.map.get(IDLE_ACTIVITY_KEY)), 5_003_000);

  // Advance to 13:00 -> enters warned state
  now = 5_003_000 + IDLE_WARNING_AT_MS;
  for (const t of timers.splice(0)) { if (!t.cancelled && t.at <= now) t.fn(); }
  assert.equal(warnedState, true);
  assert.equal(tabA.isWarned(), true);

  // Ordinary keydown/pointerdown inside warned tab MUST NOT extend
  now += 5_000;
  tabA.handleLocalActivity();
  assert.equal(tabA.isWarned(), true);
  assert.equal(tabA.getLastActivity(), 5_003_000);

  // Peer activity extends and dismisses warning
  tabA.receivePeerActivity(now);
  assert.equal(tabA.isWarned(), false);
  assert.equal(warnedState, false);

  // Suspended tab wakes past 15:00 with arriving input -> wipes immediately before input can reset clock
  now += IDLE_LIMIT_MS + 10_000;
  tabA.handleLocalActivity();
  assert.equal(wipeCount, 1);
  assert.equal(tabA.isWiped(), true);
  tabA.dispose();
});

test('printLifecycle: registerPrintArtifact and purgePrintArtifacts idempotently revoke blob URLs and detach iframes', async () => {
  const pl = await loadPrintLifecycle();
  let removed = 0;
  const iframe = { remove: () => { removed += 1; }, getAttribute: () => 'blob:fake-1' };
  pl.registerPrintArtifact('blob:fake-1', iframe, 60_000);
  assert.equal(pl.getActivePrintArtifactCount(), 1);
  pl.purgePrintArtifacts();
  assert.equal(pl.getActivePrintArtifactCount(), 0);
  assert.equal(removed, 1);
  assert.deepEqual(pl.revoked, ['blob:fake-1']);
  // Second purge is idempotent
  pl.purgePrintArtifacts();
  assert.equal(removed, 1);
});

test('storage-only two-initiator wipe + newly mounted observer C: A fails cache cleanup while B stays pending -> C blocks printing, retains B marker, no false success', async () => {
  const local = new Map([['tulong_patient_profile', 'secret']]);
  const bus = {
    tabs: [],
    channels: [],
    messages: [],
    emitStorage(sourceApi, ev) {
      for (const tab of this.tabs) {
        if (tab.localStorageApi !== sourceApi) {
          tab.triggerStorage(ev);
        }
      }
    },
  };
  let releaseB;
  const bPending = new Promise(resolve => { releaseB = resolve; });
  let purgedA = 0;
  let purgedB = 0;
  let purgedC = 0;

  const tabA = await loadStorageInstance({
    local,
    hasBroadcastChannel: false,
    bus,
    caches: { keys: async () => ['c1'], delete: async () => { throw new Error('cache fail'); } },
    printLifecycle: { purgePrintArtifacts: () => { purgedA += 1; return 1; } },
  });
  const tabB = await loadStorageInstance({
    local,
    hasBroadcastChannel: false,
    bus,
    onBeforeClear: async () => { await bPending; },
    caches: { keys: async () => [], delete: async () => true },
    printLifecycle: { purgePrintArtifacts: () => { purgedB += 1; return 1; } },
  });

  const wipeBPromise = tabB.storage.clearAllUserData();
  await assert.rejects(() => tabA.storage.clearAllUserData());

  // Newly mounted observer C opens while B is still pending
  const tabC = await loadStorageInstance({
    local,
    hasBroadcastChannel: false,
    bus,
    printLifecycle: { purgePrintArtifacts: () => { purgedC += 1; return 1; } },
  });

  assert.equal(tabC.storage.isWipingInProgress(), true, 'C must block printing while B is pending');
  assert.equal(tabC.events.includes('tulongph-data-cleared'), false, 'C must receive no false success');
  const activeMarkers = Array.from(local.keys()).filter(k => k.startsWith('tulongph-wipe-active:'));
  assert.equal(activeMarkers.length, 1, 'B marker must survive A applicant-key cleanup');
  assert.equal(local.has('tulongph-wipe-outcome'), false, 'No residual outcome key in localStorage');
  assert.ok(purgedA >= 1 && purgedB >= 1);

  releaseB();
  await wipeBPromise;
  assert.equal(tabC.events.includes('tulongph-data-cleared'), true, 'C receives real completion once B settles');
  assert.equal(tabC.storage.isWipingInProgress(), true, 'Peer tab C stays blocked until reload after B completes');
  assert.ok(purgedC >= 1, 'Peer tab C purges print artifacts upon B completion');
});

test('IDB submission-boundary lease check: paused DB opener past 60s issues zero destructive requests, fails, and preserves fresh peer save', async () => {
  const local = new Map();
  const nowRef = { value: 10_000 };
  const storeData = new Map([['tulong_patient_profile', { firstName: 'Old' }]]);
  let clearCalls = 0;
  const openWaiters = [];

  const mockIndexedDB = {
    open() {
      const req = { onsuccess: null, onerror: null, result: null };
      openWaiters.push(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          close() {},
          transaction() {
            const tx = { oncomplete: null, onerror: null, onabort: null };
            return {
              objectStore() {
                return {
                  clear() {
                    clearCalls += 1;
                    storeData.clear();
                    queueMicrotask(() => tx.oncomplete?.());
                  },
                  delete(k) {
                    clearCalls += 1;
                    storeData.delete(k);
                    queueMicrotask(() => tx.oncomplete?.());
                  },
                };
              },
              set oncomplete(fn) { tx.oncomplete = fn; },
              set onerror(fn) { tx.onerror = fn; },
              set onabort(fn) { tx.onabort = fn; },
            };
          },
        };
        req.onsuccess?.();
      });
      return req;
    },
  };

  const tabA = await loadStorageInstance({ local, nowRef, indexedDB: mockIndexedDB });
  const wipePromise = tabA.storage.clearAllUserData();

  // Lease expires (61s) before DB open completes; recovered peer writes fresh record
  nowRef.value += 61_000;
  storeData.set('tulong_patient_profile', { firstName: 'FreshAfterRecovery' });

  // Release paused DB openers
  while (openWaiters.length) openWaiters.shift()();

  await assert.rejects(() => wipePromise);
  assert.equal(clearCalls, 0, 'Expired initiator must issue zero destructive IDB requests');
  assert.deepEqual(storeData.get('tulong_patient_profile'), { firstName: 'FreshAfterRecovery' });
});

test('Cache settlement: missing SW ack with unavailable caches fails, rejected sibling fails after all settle, and empty caches succeeds', async () => {
  // 1. Missing SW ack + unavailable caches -> fails
  const noCachesTab = await loadStorageInstance({ caches: null });
  await assert.rejects(() => noCachesTab.storage.clearAllUserData());

  // 2. Missing SW ack + caches.keys() throws -> fails
  const throwingCachesTab = await loadStorageInstance({
    caches: { keys: async () => { throw new Error('denied'); }, delete: async () => true },
  });
  await assert.rejects(() => throwingCachesTab.storage.clearAllUserData());

  // 3. One rejected cache deletion alongside a pending sibling waits for sibling to settle before failing
  let siblingSettled = false;
  const partialCacheTab = await loadStorageInstance({
    caches: {
      keys: async () => ['bad-cache', 'slow-cache'],
      delete: async name => {
        if (name === 'bad-cache') throw new Error('delete failed');
        await new Promise(r => setTimeout(r, 15));
        siblingSettled = true;
        return true;
      },
    },
  });
  await assert.rejects(() => partialCacheTab.storage.clearAllUserData());
  assert.equal(siblingSettled, true, 'All initiated cache deletions must settle before wipe-failed');

  // 4. Missing SW ack + verified empty caches -> succeeds
  const emptyCachesTab = await loadStorageInstance({
    caches: { keys: async () => [], delete: async () => true },
  });
  await emptyCachesTab.storage.clearAllUserData();
  assert.ok(emptyCachesTab.events.includes('tulongph-data-cleared'));
});


test('Already-submitted IDB clear late resolution/rejection after lease expiry aborts before fallback and preserves fresh save', async () => {
  for (const shouldReject of [false, true]) {
    const local = new Map();
    const nowRef = { value: 50_000 };
    const finishClear = [];
    let deleteCalls = 0;

    const mockIndexedDB = {
      open() {
        const req = { onsuccess: null, onerror: null, onupgradeneeded: null, result: null };
        queueMicrotask(() => {
          const storeNames = new Set(['keyval', 'workerSession']);
          req.result = {
            objectStoreNames: { contains: name => storeNames.has(name) },
            createObjectStore: name => storeNames.add(name),
            close() {},
            transaction() {
              const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
              return {
                objectStore() {
                  return {
                    clear() {
                      finishClear.push(() => {
                        if (shouldReject) {
                          tx.error = new Error('late clear error');
                          tx.onerror?.();
                        } else {
                          tx.oncomplete?.();
                        }
                      });
                    },
                    delete() {
                      deleteCalls += 1;
                      queueMicrotask(() => tx.oncomplete?.());
                    },
                  };
                },
                set oncomplete(fn) { tx.oncomplete = fn; },
                set onerror(fn) { tx.onerror = fn; },
                set onabort(fn) { tx.onabort = fn; },
              };
            },
          };
          req.onsuccess?.();
        });
        return req;
      },
    };

    const tabA = await loadStorageInstance({ local, nowRef, indexedDB: mockIndexedDB });
    const wipePromise = tabA.storage.clearAllUserData();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(finishClear.length, 2, 'Both IDB clears should be submitted before expiry');

    // Lease expires while already-submitted IDB clear is pending; peer writes fresh localStorage key
    nowRef.value += 61_000;
    local.set('tulongph_shared_family_context', JSON.stringify({ province: 'Cebu' }));

    while (finishClear.length) finishClear.shift()();
    await assert.rejects(() => wipePromise);
    assert.equal(deleteCalls, 0, 'Expired initiator must not issue fallback IDB deletes');
    assert.ok(local.has('tulongph_shared_family_context'), 'Fresh post-recovery record must survive');
  }
});

test('Live wipe >60s heartbeat stays active vs abandoned wipe (>60s without heartbeat) recovers cleanly', async () => {
  const local = new Map();
  const nowRef = { value: 100_000 };
  let releaseLive;
  const livePending = new Promise(resolve => { releaseLive = resolve; });

  const liveTab = await loadStorageInstance({
    local,
    nowRef,
    onBeforeClear: async () => { await livePending; },
  });
  const observerTab = await loadStorageInstance({ local, nowRef });

  const livePromise = liveTab.storage.clearAllUserData();
  // Advance past 60s while firing 15s heartbeats -> lease stays active
  for (let i = 0; i < 5; i += 1) {
    nowRef.value += 15_000;
    liveTab.intervals.forEach(h => { if (!h.cleared) h.fn(); });
  }
  assert.equal(observerTab.storage.isWipingInProgress(), true, 'Heartbeat-renewed wipe past 60s must remain active');
  releaseLive();
  await livePromise;
  assert.equal(observerTab.storage.isWipingInProgress(), false);

  // Abandoned wipe: marker written at t=0, no heartbeats, clock advances 61s -> observer recovers
  const abandonedLocal = new Map([
    ['tulongph-wipe-active:abandoned-1', JSON.stringify({ startedAt: 200_000, heartbeatAt: 200_000 })],
  ]);
  const abandonedNow = { value: 261_000 };
  const recoveredObserver = await loadStorageInstance({ local: abandonedLocal, nowRef: abandonedNow });
  assert.equal(recoveredObserver.storage.isWipingInProgress(), false, 'Abandoned wipe past 60s TTL must recover');
});
