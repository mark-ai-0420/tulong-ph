import { clear, createStore, del, get, set, update } from 'idb-keyval';
import type { PatientProfile, RepresentativeProfile, MedicalCase, StoredDocument, ApplicationRecord } from '@/types/assistance';

import type { StudentEducationProfile } from '@/types/education';
import type { BackupBundle } from './encryptedBackup';
import type { TreatmentSessionTracker } from './treatmentTracker';
import type { OFWCaseRecord } from './ofwTracker';
import { isGWATrackerRecord, type GWATrackerRecord } from './gwaTracker.ts';
import type { WorkerProfileInput } from '@/types/worker';
import type * as PhLocations from './data/phLocations.ts';

// The Philippine location dataset is ~180 KB gzip. Importing it statically here put it on
// every route, including /privacy and /install, because the root layout imports this module.
// It now loads on demand: pages that merge shared family context await loadLocationData()
// first, and the async shared-context writes await it themselves.
let locationData: typeof PhLocations | null = null;
let locationDataPromise: Promise<typeof PhLocations> | null = null;

export function loadLocationData(): Promise<typeof PhLocations> {
  if (!locationDataPromise) {
    locationDataPromise = import('./data/phLocations.ts').then((mod) => {
      locationData = mod;
      return mod;
    }).catch((error) => {
      locationDataPromise = null;
      throw error;
    });
  }
  return locationDataPromise;
}

function getProvince(province: string) {
  // Test harnesses stub the dataset with an empty module, as they did for the static import.
  return typeof locationData?.getProvince === 'function' ? locationData.getProvince(province) : undefined;
}
function getCity(province: string, city: string) {
  return typeof locationData?.getCity === 'function' ? locationData.getCity(province, city) : undefined;
}
function resolveLocationMetadata(province: string, city: string) {
  // Same fallback shape resolveLocationMetadata returns for an unknown place.
  return typeof locationData?.resolveLocationMetadata === 'function'
    ? locationData.resolveLocationMetadata(province, city)
    : { region: '', locationTier: 'other' as const, regionalDailyWage: 0, wageInfo: null };
}
import { purgePrintArtifacts } from './printLifecycle.ts';

export type RestoreSessionToken = symbol;
let activeRestoreToken: RestoreSessionToken | null = null;
let restoreLockActive = false;
let restoreSessionId: string | null = null;
let activeSessionId: string | null = null;
let activeSessionStartedAt = 0;
let lastCompletedAt = 0;
const RESTORE_LOCK_KEY = 'tulongph_restore_lock_session';
const RESTORE_COMPLETED_KEY = 'tulongph_restore_completed_at';
let loadedDocumentsRestoreMarker: string | null | undefined;
const RESTORE_LOCK_TTL_MS = 15000;
const RESTORE_JOURNAL_KEY = 'tulongph_restore_journal';
const RESTORE_JOURNAL_SESSION_KEY = 'tulongph_restore_journal_session';
let initialRecoveryRan = false;
let storageReadiness: Promise<void> | null = null;
let readinessRecovery: {
  entryGeneration: number;
  entryRestoreMarker: string | null;
  generation: number;
  restoreMarker: string;
} | null = null;

interface PersistentRestoreLock {
  sessionId: string;
  startedAt: number;
  expiresAt: number;
}

function getActivePersistentLock(): PersistentRestoreLock | null {
  const value = localStorage.getItem(RESTORE_LOCK_KEY) ?? null;
  if (value === null) return null;
  try {
    const lock: unknown = JSON.parse(value);
    if (typeof lock === 'object' && lock !== null
      && 'sessionId' in lock && typeof lock.sessionId === 'string' && lock.sessionId
      && 'startedAt' in lock && typeof lock.startedAt === 'number' && Number.isFinite(lock.startedAt)) {
      const expiresAt = 'expiresAt' in lock ? lock.expiresAt : lock.startedAt + RESTORE_LOCK_TTL_MS;
      if (typeof expiresAt === 'number' && Number.isFinite(expiresAt) && Date.now() < expiresAt) {
        return { sessionId: lock.sessionId, startedAt: lock.startedAt, expiresAt };
      }
    }
  } catch { /* Discard malformed leases so they cannot strand storage. */ }
  localStorage.removeItem(RESTORE_LOCK_KEY);
  return null;
}

function resetLocalRestoreSession(): void {
  activeRestoreToken = null;
  restoreSessionId = null;
  activeSessionId = null;
  activeSessionStartedAt = 0;
  restoreLockActive = false;
  incrementWipeGeneration();
}

function reconcileRestoreLockState(): boolean {
  const completedAt = Number(localStorage.getItem(RESTORE_COMPLETED_KEY));
  if (Number.isFinite(completedAt) && completedAt > lastCompletedAt) {
    lastCompletedAt = completedAt;
    incrementWipeGeneration();
  }
  if (restoreLockActive && getActivePersistentLock() === null) {
    resetLocalRestoreSession();
    initialRecoveryRan = false;
    dispatchBackupRestoreEvent('tulongph-backup-restore-failed');
    return false;
  }
  return restoreLockActive;
}

export async function ensureReadyForStorage(): Promise<void> {
  if (typeof window === 'undefined') return;
  reconcileRestoreLockState();
  if (activeRestoreToken !== null) return;
  if (storageReadiness) return storageReadiness;
  storageReadiness = (async () => {
    while (true) {
      reconcileRestoreLockState();
      const lock = getActivePersistentLock();
      if (lock !== null && lock.sessionId !== restoreSessionId) {
        incrementWipeGeneration();
        await new Promise<void>(resolve => {
          const finish = () => {
            clearTimeout(timer);
            window.removeEventListener('tulongph-data-restored', finish);
            window.removeEventListener('tulongph-backup-restore-failed', finish);
            resolve();
          };
          const timer = setTimeout(finish, Math.max(0, lock.expiresAt - Date.now()));
          window.addEventListener('tulongph-data-restored', finish);
          window.addEventListener('tulongph-backup-restore-failed', finish);
        });
        continue;
      }
      if (initialRecoveryRan) return;
      const entryGeneration = getWipeGeneration();
      const entryRestoreMarker = localStorage.getItem(RESTORE_COMPLETED_KEY);
      const recovered = await recoverAbandonedRestore();
      // A successful local recovery advances the generation once on begin and once on finish.
      const generation = getWipeGeneration();
      if (recovered && generation === entryGeneration + 2) {
        readinessRecovery = { entryGeneration, entryRestoreMarker, generation, restoreMarker: String(lastCompletedAt) };
      }
      reconcileRestoreLockState();
      const currentLock = getActivePersistentLock();
      if (currentLock !== null && currentLock.sessionId !== restoreSessionId) continue;
      initialRecoveryRan = true;
      return;
    }
  })();
  try { await storageReadiness; }
  finally { storageReadiness = null; }
}

export const WIPE_ACTIVE_PREFIX = 'tulongph-wipe-active:';
export const WIPE_OUTCOME_KEY = 'tulongph-wipe-outcome';
export const WIPE_LEASE_TTL_MS = 60_000;
export const WIPE_HEARTBEAT_INTERVAL_MS = 15_000;

let wiping = false;
let wipeFailedFrozen = false;
let wipeGeneration = 0;
let wipeActivityGeneration = 0;
const activeWipeIds = new Set<string>();

export const ROUTE_MEMORY_ROUTES = ['medical', 'education', 'worker'] as const;
export type RouteMemoryKey = (typeof ROUTE_MEMORY_ROUTES)[number];
export const ROUTE_MEMORY_TAB_PREFIX = 'tulongph_nav_tab:';
export const ROUTE_MEMORY_STEP_PREFIX = 'tulongph_nav_step:';
export const ROUTE_MEMORY_RESTORE_MARKER_KEY = 'tulongph_route_memory_restore_marker';

export function isWipeFailedFrozen(): boolean {
  return wipeFailedFrozen;
}

export function clearRouteMemory(): boolean {
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') return true;
  let allCleared = true;
  for (const route of ROUTE_MEMORY_ROUTES) {
    try {
      sessionStorage.removeItem(`${ROUTE_MEMORY_TAB_PREFIX}${route}`);
    } catch {
      allCleared = false;
    }
    try {
      sessionStorage.removeItem(`${ROUTE_MEMORY_STEP_PREFIX}${route}`);
    } catch {
      allCleared = false;
    }
  }
  try {
    sessionStorage.removeItem(ROUTE_MEMORY_RESTORE_MARKER_KEY);
  } catch {
    allCleared = false;
  }
  return allCleared;
}

export function readCurrentRestoreMarker(): string {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return '';
  try {
    return localStorage.getItem(RESTORE_COMPLETED_KEY) ?? '';
  } catch {
    return '';
  }
}

export function reconcileRouteMemoryRestoreMarker(): { ok: boolean; marker: string } {
  const marker = readCurrentRestoreMarker();
  if (typeof window === 'undefined' || typeof sessionStorage === 'undefined') {
    return { ok: true, marker };
  }
  let storedMarker = '';
  try {
    storedMarker = sessionStorage.getItem(ROUTE_MEMORY_RESTORE_MARKER_KEY) ?? '';
  } catch {
    return { ok: false, marker };
  }
  if (marker !== storedMarker) {
    const cleared = clearRouteMemory();
    return { ok: cleared, marker };
  }
  return { ok: true, marker };
}

interface WipeLeaseRecord {
  startedAt: number;
  heartbeatAt: number;
}

function listLocalStorageKeys(): string[] {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return [];
  try {
    if (typeof localStorage.length === 'number' && typeof localStorage.key === 'function') {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (typeof key === 'string') keys.push(key);
      }
      return keys;
    }
    return Object.keys(localStorage);
  } catch {
    return [];
  }
}

function parseWipeLease(raw: string | null): WipeLeaseRecord | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<WipeLeaseRecord>;
    if (typeof parsed.startedAt === 'number' && Number.isFinite(parsed.startedAt)
      && typeof parsed.heartbeatAt === 'number' && Number.isFinite(parsed.heartbeatAt)) {
      return { startedAt: parsed.startedAt, heartbeatAt: parsed.heartbeatAt };
    }
  } catch {
    /* Ignore malformed marker. */
  }
  return null;
}

function hasActiveWipeMarker(now = Date.now()): boolean {
  for (const key of listLocalStorageKeys()) {
    if (!key.startsWith(WIPE_ACTIVE_PREFIX)) continue;
    try {
      const lease = parseWipeLease(localStorage.getItem(key));
      if (lease && now - lease.heartbeatAt < WIPE_LEASE_TTL_MS) {
        return true;
      }
    } catch {
      /* Ignore storage read errors. */
    }
  }
  return false;
}

function isOwnLeaseActive(wipeId: string, now = Date.now()): boolean {
  if (!activeWipeIds.has(wipeId)) return false;
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return true;
  try {
    const lease = parseWipeLease(localStorage.getItem(`${WIPE_ACTIVE_PREFIX}${wipeId}`));
    if (!lease) return false;
    return now - lease.heartbeatAt < WIPE_LEASE_TTL_MS;
  } catch {
    return false;
  }
}

function parsePrivacyMessage(data: unknown): { type: 'wipe-start' | 'wipe-complete' | 'wipe-failed'; wipeId: string } | null {
  if (data === 'wipe-start' || data === 'wipe-complete' || data === 'wipe-failed') {
    return { type: data, wipeId: 'legacy' };
  }
  if (typeof data === 'object' && data !== null && 'type' in data) {
    const type = (data as { type?: unknown }).type;
    const wipeId = (data as { wipeId?: unknown }).wipeId;
    if ((type === 'wipe-start' || type === 'wipe-complete' || type === 'wipe-failed')
      && typeof wipeId === 'string' && wipeId.length > 0) {
      return { type, wipeId };
    }
  }
  return null;
}

export function isWipingInProgress(): boolean {
  return wiping || activeWipeIds.size > 0 || hasActiveWipeMarker();
}

export function getWipeGeneration(): number {
  return wipeGeneration;
}

export function incrementWipeGeneration(): number {
  wipeGeneration++;
  return wipeGeneration;
}

function recordWipeActivity(): void {
  wipeActivityGeneration++;
  incrementWipeGeneration();
}

function notifyWipeStateChanged() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('tulongph-wipe-state-changed'));
}

// A second open pillar must not write an old profile back after a privacy wipe.
const privacyChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('tulongph-privacy') : null;
if (privacyChannel) {
  privacyChannel.onmessage = (event: MessageEvent<unknown>) => {
    const message = parsePrivacyMessage(event.data);
    if (!message) return;
    if (message.type === 'wipe-start') {
      recordWipeActivity();
      activeWipeIds.add(message.wipeId);
      notifyWipeStateChanged();
      purgePrintArtifacts();
    }
    if (message.type === 'wipe-complete') {
      recordWipeActivity();
      activeWipeIds.delete(message.wipeId);
      wiping = true;
      purgePrintArtifacts();
      try { sessionStorage.clear(); } catch { window.alert('Burahin ang session data sa browser bago umalis.'); }
      window.dispatchEvent(new Event('tulongph-data-cleared'));
    }
    if (message.type === 'wipe-failed') {
      recordWipeActivity();
      wipeFailedFrozen = true;
      activeWipeIds.delete(message.wipeId);
      if (activeWipeIds.size === 0 && !hasActiveWipeMarker()) {
        wiping = false;
      }
      notifyWipeStateChanged();
    }
  };
}

const backupChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('tulongph-backup') : null;
function dispatchBackupRestoreEvent(type: string) {
  if (type === 'tulongph-data-restored') {
    try {
      reconcileRouteMemoryRestoreMarker();
    } catch {
      /* Never fail a restore because of sessionStorage restrictions. */
    }
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(type));
}
if (backupChannel) {
  backupChannel.onmessage = (event: MessageEvent<unknown>) => {
    const message = event.data;
    if (typeof message === 'object' && message !== null
      && 'type' in message && message.type === 'restore-start'
      && 'sessionId' in message && typeof message.sessionId === 'string'
      && 'startedAt' in message && typeof message.startedAt === 'number' && Number.isFinite(message.startedAt)
      && message.sessionId !== restoreSessionId) {
      const { sessionId, startedAt } = message;
      // A delayed start from a completed session must not lock ordinary saves again.
      if (startedAt <= lastCompletedAt) return;
      if (restoreLockActive) {
        const incomingBeats = startedAt < activeSessionStartedAt
          || (startedAt === activeSessionStartedAt && sessionId < (activeSessionId ?? ''));
        if (!incomingBeats) return;
        if (activeRestoreToken !== null) {
          const forfeitedSessionId = restoreSessionId;
          if (getActivePersistentLock()?.sessionId === restoreSessionId) {
            localStorage.setItem(RESTORE_LOCK_KEY, JSON.stringify({ sessionId, startedAt, expiresAt: startedAt + RESTORE_LOCK_TTL_MS }));
          }
          resetLocalRestoreSession();
          backupChannel?.postMessage({ type: 'restore-forfeited', sessionId: forfeitedSessionId });
        }
      }
      activeSessionId = sessionId;
      activeSessionStartedAt = startedAt;
      restoreLockActive = true;
      incrementWipeGeneration();
      dispatchBackupRestoreEvent('tulongph-backup-restore-started');
    }
    const completion = typeof message === 'object' && message !== null
      && 'sessionId' in message && message.sessionId === activeSessionId
      && 'type' in message ? message.type : message;
    if (completion === 'restore-complete' || completion === 'restore-failed') {
      const completedAt = typeof message === 'object' && message && 'completedAt' in message
        && typeof message.completedAt === 'number' ? message.completedAt : Date.now();
      lastCompletedAt = Math.max(lastCompletedAt, completedAt);
      restoreLockActive = false;
      activeSessionId = null;
      activeSessionStartedAt = 0;
      activeRestoreToken = null;
      incrementWipeGeneration();
      dispatchBackupRestoreEvent(completion === 'restore-complete' ? 'tulongph-data-restored' : 'tulongph-backup-restore-failed');
    }
  };
}

export function beginBackupRestore(): RestoreSessionToken | null {
  reconcileRestoreLockState();
  if (restoreLockActive || isWipingInProgress() || isWipeFailedFrozen() || getActivePersistentLock() !== null) return null;
  lastCompletedAt = Math.max(lastCompletedAt, Number(localStorage.getItem(RESTORE_COMPLETED_KEY)) || 0);
  const startedAt = Math.max(Date.now(), lastCompletedAt + 1);
  const sessionId = crypto.randomUUID();
  const token = Symbol('tulongph-restore-token');
  localStorage.setItem(RESTORE_LOCK_KEY, JSON.stringify({ sessionId, startedAt, expiresAt: startedAt + RESTORE_LOCK_TTL_MS }));
  activeRestoreToken = token;
  restoreSessionId = sessionId;
  activeSessionId = sessionId;
  activeSessionStartedAt = startedAt;
  restoreLockActive = true;
  incrementWipeGeneration();
  backupChannel?.postMessage({ type: 'restore-start', sessionId, startedAt });
  dispatchBackupRestoreEvent('tulongph-backup-restore-started');
  return token;
}

export function finishBackupRestore(token: RestoreSessionToken, success: boolean): void {
  if (token !== activeRestoreToken) {
    if (restoreLockActive && activeRestoreToken === null) {
      restoreLockActive = false;
      activeSessionId = null;
      activeSessionStartedAt = 0;
    }
    return;
  }
  const sessionId = restoreSessionId;
  const prevCompleted = Math.max(lastCompletedAt, Number(localStorage.getItem(RESTORE_COMPLETED_KEY)) || 0);
  const completedAt = Math.max(Date.now(), activeSessionStartedAt, prevCompleted + 1);
  localStorage.setItem(RESTORE_COMPLETED_KEY, String(completedAt));
  if (getActivePersistentLock()?.sessionId === restoreSessionId) localStorage.removeItem(RESTORE_LOCK_KEY);
  lastCompletedAt = completedAt;
  resetLocalRestoreSession();
  backupChannel?.postMessage({ type: success ? 'restore-complete' : 'restore-failed', sessionId, completedAt });
  dispatchBackupRestoreEvent(success ? 'tulongph-data-restored' : 'tulongph-backup-restore-failed');
}
function canWriteDuringRestore(token?: RestoreSessionToken): boolean {
  reconcileRestoreLockState();
  if (token) {
    if (token !== activeRestoreToken) return false;
    const lock = getActivePersistentLock();
    if (lock === null || lock.sessionId !== restoreSessionId
      || Number(localStorage.getItem(RESTORE_COMPLETED_KEY)) >= activeSessionStartedAt) {
      resetLocalRestoreSession();
      return false;
    }
    return true;
  }
  return !restoreLockActive && getActivePersistentLock() === null;
}

export function canPersistRouteMemory(): boolean {
  if (typeof window === 'undefined') return false;
  return canWriteDuringRestore(undefined) && !isWipingInProgress() && !isWipeFailedFrozen();
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    if (activeRestoreToken && restoreSessionId && getActivePersistentLock()?.sessionId === restoreSessionId) {
      localStorage.removeItem(RESTORE_LOCK_KEY);
    }
  });
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(WIPE_ACTIVE_PREFIX)) {
      const id = event.key.slice(WIPE_ACTIVE_PREFIX.length);
      if (event.newValue) {
        const lease = parseWipeLease(event.newValue);
        if (lease && Date.now() - lease.heartbeatAt < WIPE_LEASE_TTL_MS) {
          recordWipeActivity();
          activeWipeIds.add(id);
          notifyWipeStateChanged();
          purgePrintArtifacts();
        }
      } else {
        activeWipeIds.delete(id);
      }
      return;
    }
    if (event.key === WIPE_OUTCOME_KEY && event.newValue) {
      try {
        const outcome = JSON.parse(event.newValue) as { wipeId?: string; status?: string };
        if (typeof outcome.wipeId === 'string') {
          activeWipeIds.delete(outcome.wipeId);
        }
        if (outcome.status === 'complete') {
          recordWipeActivity();
          wiping = true;
          purgePrintArtifacts();
          try { sessionStorage.clear(); } catch { window.alert('Burahin ang session data sa browser bago umalis.'); }
          window.dispatchEvent(new Event('tulongph-data-cleared'));
        } else if (outcome.status === 'failed') {
          recordWipeActivity();
          wipeFailedFrozen = true;
          if (activeWipeIds.size === 0 && !hasActiveWipeMarker()) {
            wiping = false;
          }
          notifyWipeStateChanged();
        }
      } catch {
        /* Ignore malformed outcome payload. */
      }
      return;
    }
    if (event.key === null && !privacyChannel && !hasActiveWipeMarker()) {
      recordWipeActivity();
      wiping = true;
      purgePrintArtifacts();
      try { sessionStorage.clear(); } catch { window.alert('Burahin ang session data sa browser bago umalis.'); }
      window.dispatchEvent(new Event('tulongph-data-cleared'));
    }
  });
}

const KEYS = {
  PATIENT: 'tulong_patient_profile',
  REPRESENTATIVE: 'tulong_representative_profile',
  CASE: 'tulong_medical_case',
  DOCUMENTS: 'tulong_documents',
  APPLICATIONS: 'tulong_applications',
  LANGUAGE: 'tulong_preferred_language',
  EDUCATION: 'tulongph_education_session',
  WORKER: 'tulongph_worker_session',
  SHARED_CONTEXT: 'tulongph_shared_family_context',
  TREATMENT_TRACKER: 'tulong_treatment_tracker',
  OFW_CASE_TRACKER: 'tulong_ofw_case_tracker',
  GWA_TRACKER: 'tulong_gwa_tracker',
};

interface RestoreJournal {
  sessionId: string;
  snapshot: BackupBundle;
}

export async function saveRestoreJournal(token: RestoreSessionToken, snapshot: BackupBundle): Promise<void> {
  if (isWipingInProgress() || !canWriteDuringRestore(token)) throw new Error('RESTORE_SESSION_LOST');
  const generation = wipeGeneration;
  const sessionId = restoreSessionId;
  if (sessionId === null) throw new Error('RESTORE_SESSION_LOST');
  const journal = { sessionId, snapshot };
  localStorage.setItem(RESTORE_JOURNAL_SESSION_KEY, sessionId);
  await set(`${RESTORE_JOURNAL_KEY}_${sessionId}`, journal);
  if (isWipingInProgress() || generation !== wipeGeneration || !canWriteDuringRestore(token)) throw new Error('RESTORE_SESSION_LOST');
}

async function deleteRestoreJournal(sessionId: string | null): Promise<void> {
  if (sessionId) await del(`${RESTORE_JOURNAL_KEY}_${sessionId}`);
  await del(RESTORE_JOURNAL_KEY);
  localStorage.removeItem(RESTORE_JOURNAL_SESSION_KEY);
}

export async function clearRestoreJournal(token?: RestoreSessionToken): Promise<void> {
  if (token !== undefined && !canWriteDuringRestore(token)) return;
  if (token === undefined && getActivePersistentLock() !== null) return;
  await deleteRestoreJournal(localStorage.getItem(RESTORE_JOURNAL_SESSION_KEY) ?? restoreSessionId);
}

export async function recoverAbandonedRestore(): Promise<boolean> {
  const persistentLock = typeof window === 'undefined' ? null : localStorage.getItem(RESTORE_LOCK_KEY);
  if (typeof window === 'undefined' || isWipingInProgress() || getActivePersistentLock() !== null) return false;
  let sessionId = localStorage.getItem(RESTORE_JOURNAL_SESSION_KEY);
  if (!sessionId && persistentLock) {
    try {
      const lock: unknown = JSON.parse(persistentLock);
      if (typeof lock === 'object' && lock !== null && 'sessionId' in lock && typeof lock.sessionId === 'string') sessionId = lock.sessionId;
    } catch { /* Legacy journals can still be recovered without a valid lease. */ }
  }
  const journalKey = sessionId ? `${RESTORE_JOURNAL_KEY}_${sessionId}` : RESTORE_JOURNAL_KEY;
  const readJournal = async () => {
    try {
      return (await get<RestoreJournal>(journalKey)) ?? (await get<RestoreJournal>(RESTORE_JOURNAL_KEY));
    } catch {
      return null;
    }
  };
  const journal = await readJournal();
  if (!journal) return false;
  const token = beginBackupRestore();
  if (token === null) return false;
  const generation = wipeGeneration;
  const assertOwnership = () => {
    if (isWipingInProgress() || generation !== wipeGeneration || !canWriteDuringRestore(token)) throw new Error('RESTORE_SESSION_LOST');
  };
  try {
    // Re-read under the lease in case another tab recovered while the first read was pending.
    const currentJournal = await readJournal();
    assertOwnership();
    if (!currentJournal || currentJournal.sessionId !== journal.sessionId) {
      finishBackupRestore(token, false);
      return false;
    }
    const snapshot = currentJournal.snapshot;
    const entries = [
      [KEYS.PATIENT, snapshot.patient], [KEYS.REPRESENTATIVE, snapshot.representative],
      [KEYS.CASE, snapshot.medicalCase], [KEYS.DOCUMENTS, snapshot.documents],
      [KEYS.APPLICATIONS, snapshot.applications],
    ] as const;
    for (const [key, value] of entries) {
      assertOwnership();
      await set(key, value);
    }
    assertOwnership();
    if (snapshot.workerSession) await set(KEYS.WORKER, snapshot.workerSession, workerSessionStore);
    else await del(KEYS.WORKER, workerSessionStore);
    assertOwnership();
    if (snapshot.treatmentTracker) await set(KEYS.TREATMENT_TRACKER, snapshot.treatmentTracker);
    else await del(KEYS.TREATMENT_TRACKER);
    assertOwnership();
    if (snapshot.ofwCaseTracker) await set(KEYS.OFW_CASE_TRACKER, snapshot.ofwCaseTracker);
    else await del(KEYS.OFW_CASE_TRACKER);
    assertOwnership();
    if (snapshot.gwaTracker && isGWATrackerRecord(snapshot.gwaTracker)) await set(KEYS.GWA_TRACKER, snapshot.gwaTracker);
    else await del(KEYS.GWA_TRACKER);
    assertOwnership();
    localStorage.removeItem(KEYS.WORKER);
    for (const [key, value] of [[KEYS.EDUCATION, snapshot.educationSession], [KEYS.SHARED_CONTEXT, snapshot.sharedFamilyContext]] as const) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    }
    assertOwnership();
    await deleteRestoreJournal(journal.sessionId);
    assertOwnership();
    finishBackupRestore(token, true);
    return true;
  } catch (error) {
    finishBackupRestore(token, false);
    throw error;
  }
}

export interface SharedFamilyContext {
  province?: string;
  cityMunicipality?: string;
  barangay?: string;
  region?: string;
  locationTier?: 'NCR' | 'HUC' | 'other';
  regionalDailyWage?: number;
  is4Ps?: boolean;
  isPWD?: boolean;
  isOFW?: boolean;
  isSoloParent?: boolean;
  isSeniorCitizen?: boolean;
  monthlyIncome?: number;
  sourcePillar?: 'medical' | 'education' | 'worker';
  updatedAt?: string;
}

function normalizeSharedFamilyContext(value: unknown): SharedFamilyContext | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const context: SharedFamilyContext = {};
  for (const key of ['province', 'cityMunicipality', 'barangay', 'region'] as const) {
    if (typeof record[key] === 'string') context[key] = record[key].slice(0, 150);
  }
  if (record.locationTier === 'NCR' || record.locationTier === 'HUC' || record.locationTier === 'other') {
    context.locationTier = record.locationTier;
  }
  for (const key of ['regionalDailyWage', 'monthlyIncome'] as const) {
    const amount = record[key];
    if (typeof amount === 'number' && Number.isFinite(amount) && amount >= 0) context[key] = amount;
  }
  for (const key of ['is4Ps', 'isPWD', 'isOFW', 'isSoloParent', 'isSeniorCitizen'] as const) {
    if (typeof record[key] === 'boolean') context[key] = record[key];
  }
  if (record.sourcePillar === 'medical' || record.sourcePillar === 'education' || record.sourcePillar === 'worker') {
    context.sourcePillar = record.sourcePillar;
  }
  if (typeof record.updatedAt === 'string') context.updatedAt = record.updatedAt.slice(0, 40);
  return Object.keys(context).length ? context : null;
}

type SharedAddress = {
  province?: string;
  cityMunicipality?: string;
  barangay?: string;
  region?: string;
};

const locationKey = (value: string) => value.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function sameProvince(left: string, right: string): boolean {
  const leftName = typeof getProvince === 'function' ? (getProvince(left)?.name ?? left) : left;
  const rightName = typeof getProvince === 'function' ? (getProvince(right)?.name ?? right) : right;
  return locationKey(leftName) === locationKey(rightName);
}

function sameCity(province: string, left: string, right: string): boolean {
  const leftName = typeof getCity === 'function' ? (getCity(province, left)?.name ?? left) : left;
  const rightName = typeof getCity === 'function' ? (getCity(province, right)?.name ?? right) : right;
  return locationKey(leftName) === locationKey(rightName);
}

function adoptSharedAddress<T extends SharedAddress>(current: T, context: SharedFamilyContext): T {
  const province = context.province?.trim() ?? '';
  const city = context.cityMunicipality?.trim() ?? '';
  const hasIncomingHierarchy = Boolean(province || city);
  return {
    ...current,
    ...(hasIncomingHierarchy ? {
      province,
      cityMunicipality: city,
      barangay: context.barangay?.trim() ?? '',
    } : context.barangay?.trim() && !current.barangay?.trim() ? { barangay: context.barangay.trim() } : {}),
    ...('region' in current && (context.region?.trim() || province)
      ? { region: context.region?.trim() || getProvince(province)?.region || '' }
      : {}),
  };
}

function mergeSharedAddress<T extends SharedAddress>(current: T, context: SharedFamilyContext): { address: T; matchesContext: boolean } {
  const province = current.province?.trim() ?? '';
  const city = current.cityMunicipality?.trim() ?? '';
  const incomingProvince = context.province?.trim() ?? '';
  const incomingCity = context.cityMunicipality?.trim() ?? '';
  const hasCurrentHierarchy = Boolean(province || city);

  if (!hasCurrentHierarchy) {
    return { address: adoptSharedAddress(current, context), matchesContext: true };
  }

  // A partial incoming hierarchy cannot prove that its city or barangay belongs to the saved parent.
  if (!incomingProvince || !incomingCity) return { address: current, matchesContext: false };
  if ((province && !sameProvince(province, incomingProvince)) || (city && !sameCity(incomingProvince, city, incomingCity))) {
    return { address: current, matchesContext: false };
  }

  if (!province || !city) return { address: adoptSharedAddress(current, context), matchesContext: true };

  return {
    address: {
      ...current,
      ...(!province ? { province: incomingProvince } : {}),
      ...(!city ? { cityMunicipality: incomingCity } : {}),
      ...(!current.barangay?.trim() && context.barangay?.trim() ? { barangay: context.barangay.trim() } : {}),
      ...('region' in current && context.region?.trim() ? { region: context.region.trim() } : {}),
    },
    matchesContext: true,
  };
}

function sharedLocationMetadata(address: SharedAddress, matchesContext: boolean) {
  if (!matchesContext || !address.province?.trim() || !address.cityMunicipality?.trim()) return null;
  return resolveLocationMetadata(address.province, address.cityMunicipality);
}

export function applySharedFamilyContextToPatient(patient: PatientProfile, context: SharedFamilyContext): PatientProfile {
  const { address } = mergeSharedAddress(patient.address, context);
  const next = { ...patient, address };
  if (context.is4Ps) next.is4PsBeneficiary = true;
  if (context.isPWD) next.isPWD = true;
  if (context.isOFW) next.isOFWOrDependent = true;
  if (context.isSoloParent) next.isSoloParent = true;
  if (context.isSeniorCitizen) next.isSeniorCitizen = true;
  if (context.monthlyIncome !== undefined && (patient.monthlyHouseholdIncome === undefined || patient.monthlyHouseholdIncome === 0 || patient.monthlyHouseholdIncome === defaultPatientProfile.monthlyHouseholdIncome)) {
    next.monthlyHouseholdIncome = context.monthlyIncome;
  }
  return next;
}

export function mergeEducationSharedContext<T extends object>(
  profile: T,
  context: SharedFamilyContext,
  options?: { hasSavedIncome?: boolean },
): T {
  const current = profile as Record<string, unknown>;
  const { address, matchesContext } = mergeSharedAddress(current, context);
  const merged = { ...current, ...address };
  const metadata = sharedLocationMetadata(address, matchesContext);
  if (metadata) merged.location = metadata.locationTier;
  if (metadata && current.regionalDailyWageManual !== true) {
    merged.regionalDailyWage = metadata.regionalDailyWage;
  }
  if (context.is4Ps && current.is4PsOrListahanan !== true) merged.is4PsOrListahanan = true;
  if (context.isPWD && current.isPWD !== true) merged.isPWD = true;
  if (context.isOFW && current.isOWWADependent !== true) merged.isOWWADependent = true;
  if (context.isSoloParent && current.isSoloParentDependent !== true) merged.isSoloParentDependent = true;
  const annualized = context.monthlyIncome !== undefined
    && Number.isFinite(context.monthlyIncome)
    && context.monthlyIncome > 0
    ? Math.round(context.monthlyIncome * 12) : NaN;
  const hasSavedIncome = options?.hasSavedIncome ?? (current.annualHouseholdIncome !== 0 && current.annualHouseholdIncome !== undefined);
  if (!hasSavedIncome && Number.isFinite(annualized) && annualized > 0) {
    merged.annualHouseholdIncome = annualized;
  }
  return merged as T;
}

export function mergeWorkerSharedContext<T extends object>(profile: T, context: SharedFamilyContext): T {
  const current = profile as Record<string, unknown>;
  const { address, matchesContext } = mergeSharedAddress(current, context);
  const merged = { ...current, ...address };
  const metadata = sharedLocationMetadata(address, matchesContext);
  if (metadata && current.regionalDailyWageManual !== true) {
    merged.regionalDailyWage = metadata.regionalDailyWage;
  }
  if (!current.hasDisabilityOrDependent && context.isPWD) merged.hasDisabilityOrDependent = true;
  return merged as T;
}

export function getWorkerBridgeScenario(search: string): 'funeral' | 'sickness' | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const scenario = params.get('scenario');
  return scenario === 'funeral' || scenario === 'sickness' ? scenario : null;
}

export interface WorkerSessionData extends WorkerProfileInput {
  province?: string;
  cityMunicipality?: string;
  barangay?: string;
  hasDisabilityOrDependent?: boolean;
  worksheetName?: string;
  worksheetEmployer?: string;
  worksheetEmployerAddress?: string;
  worksheetStartDate?: string;
  worksheetEndDate?: string;
  worksheetUnpaidDetails?: string;
  worksheetEventDetails?: string;
  worksheetProjectTitle?: string;
  worksheetProposedBudget?: string;
}

export const WORKER_WORKSHEET_LIMITS = {
  worksheetName: 200,
  worksheetEmployer: 200,
  worksheetEmployerAddress: 200,
  worksheetStartDate: 10,
  worksheetEndDate: 10,
  worksheetUnpaidDetails: 2000,
  worksheetEventDetails: 2000,
  worksheetProjectTitle: 200,
  worksheetProposedBudget: 2000,
} as const;

export type WorkerWorksheetFields = { [K in keyof typeof WORKER_WORKSHEET_LIMITS]: string };

export const defaultWorkerWorksheetFields: WorkerWorksheetFields = {
  worksheetName: '',
  worksheetEmployer: '',
  worksheetEmployerAddress: '',
  worksheetStartDate: '',
  worksheetEndDate: '',
  worksheetUnpaidDetails: '',
  worksheetEventDetails: '',
  worksheetProjectTitle: '',
  worksheetProposedBudget: '',
};

const workerWageNumberLimits = {
  unpaidDays: 1_000_000_000,
  monthsWorkedInCurrentYear: 12,
  unusedServiceIncentiveLeaveDays: 5,
  yearsOfService: 1_000_000_000,
  unpaidOvertimeHours: 1_000_000_000,
  unpaidHolidayDays: 1_000_000_000,
} as const;

const WORKER_SESSION_ALLOWED_KEYS = [
  'sector', 'scenario', 'payrollSchedule', 'maternityType', 'contingencyDate', 'owwaMembership',
  'province', 'cityMunicipality', 'barangay', 'separationCause', 'pensionType', 'mp2ContributionMode',
  'mp2PayoutType', 'worksheetName', 'worksheetEmployer', 'worksheetEmployerAddress', 'worksheetStartDate',
  'worksheetEndDate', 'worksheetUnpaidDetails', 'worksheetEventDetails', 'worksheetProjectTitle',
  'worksheetProposedBudget',
  'monthlySalary', 'averageMonthlySalaryCredit', 'highestSixMonthlySalaryCredit',
  'funeralAverageMonthlySalaryCredit', 'unemploymentAverageMonthlySalaryCredit', 'contributionMonths',
  'recentContributionMonths', 'qualifyingBenefitContributions', 'unemploymentRecentContributions',
  'age', 'pagibigContributionMonths', 'pagibigTAV', 'pagibigOutstandingLoan', 'sssOutstandingLoan',
  'sssCalamityOutstandingLoan', 'loanProratedDays', 'sicknessDays', 'approvedECMedicalReimbursement',
  'gsisNetTakeHomePay', 'gsisOutstandingLoan', 'gsisLoanTermYears', 'gsisEmergencyOutstanding',
  'regionalDailyWage', 'tupadDays', 'unpaidDays', 'monthsWorkedInCurrentYear',
  'unusedServiceIncentiveLeaveDays', 'yearsOfService', 'unpaidOvertimeHours', 'unpaidHolidayDays',
  'disabilityDurationMonths', 'gsisAdvanceInsuranceMonths', 'mp2MonthlyContribution',
  'mp2OneTimeDeposit', 'mp2DividendRatePercent',
  'pagibigRecentContribution', 'ofwSeaBased', 'hadRecentCondonation', 'hasPastDueLoan',
  'employerRemittancesCurrent', 'calamityDeclared', 'employerDifferentialExempt', 'sickLeaveExhausted',
  'isWorkRelated', 'hasPermanentDisability', 'involuntarilySeparated',
  'unemploymentClaimWithinThreeYears', 'gsisPermanent', 'gsisEmergencyRenewal',
  'regionalDailyWageManual', 'returnedWithinThreeYears', 'hasDisabilityOrDependent',
] as const;

function normalizeWorkerSession(value: unknown): WorkerSessionData | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};
  for (const key of WORKER_SESSION_ALLOWED_KEYS) {
    if (Object.prototype.hasOwnProperty.call(record, key) && record[key] !== undefined) {
      cleaned[key] = record[key];
    }
  }
  const normalized = cleaned as unknown as WorkerSessionData;
  for (const [key, limit] of Object.entries(workerWageNumberLimits) as [keyof typeof workerWageNumberLimits, number][]) {
    const amount = record[key];
    Object.assign(normalized, { [key]: typeof amount === 'number' && Number.isFinite(amount)
      ? Math.min(limit, Math.max(0, amount)) : 0 });
  }
  if (!['none', 'redundancy', 'retrenchment_closure', 'disease'].includes(String(record.separationCause))) {
    normalized.separationCause = 'none';
  }
  return normalized;
}

export function normalizeWorkerWorksheetFields(value: unknown): WorkerWorksheetFields {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return Object.fromEntries(
    Object.entries(WORKER_WORKSHEET_LIMITS).map(([key, maxLength]) => [
      key,
      typeof record[key] === 'string' ? record[key].slice(0, maxLength) : '',
    ]),
  ) as WorkerWorksheetFields;
}

const workerSessionStore = createStore('tulongph-worker-session', 'workerSession');

export const defaultPatientProfile: PatientProfile = {
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  gender: 'female',
  civilStatus: 'married',
  contactNumber: '',
  email: '',
  address: {
    street: '',
    barangay: '',
    cityMunicipality: '',
    province: '',
    region: 'NCR',
  },
  philhealthNumber: '',
  isSeniorCitizen: false,
  isPWD: false,
  is4PsBeneficiary: false,
  isOFWOrDependent: false,
  isSoloParent: false,
  socioeconomicClass: 'indigent',
  monthlyHouseholdIncome: 12000,
};

export const defaultRepresentativeProfile: RepresentativeProfile = {
  isPatientHimself: true,
  fullName: '',
  relationshipToPatient: 'Self',
  contactNumber: '',
  email: '',
  validIdType: 'UMID / PhilSys National ID',
  validIdNumber: '',
};

export const defaultMedicalCase: MedicalCase = {
  category: 'hospitalization',
  diagnosis: '',
  hospitalName: '',
  hospitalType: 'public_doh',
  hospitalCity: 'Manila',
  hasMalasakitCenter: true,
  attendingPhysician: '',
  physicianLicenseNo: '',
  totalHospitalBill: 0,
  philhealthDeduction: 0,
  seniorPwdDiscount: 0,
  netRemainingBalance: 0,
  neededAssistanceType: 'guarantee_letter',
  dateAdmitted: '',
  admissionStatus: 'confined_running_bill',
};

// Storage Helpers
async function saveSimpleRecord<T>(key: string, data: T, token?: RestoreSessionToken): Promise<void> {
  if (token === undefined) await ensureReadyForStorage();
  if (typeof window === 'undefined' || isWipingInProgress() || !canWriteDuringRestore(token)) return;
  await set(key, data);
}

async function loadSimpleRecord<T>(key: string, fallback: T): Promise<T> {
  await ensureReadyForStorage();
  if (typeof window === 'undefined') return fallback;
  const data = await get<T>(key);
  return data || fallback;
}

async function saveTrackedRecord<T>(key: string, data: T, token?: RestoreSessionToken): Promise<void> {
  const expectedGeneration = wipeGeneration;
  await ensureReadyForStorage();
  if (typeof window === 'undefined' || isWipingInProgress() || (token === undefined && expectedGeneration !== wipeGeneration)) return;
  if (!canWriteDuringRestore(token)) return;
  await set(key, data);
}

async function loadNullableRecord<T>(key: string): Promise<T | null> {
  await ensureReadyForStorage();
  if (typeof window === 'undefined') return null;
  return (await get<T>(key)) ?? null;
}

async function clearTrackedRecord(key: string, token?: RestoreSessionToken): Promise<void> {
  const expectedGeneration = wipeGeneration;
  await ensureReadyForStorage();
  if (typeof window === 'undefined' || isWipingInProgress() || (token === undefined && expectedGeneration !== wipeGeneration)) return;
  if (!canWriteDuringRestore(token)) return;
  await del(key);
}

export async function savePatientProfile(data: PatientProfile, token?: RestoreSessionToken): Promise<void> {
  return saveSimpleRecord(KEYS.PATIENT, data, token);
}

export async function loadPatientProfile(): Promise<PatientProfile> {
  return loadSimpleRecord<PatientProfile>(KEYS.PATIENT, defaultPatientProfile);
}

export async function saveRepresentativeProfile(data: RepresentativeProfile, token?: RestoreSessionToken): Promise<void> {
  return saveSimpleRecord(KEYS.REPRESENTATIVE, data, token);
}

export async function loadRepresentativeProfile(): Promise<RepresentativeProfile> {
  return loadSimpleRecord<RepresentativeProfile>(KEYS.REPRESENTATIVE, defaultRepresentativeProfile);
}

export async function saveMedicalCase(data: MedicalCase, token?: RestoreSessionToken): Promise<void> {
  return saveSimpleRecord(KEYS.CASE, data, token);
}

export async function loadMedicalCase(): Promise<MedicalCase> {
  return loadSimpleRecord<MedicalCase>(KEYS.CASE, defaultMedicalCase);
}

const IDB_WRITE_CANCELLED = new Error('IDB_WRITE_CANCELLED');

async function guardedIdbUpdate(
  key: string,
  canCommit: () => boolean,
  updater: (current: unknown) => unknown,
  store?: ReturnType<typeof createStore>,
): Promise<boolean> {
  const guardedUpdater = (current: unknown) => {
    if (!canCommit()) throw IDB_WRITE_CANCELLED;
    return updater(current);
  };
  try {
    // Minimal storage mocks may only provide set().
    if (typeof update === 'function') await update(key, guardedUpdater, store);
    else await set(key, guardedUpdater(undefined), store);
    return true;
  } catch (error) {
    if (error === IDB_WRITE_CANCELLED) return false;
    throw error;
  }
}

async function saveGuardedRecord(
  key: string,
  value: unknown,
  expectedGeneration: number | undefined,
  token?: RestoreSessionToken,
  store?: ReturnType<typeof createStore>,
): Promise<boolean> {
  if (token !== undefined) {
    const entryGeneration = expectedGeneration ?? getWipeGeneration();
    assertRestoreWriteCurrent(token, entryGeneration);
    return guardedIdbUpdate(key, () => {
      assertRestoreWriteCurrent(token, entryGeneration);
      return true;
    }, () => value, store);
  }

  if (typeof window === 'undefined') return false;
  // Checking the restore lock can advance the generation after an unseen peer restore.
  const entryGeneration = expectedGeneration ?? getWipeGeneration();
  let restoreMarker = localStorage.getItem(RESTORE_COMPLETED_KEY);
  const hydratedRestoreMarker = key === KEYS.DOCUMENTS ? loadedDocumentsRestoreMarker : undefined;
  const wipeActivityAtEntry = wipeActivityGeneration;
  const canWrite = () => !isWipingInProgress() && !isWipeFailedFrozen() && canWriteDuringRestore(undefined);
  if (!canWrite() || entryGeneration !== getWipeGeneration()) return false;

  let generation = entryGeneration;
  const canCommit = () => canWrite() && wipeActivityAtEntry === wipeActivityGeneration
    && generation === getWipeGeneration() && restoreMarker === localStorage.getItem(RESTORE_COMPLETED_KEY);
  await ensureReadyForStorage();
  const recovery = readinessRecovery;
  if (expectedGeneration === undefined && recovery?.entryGeneration === generation && recovery.entryRestoreMarker === restoreMarker) {
    generation = recovery.generation;
    restoreMarker = recovery.restoreMarker;
  }
  // Reconciliation can advance the generation without refreshing the caller's documents.
  if (hydratedRestoreMarker !== undefined && hydratedRestoreMarker !== restoreMarker
    && !(expectedGeneration === undefined && recovery?.entryRestoreMarker === hydratedRestoreMarker
      && recovery.generation === generation && recovery.restoreMarker === restoreMarker)) return false;
  if (!canCommit()) return false;
  return guardedIdbUpdate(key, canCommit, () => value, store);
}

function assertRestoreWriteCurrent(token: RestoreSessionToken, generation: number): void {
  if (typeof window === 'undefined' || !canWriteDuringRestore(token) || isWipingInProgress()
    || isWipeFailedFrozen() || generation !== getWipeGeneration()) {
    throw new Error('RESTORE_SESSION_LOST');
  }
}

export async function saveDocuments(docs: StoredDocument[], expectedGeneration?: number, token?: RestoreSessionToken): Promise<void> {
  await saveGuardedRecord(KEYS.DOCUMENTS, docs, expectedGeneration, token);
}

export async function loadDocuments(): Promise<StoredDocument[]> {
  await ensureReadyForStorage();
  if (typeof window === 'undefined') return [];
  const restoreMarker = localStorage.getItem(RESTORE_COMPLETED_KEY);
  const docs = await get<StoredDocument[]>(KEYS.DOCUMENTS);
  loadedDocumentsRestoreMarker = restoreMarker;
  return docs || [];
}

export async function saveApplications(apps: ApplicationRecord[], token?: RestoreSessionToken): Promise<void> {
  return saveSimpleRecord(KEYS.APPLICATIONS, apps, token);
}

export async function loadApplications(): Promise<ApplicationRecord[]> {
  return loadSimpleRecord<ApplicationRecord[]>(KEYS.APPLICATIONS, []);
}

export async function saveTreatmentTracker(data: TreatmentSessionTracker, token?: RestoreSessionToken): Promise<void> {
  return saveTrackedRecord(KEYS.TREATMENT_TRACKER, data, token);
}

export async function loadTreatmentTracker(): Promise<TreatmentSessionTracker | null> {
  return loadNullableRecord<TreatmentSessionTracker>(KEYS.TREATMENT_TRACKER);
}

export async function clearTreatmentTracker(token?: RestoreSessionToken): Promise<void> {
  return clearTrackedRecord(KEYS.TREATMENT_TRACKER, token);
}

export async function saveOFWCaseTracker(data: OFWCaseRecord, token?: RestoreSessionToken): Promise<void> {
  return saveTrackedRecord(KEYS.OFW_CASE_TRACKER, data, token);
}

export async function loadOFWCaseTracker(): Promise<OFWCaseRecord | null> {
  return loadNullableRecord<OFWCaseRecord>(KEYS.OFW_CASE_TRACKER);
}

export async function clearOFWCaseTracker(token?: RestoreSessionToken): Promise<void> {
  return clearTrackedRecord(KEYS.OFW_CASE_TRACKER, token);
}

export async function saveGWATracker(data: GWATrackerRecord, token?: RestoreSessionToken): Promise<void> {
  if (!isGWATrackerRecord(data)) throw new TypeError('Invalid GWA tracker record.');
  return saveTrackedRecord(KEYS.GWA_TRACKER, data, token);
}

export async function loadGWATracker(): Promise<GWATrackerRecord | null> {
  await ensureReadyForStorage();
  if (typeof window === 'undefined') return null;
  const data = await get<unknown>(KEYS.GWA_TRACKER);
  return isGWATrackerRecord(data) ? data : null;
}

export async function clearGWATracker(token?: RestoreSessionToken): Promise<void> {
  return clearTrackedRecord(KEYS.GWA_TRACKER, token);
}

function runLeaseCheckedIdbAction(
  dbName: string,
  storeName: string,
  wipeId: string,
  action: { type: 'clear' } | { type: 'delete'; key: IDBValidKey },
  fallback: () => Promise<void>,
): Promise<void> {
  if (typeof indexedDB === 'undefined' || typeof indexedDB.open !== 'function') {
    if (!isOwnLeaseActive(wipeId)) return Promise.reject(new Error('WIPE_LEASE_EXPIRED'));
    return fallback();
  }
  return new Promise((resolve, reject) => {
    const openReq = indexedDB.open(dbName);
    openReq.onupgradeneeded = () => {
      const db = openReq.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName);
      }
    };
    openReq.onerror = () => reject(openReq.error ?? new Error('IDB_OPEN_FAILED'));
    openReq.onsuccess = () => {
      const db = openReq.result;
      // Validate lease immediately before destructive transaction/request submission.
      if (!isOwnLeaseActive(wipeId)) {
        try { db.close(); } catch { /* ignore */ }
        reject(new Error('WIPE_LEASE_EXPIRED'));
        return;
      }
      if (!db.objectStoreNames.contains(storeName)) {
        try { db.close(); } catch { /* ignore */ }
        resolve();
        return;
      }
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        if (action.type === 'clear') store.clear();
        else store.delete(action.key);
        tx.oncomplete = () => {
          try { db.close(); } catch { /* ignore */ }
          resolve();
        };
        tx.onerror = () => {
          const err = tx.error ?? new Error(action.type === 'clear' ? 'IDB_CLEAR_FAILED' : 'IDB_DELETE_FAILED');
          try { db.close(); } catch { /* ignore */ }
          reject(err);
        };
        tx.onabort = () => {
          const err = tx.error ?? new Error(action.type === 'clear' ? 'IDB_CLEAR_ABORTED' : 'IDB_DELETE_ABORTED');
          try { db.close(); } catch { /* ignore */ }
          reject(err);
        };
      } catch (err) {
        try { db.close(); } catch { /* ignore */ }
        reject(err);
      }
    };
  });
}

function clearApplicantLocalStorageKeys(): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  if (typeof localStorage.removeItem === 'function') {
    const keys = listLocalStorageKeys();
    for (const key of keys) {
      if (key.startsWith(WIPE_ACTIVE_PREFIX)) continue;
      localStorage.removeItem(key);
    }
  } else {
    localStorage.clear();
  }
  localStorage.setItem('tulong_lang', 'taglish');
}

function emitTransientStorageOutcome(wipeId: string, status: 'complete' | 'failed'): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(WIPE_OUTCOME_KEY, JSON.stringify({ wipeId, status, at: Date.now() }));
    if (typeof localStorage.removeItem === 'function') {
      localStorage.removeItem(WIPE_OUTCOME_KEY);
    }
  } catch {
    /* Ignore storage errors when signaling peers. */
  }
}

export async function clearAllUserData(): Promise<void> {
  const wipeId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `wipe-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const markerKey = `${WIPE_ACTIVE_PREFIX}${wipeId}`;
  const startedAt = Date.now();

  recordWipeActivity();
  activeWipeIds.add(wipeId);
  notifyWipeStateChanged();
  purgePrintArtifacts();
  if (restoreLockActive) {
    activeRestoreToken = null;
    restoreLockActive = false;
  }

  let leaseWriteFailed = false;
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(markerKey, JSON.stringify({ startedAt, heartbeatAt: startedAt }));
    } catch {
      leaseWriteFailed = true;
    }
  }
  privacyChannel?.postMessage({ type: 'wipe-start', wipeId });

  const heartbeatTimer = typeof setInterval !== 'undefined'
    ? setInterval(() => {
      if (!isOwnLeaseActive(wipeId)) {
        if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
        return;
      }
      try {
        localStorage.setItem(markerKey, JSON.stringify({ startedAt, heartbeatAt: Date.now() }));
      } catch {
        /* Ignore transient heartbeat write error. */
      }
    }, WIPE_HEARTBEAT_INTERVAL_MS)
    : null;

  const errors: unknown[] = [];
  if (leaseWriteFailed) errors.push(new Error('Failed to write wipe lease marker.'));

  const settle = (succeeded: boolean) => {
    if (!succeeded) {
      wipeFailedFrozen = true;
      notifyWipeStateChanged();
    }
    if (heartbeatTimer !== null) clearInterval(heartbeatTimer);
    activeWipeIds.delete(wipeId);
    if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
      try {
        if (typeof localStorage.removeItem === 'function') {
          localStorage.removeItem(markerKey);
        }
      } catch {
        /* Ignore marker removal failure. */
      }
    }
    const status = succeeded ? 'complete' : 'failed';
    privacyChannel?.postMessage({ type: succeeded ? 'wipe-complete' : 'wipe-failed', wipeId });
    emitTransientStorageOutcome(wipeId, status);
    if (succeeded && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('tulongph-data-cleared'));
    }
    if (activeWipeIds.size === 0 && !hasActiveWipeMarker()) {
      wiping = false;
    }
  };

  const assertOwnLease = () => {
    if (!isOwnLeaseActive(wipeId)) {
      errors.push(new Error('WIPE_LEASE_EXPIRED'));
      settle(false);
      throw new Error('Hindi nabura ang lahat ng storage. Burahin ang site data sa browser bago umalis.');
    }
  };

  try {
    let journalSessionId = restoreSessionId;
    if (typeof window !== 'undefined') {
      try { journalSessionId = localStorage.getItem(RESTORE_JOURNAL_SESSION_KEY) ?? journalSessionId; }
      catch (error) { errors.push(error); }
    }

    // 1. Purge all keys from IndexedDB (lease validated at actual request submission)
    const clearResults = await Promise.allSettled([
      runLeaseCheckedIdbAction('keyval-store', 'keyval', wipeId, { type: 'clear' }, () => clear()),
      runLeaseCheckedIdbAction('tulongph-worker-session', 'workerSession', wipeId, { type: 'clear' }, () => clear(workerSessionStore)),
    ]);
    assertOwnLease();
    if (clearResults.some(result => result.status === 'rejected')) {
      const defaultKeys: string[] = [
        RESTORE_JOURNAL_KEY,
        ...(journalSessionId ? [`${RESTORE_JOURNAL_KEY}_${journalSessionId}`] : []),
        KEYS.PATIENT,
        KEYS.REPRESENTATIVE,
        KEYS.CASE,
        KEYS.DOCUMENTS,
        KEYS.APPLICATIONS,
        KEYS.EDUCATION,
        KEYS.WORKER,
        KEYS.LANGUAGE,
        KEYS.SHARED_CONTEXT,
        KEYS.TREATMENT_TRACKER,
        KEYS.OFW_CASE_TRACKER,
        KEYS.GWA_TRACKER,
      ];
      const results = await Promise.allSettled([
        ...defaultKeys.map(k => runLeaseCheckedIdbAction('keyval-store', 'keyval', wipeId, { type: 'delete', key: k }, () => del(k))),
        runLeaseCheckedIdbAction('tulongph-worker-session', 'workerSession', wipeId, { type: 'delete', key: KEYS.WORKER }, () => del(KEYS.WORKER, workerSessionStore)),
      ]);
      results.forEach(result => { if (result.status === 'rejected') errors.push(result.reason); });
    }

    assertOwnLease();

    // 2. Wipe applicant localStorage keys (preserving peer active wipe markers) and sessionStorage
    if (typeof window !== 'undefined') {
      try { clearApplicantLocalStorageKeys(); } catch (e) { errors.push(e); }
      try { sessionStorage.clear(); } catch (e) { errors.push(e); }

      // 3. Ask the app service worker to clear its caches, then settle all client CacheStorage deletions.
      let swAcknowledged = false;
      try { swAcknowledged = await requestServiceWorkerCacheClear(); } catch (e) { errors.push(e); }

      assertOwnLease();

      let clientVerifiedEmptyCaches = false;
      if ('caches' in window && window.caches && typeof window.caches.keys === 'function') {
        try {
          const cacheKeys = await window.caches.keys();
          assertOwnLease();
          const deleteResults = await Promise.allSettled(cacheKeys.map((k) => window.caches.delete(k)));
          const hadRejection = deleteResults.some(
            result => result.status === 'rejected' || result.value === false,
          );
          if (hadRejection) {
            errors.push(new Error('One or more CacheStorage entries failed to delete.'));
          } else {
            const remaining = await window.caches.keys();
            if (remaining.length > 0) {
              errors.push(new Error('CacheStorage still contains entries after deletion.'));
            } else {
              clientVerifiedEmptyCaches = true;
            }
          }
        } catch (e) {
          errors.push(e);
        }
      }

      if (!swAcknowledged && !clientVerifiedEmptyCaches) {
        errors.push(new Error('Could not verify CacheStorage cleanup.'));
      }

      if (errors.length > 0) {
        settle(false);
        throw new Error('Hindi nabura ang lahat ng storage. Burahin ang site data sa browser bago umalis.');
      }
      settle(true);
      return;
    }

    if (errors.length > 0) {
      settle(false);
      throw new Error('Hindi nabura ang lahat ng storage. Burahin ang site data sa browser bago umalis.');
    }
    settle(true);
  } catch (err) {
    if (activeWipeIds.has(wipeId)) {
      settle(false);
    }
    throw err;
  }
}

export const clearAllLocalData = clearAllUserData;

export async function saveEducationSession(data: StudentEducationProfile, token?: RestoreSessionToken): Promise<void> {
  if (token === undefined) await ensureReadyForStorage();
  if (typeof window === 'undefined' || isWipingInProgress()) return;
  if (!canWriteDuringRestore(token)) return;
  localStorage.setItem(KEYS.EDUCATION, JSON.stringify(data));
}

export async function loadEducationSession(): Promise<StudentEducationProfile | null> {
  await ensureReadyForStorage();
  if (typeof window === 'undefined') return null;
  const value = localStorage.getItem(KEYS.EDUCATION);
  if (!value) return null;
  try { return JSON.parse(value) as StudentEducationProfile; } catch { return null; }
}

export async function clearEducationSession(): Promise<void> {
  if (typeof window !== 'undefined') localStorage.removeItem(KEYS.EDUCATION);
}

export interface SharedFamilyContextPatchOptions {
  fillOnly?: boolean;
  expectedParent?: {
    province?: string;
    cityMunicipality?: string;
  };
}

const SHARED_NON_ADDRESS_KEYS = ['is4Ps', 'isPWD', 'isOFW', 'isSoloParent', 'isSeniorCitizen', 'monthlyIncome'] as const;
const SHARED_ADDRESS_META_KEYS = ['province', 'cityMunicipality', 'barangay', 'region', 'locationTier', 'regionalDailyWage'] as const;
const SHARED_DESCENDANT_META_KEYS = ['cityMunicipality', 'barangay', 'region', 'locationTier', 'regionalDailyWage'] as const;

export function mergeSharedFamilyContextPatch(
  previous: SharedFamilyContext | null,
  patch: Partial<SharedFamilyContext>,
  options?: SharedFamilyContextPatchOptions
): SharedFamilyContext | null {
  if (options?.fillOnly) {
    const base: Record<string, unknown> = previous ? { ...previous } : {};
    for (const key of SHARED_NON_ADDRESS_KEYS) {
      if (previous?.[key] === undefined && patch[key] !== undefined) {
        base[key] = patch[key];
      }
    }

    const fillIfUndefined = (keys: readonly (typeof SHARED_ADDRESS_META_KEYS)[number][]) => {
      for (const key of keys) {
        if (previous?.[key] === undefined && patch[key] !== undefined) {
          base[key] = patch[key];
        }
      }
    };

    const prevProv = previous?.province;
    const prevCity = previous?.cityMunicipality;
    const patchProv = typeof patch.province === 'string' ? patch.province.trim() : '';
    const patchCity = typeof patch.cityMunicipality === 'string' ? patch.cityMunicipality.trim() : '';

    if (prevProv === '') {
      // Explicitly cleared province blocks all address and metadata fills.
    } else if (prevProv === undefined) {
      const cityCleared = prevCity === '';
      const cityConflicts = typeof prevCity === 'string'
        && prevCity.trim() !== ''
        && !sameCity(patchProv, prevCity, patchCity);
      if (!cityCleared && !cityConflicts) {
        if (patch.province !== undefined) base.province = patch.province;
        if (patchProv !== '') {
          fillIfUndefined(SHARED_DESCENDANT_META_KEYS);
        }
      }
    } else if (prevProv.trim() !== '') {
      if (patchProv !== '' && sameProvince(prevProv, patchProv)) {
        if (prevCity === undefined) {
          if (patchCity !== '') {
            base.cityMunicipality = patch.cityMunicipality;
            fillIfUndefined(['barangay', 'region', 'locationTier', 'regionalDailyWage']);
          }
        } else if (prevCity === '') {
          // Explicitly cleared city leaves descendants and metadata untouched.
        } else if (patchCity !== '' && sameCity(prevProv, prevCity, patchCity)) {
          fillIfUndefined(['barangay', 'region', 'locationTier', 'regionalDailyWage']);
        }
      }
    }

    if (patch.sourcePillar !== undefined) base.sourcePillar = patch.sourcePillar;
    base.updatedAt = new Date().toISOString();
    return normalizeSharedFamilyContext(base);
  }

  const effectivePatch: Partial<SharedFamilyContext> = {};
  for (const key of [...SHARED_NON_ADDRESS_KEYS, ...SHARED_ADDRESS_META_KEYS, 'sourcePillar'] as const) {
    if (patch[key] !== undefined) {
      (effectivePatch as Record<string, unknown>)[key] = patch[key];
    }
  }

  const hasDescendantOrMeta = SHARED_DESCENDANT_META_KEYS.some(key => effectivePatch[key] !== undefined);
  if (effectivePatch.province === undefined && hasDescendantOrMeta && options?.expectedParent !== undefined) {
    const expProv = options.expectedParent.province?.trim() ?? '';
    const expCity = options.expectedParent.cityMunicipality?.trim() ?? '';
    const prevProv = previous?.province;
    const prevCity = previous?.cityMunicipality;

    const provinceMismatch = prevProv === ''
      || (typeof prevProv === 'string' && prevProv.trim() !== '' && !sameProvince(prevProv, expProv));

    const needsCityCheck = effectivePatch.cityMunicipality === undefined;
    const cityMismatch = needsCityCheck && (
      prevCity === ''
      || (typeof prevCity === 'string' && prevCity.trim() !== '' && !sameCity((prevProv?.trim() || expProv), prevCity, expCity))
    );

    if (provinceMismatch || cityMismatch) {
      for (const key of SHARED_DESCENDANT_META_KEYS) {
        delete effectivePatch[key];
      }
      const hasRemainingContent = Object.keys(effectivePatch).some(key => key !== 'sourcePillar' && key !== 'updatedAt');
      if (!hasRemainingContent) return null;
    } else {
      if (prevProv === undefined && expProv) {
        effectivePatch.province = expProv;
      }
      if (prevCity === undefined && expCity && effectivePatch.cityMunicipality === undefined) {
        effectivePatch.cityMunicipality = expCity;
      }
    }
  }

  const merged: Record<string, unknown> = previous ? { ...previous } : {};
  for (const [key, value] of Object.entries(effectivePatch)) {
    merged[key] = value;
  }

  const touchedAddress = SHARED_ADDRESS_META_KEYS.some(key => effectivePatch[key] !== undefined);
  if (touchedAddress) {
    const prevProv = previous?.province?.trim() ?? '';
    const prevCity = previous?.cityMunicipality?.trim() ?? '';
    const nextProv = typeof merged.province === 'string' ? merged.province.trim() : '';
    const provChanged = effectivePatch.province !== undefined && !sameProvince(prevProv, nextProv);

    if (effectivePatch.province !== undefined && nextProv === '') {
      merged.province = '';
      merged.cityMunicipality = '';
      merged.barangay = '';
      merged.region = '';
      delete merged.locationTier;
      delete merged.regionalDailyWage;
    } else {
      if (provChanged) {
        merged.cityMunicipality = effectivePatch.cityMunicipality ?? '';
        merged.barangay = effectivePatch.barangay ?? '';
      } else if (
        effectivePatch.cityMunicipality !== undefined
        && !sameCity(nextProv || prevProv, prevCity, (effectivePatch.cityMunicipality ?? '').trim())
      ) {
        merged.barangay = effectivePatch.barangay ?? '';
      }

      const nextCity = typeof merged.cityMunicipality === 'string' ? merged.cityMunicipality.trim() : '';
      const cityChanged = effectivePatch.cityMunicipality !== undefined
        && !sameCity(nextProv || prevProv, prevCity, nextCity);

      if (nextProv !== '' && nextCity === '') {
        merged.barangay = '';
        merged.region = typeof effectivePatch.region === 'string' && effectivePatch.region.trim()
          ? effectivePatch.region
          : (typeof getProvince === 'function' ? (getProvince(nextProv)?.region ?? '') : '');
        delete merged.locationTier;
        delete merged.regionalDailyWage;
      } else if ((provChanged || cityChanged) && nextProv !== '' && nextCity !== '') {
        const metadata = typeof resolveLocationMetadata === 'function' ? resolveLocationMetadata(nextProv, nextCity) : null;
        const provRecord = typeof getProvince === 'function' ? getProvince(nextProv) : null;
        if (effectivePatch.region === undefined && (provChanged || !merged.region)) {
          merged.region = provRecord?.region ?? (typeof merged.region === 'string' ? merged.region : '');
        }
        if (effectivePatch.locationTier === undefined && metadata) {
          merged.locationTier = metadata.locationTier;
        }
        if (effectivePatch.regionalDailyWage === undefined && metadata) {
          merged.regionalDailyWage = metadata.regionalDailyWage;
        }
      }
    }
  }

  merged.updatedAt = new Date().toISOString();
  return normalizeSharedFamilyContext(merged);
}

let sharedContextWriteQueue: Promise<void> = Promise.resolve();

function readStoredSharedFamilyContext(): SharedFamilyContext | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
  let value: string | null;
  try { value = localStorage.getItem(KEYS.SHARED_CONTEXT); } catch { return null; }
  if (!value) return null;
  try { return normalizeSharedFamilyContext(JSON.parse(value)); } catch { return null; }
}

export async function saveSharedFamilyContext(
  context: Partial<SharedFamilyContext>,
  token?: RestoreSessionToken,
  options?: SharedFamilyContextPatchOptions
): Promise<boolean> {
  // Token-bearing backup restore/rollback preserves exact live snapshot-merge behavior.
  if (token !== undefined) {
    if (typeof window === 'undefined' || isWipingInProgress()) return false;
    if (!canWriteDuringRestore(token)) return false;
    const generation = wipeGeneration;
    await loadLocationData().catch(() => null);
    const previous = readStoredSharedFamilyContext();
    if (isWipingInProgress() || generation !== wipeGeneration || !canWriteDuringRestore(token)) return false;
    const merged = normalizeSharedFamilyContext({ ...previous, ...context, updatedAt: new Date().toISOString() });
    if (!merged) return false;

    const province = merged.province?.trim() ?? '';
    const city = merged.cityMunicipality?.trim() ?? '';
    const locationChanged = previous !== null && (
      (context.province?.trim() && !sameProvince(previous.province ?? '', province)) ||
      (context.cityMunicipality?.trim() && !sameCity(province || previous.province || '', previous.cityMunicipality ?? '', city))
    );
    if (locationChanged && province && city) {
      const metadata = resolveLocationMetadata(province, city);
      merged.locationTier = metadata.locationTier;
      merged.regionalDailyWage = metadata.regionalDailyWage;
    }

    localStorage.setItem(KEYS.SHARED_CONTEXT, JSON.stringify(merged));
    return true;
  }

  const submittedGeneration = getWipeGeneration();
  const hadPriorContextAtSubmit = readStoredSharedFamilyContext() !== null;

  const runQueuedWrite = async (): Promise<boolean> => {
    await ensureReadyForStorage();
    if (typeof window === 'undefined') return false;
    await loadLocationData().catch(() => null);
    // Reconcile persistent restore state BEFORE checking generation/wipe/freeze.
    if (!canWriteDuringRestore(undefined)) return false;
    if (submittedGeneration !== getWipeGeneration() || isWipingInProgress() || isWipeFailedFrozen()) return false;

    const previous = readStoredSharedFamilyContext();
    if (hadPriorContextAtSubmit && previous === null) return false;

    const merged = mergeSharedFamilyContextPatch(previous, context, options);
    if (!merged) return false;

    if (!canWriteDuringRestore(undefined)) return false;
    if (submittedGeneration !== getWipeGeneration() || isWipingInProgress() || isWipeFailedFrozen()) return false;
    if (hadPriorContextAtSubmit && readStoredSharedFamilyContext() === null) return false;

    localStorage.setItem(KEYS.SHARED_CONTEXT, JSON.stringify(merged));
    return true;
  };

  const resultPromise = sharedContextWriteQueue.then(runQueuedWrite, runQueuedWrite);
  sharedContextWriteQueue = resultPromise.then(() => undefined, () => undefined);
  return resultPromise;
}

export async function loadSharedFamilyContext(): Promise<SharedFamilyContext | null> {
  await sharedContextWriteQueue.catch(() => undefined);
  await ensureReadyForStorage();
  return readStoredSharedFamilyContext();
}

export async function clearSharedFamilyContext(): Promise<void> {
  const results: Promise<unknown>[] = [];
  if (typeof indexedDB !== 'undefined') results.push(del(KEYS.SHARED_CONTEXT));
  if (typeof window !== 'undefined') {
    try { localStorage.removeItem(KEYS.SHARED_CONTEXT); } catch (error) { results.push(Promise.reject(error)); }
  }
  const settled = await Promise.allSettled(results);
  const failure = settled.find(result => result.status === 'rejected');
  if (failure?.status === 'rejected') throw failure.reason;
}

export async function saveWorkerSession(data: WorkerSessionData, token?: RestoreSessionToken): Promise<void> {
  const generation = getWipeGeneration();
  const committed = await saveGuardedRecord(KEYS.WORKER, normalizeWorkerSession(data), generation, token, workerSessionStore);
  if (committed && token !== undefined) {
    assertRestoreWriteCurrent(token, generation);
    localStorage.removeItem(KEYS.WORKER);
  }
}

export async function clearWorkerSession(): Promise<void> {
  const errors: unknown[] = [];
  if (typeof indexedDB !== 'undefined') {
    try { await del(KEYS.WORKER, workerSessionStore); } catch (error) { errors.push(error); }
  }
  if (typeof window !== 'undefined') {
    try { localStorage.removeItem(KEYS.WORKER); } catch (error) { errors.push(error); }
  }
  if (errors.length) throw errors[0];
}

export async function loadWorkerSession(): Promise<WorkerSessionData | null> {
  await ensureReadyForStorage();
  if (typeof window === 'undefined') return null;
  const generation = getWipeGeneration();
  const entryRestoreCompletedAt = localStorage.getItem(RESTORE_COMPLETED_KEY);
  const migrationStillCurrent = () => localStorage.getItem(RESTORE_COMPLETED_KEY) === entryRestoreCompletedAt
    && !isWipingInProgress() && !isWipeFailedFrozen() && generation === getWipeGeneration();
  let saved: WorkerSessionData | undefined;
  try { saved = await get<WorkerSessionData>(KEYS.WORKER, workerSessionStore); } catch {
    // Continue to the legacy localStorage draft when IndexedDB is unavailable.
  }
  const canMigrate = canWriteDuringRestore(undefined);
  if (!migrationStillCurrent()) return null;
  const normalized = normalizeWorkerSession(saved);
  if (normalized) return normalized;

  // Keep existing worker drafts when moving from the previous localStorage-backed session.
  const legacy = localStorage.getItem(KEYS.WORKER);
  if (!legacy) return null;
  let data: WorkerSessionData | null;
  try { data = normalizeWorkerSession(JSON.parse(legacy)); } catch { return null; }
  if (!data || !canMigrate) return data;
  let existing: WorkerSessionData | null = null;
  let committed = false;
  let legacyInvalidated = false;
  try {
    committed = await guardedIdbUpdate(KEYS.WORKER, () => canWriteDuringRestore(undefined) && migrationStillCurrent(), current => {
      existing = normalizeWorkerSession(current);
      if (existing) return current;
      if (localStorage.getItem(KEYS.WORKER) !== legacy) {
        legacyInvalidated = true;
        throw IDB_WRITE_CANCELLED;
      }
      return data;
    }, workerSessionStore);
  } catch {
    // Keep the legacy record until IndexedDB becomes available, and allow the caller to restore it.
  }
  const canWrite = canWriteDuringRestore(undefined);
  if (!migrationStillCurrent()) return null;
  if (legacyInvalidated || localStorage.getItem(KEYS.WORKER) !== legacy) {
    let verified: unknown;
    try { verified = await get(KEYS.WORKER, workerSessionStore); } catch { /* No draft can be verified. */ }
    canWriteDuringRestore(undefined);
    return migrationStillCurrent() ? normalizeWorkerSession(verified) : null;
  }
  if (committed && canWrite) {
    try { localStorage.removeItem(KEYS.WORKER); } catch { /* The committed draft is still available. */ }
  }
  return existing ?? data;
}

async function requestServiceWorkerCacheClear(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false;
  let registration: ServiceWorkerRegistration | undefined;
  try { registration = await navigator.serviceWorker.getRegistration('/'); } catch { return false; }
  const candidates = [
    navigator.serviceWorker.controller,
    registration?.active,
    registration?.waiting,
    registration?.installing,
  ].filter((worker): worker is ServiceWorker => worker !== null && worker !== undefined);
  const workers = [...new Set(candidates.filter(worker => new URL(worker.scriptURL).pathname === '/sw.js'))];
  if (workers.length === 0) return false;
  if (typeof MessageChannel === 'undefined') {
    workers.forEach(worker => {
      try { worker.postMessage('CLEAR_CACHE'); } catch { /* ignore */ }
    });
    return false;
  }

  const acknowledgements = await Promise.all(workers.map(worker => new Promise<boolean>(resolve => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      channel.port1.close();
      resolve(false);
    }, 2000);
    channel.port1.onmessage = event => {
      if (event.data === 'CACHE_CLEARED') {
        clearTimeout(timer);
        channel.port1.close();
        resolve(true);
      }
    };
    try { worker.postMessage('CLEAR_CACHE', [channel.port2]); }
    catch {
      clearTimeout(timer);
      channel.port1.close();
      resolve(false);
    }
  })));
  return acknowledgements.length > 0 && acknowledgements.every(Boolean);
}
