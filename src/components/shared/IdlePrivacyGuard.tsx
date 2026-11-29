'use client';

import { useEffect, useRef, useState } from 'react';
import { Clock, ShieldAlert, Trash2 } from 'lucide-react';
import { clearAllUserData } from '@/lib/storage';
import { CivicDialog } from './CivicDialog';
import { civicPrimary, civicSecondary } from './civicStyles';

export const IDLE_LIMIT_MS = 15 * 60 * 1000;
export const IDLE_WARNING_AT_MS = 13 * 60 * 1000;
export const IDLE_ACTIVITY_THROTTLE_MS = 10 * 1000;
export const IDLE_ACTIVITY_KEY = 'tulongph-last-activity';
export const IDLE_CHANNEL_NAME = 'tulongph-activity';

export interface IdleControllerDeps {
  now?: () => number;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  channel?: { postMessage: (msg: unknown) => void; close?: () => void } | null;
  setTimeoutFn?: typeof setTimeout;
  clearTimeoutFn?: typeof clearTimeout;
  onWarnChange?: (warned: boolean, remainingSeconds: number) => void;
  onWipe: () => void | Promise<void>;
}

function readStoredActivity(storage: Pick<Storage, 'getItem'> | null | undefined): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(IDLE_ACTIVITY_KEY);
    if (raw === null || raw === '') return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function createIdlePrivacyController(deps: IdleControllerDeps) {
  const now = deps.now ?? (() => Date.now());
  const storage = deps.storage ?? null;
  const channel = deps.channel ?? null;
  const setTimer = deps.setTimeoutFn ?? setTimeout;
  const clearTimer = deps.clearTimeoutFn ?? clearTimeout;

  let lastActivity = now();
  let lastPublishedAt = 0;
  let hasPendingPublish = false;
  let warned = false;
  let wiped = false;
  let disposed = false;
  let mainTimer: ReturnType<typeof setTimeout> | null = null;
  let countdownTimer: ReturnType<typeof setTimeout> | null = null;

  const stopTimers = () => {
    if (mainTimer !== null) {
      clearTimer(mainTimer);
      mainTimer = null;
    }
    if (countdownTimer !== null) {
      clearTimer(countdownTimer);
      countdownTimer = null;
    }
  };

  const emitWarn = (nextWarned: boolean) => {
    const remainingMs = Math.max(0, IDLE_LIMIT_MS - (now() - lastActivity));
    const remainingSeconds = Math.ceil(remainingMs / 1000);
    if (warned !== nextWarned || nextWarned) {
      warned = nextWarned;
      deps.onWarnChange?.(warned, remainingSeconds);
    }
  };

  const publishActivity = (timestamp: number, force = false) => {
    if (!force && lastPublishedAt > 0 && timestamp - lastPublishedAt < IDLE_ACTIVITY_THROTTLE_MS) {
      hasPendingPublish = true;
      return;
    }
    lastPublishedAt = timestamp;
    hasPendingPublish = false;
    try {
      storage?.setItem(IDLE_ACTIVITY_KEY, String(timestamp));
    } catch {
      /* Storage may be unavailable; BroadcastChannel still shares activity. */
    }
    try {
      channel?.postMessage(timestamp);
    } catch {
      /* Ignore channel errors. */
    }
  };

  const flushPendingActivity = () => {
    if (hasPendingPublish) {
      publishActivity(lastActivity, true);
    }
  };

  const syncFromStorage = () => {
    const stored = readStoredActivity(storage);
    const current = now();
    if (stored !== null && stored <= current && stored > lastActivity) {
      lastActivity = stored;
    }
  };

  const triggerWipe = () => {
    if (wiped || disposed) return;
    wiped = true;
    stopTimers();
    warned = false;
    deps.onWarnChange?.(false, 0);
    void deps.onWipe();
  };

  const scheduleCountdown = () => {
    if (countdownTimer !== null) {
      clearTimer(countdownTimer);
      countdownTimer = null;
    }
    if (!warned || wiped || disposed) return;
    const elapsed = now() - lastActivity;
    if (elapsed >= IDLE_LIMIT_MS) {
      triggerWipe();
      return;
    }
    emitWarn(true);
    countdownTimer = setTimer(scheduleCountdown, 1000);
  };

  const schedule = () => {
    if (wiped || disposed) return;
    stopTimers();
    syncFromStorage();
    let elapsed = now() - lastActivity;
    if (elapsed >= IDLE_LIMIT_MS) {
      triggerWipe();
      return;
    }
    if (elapsed >= IDLE_WARNING_AT_MS) {
      flushPendingActivity();
      syncFromStorage();
      elapsed = now() - lastActivity;
      if (elapsed >= IDLE_LIMIT_MS) {
        triggerWipe();
        return;
      }
      if (elapsed >= IDLE_WARNING_AT_MS) {
        emitWarn(true);
        mainTimer = setTimer(schedule, Math.max(1, IDLE_LIMIT_MS - elapsed));
        countdownTimer = setTimer(scheduleCountdown, 1000);
        return;
      }
    }
    if (warned) {
      warned = false;
      deps.onWarnChange?.(false, Math.ceil((IDLE_LIMIT_MS - elapsed) / 1000));
    }
    mainTimer = setTimer(schedule, Math.max(1, IDLE_WARNING_AT_MS - elapsed));
  };

  const receivePeerActivity = (value: unknown) => {
    if (wiped || disposed) return;
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return;
    const current = now();
    if (value > current) return;
    // Delayed peer activity cannot revive an already expired session.
    if (current - lastActivity >= IDLE_LIMIT_MS) {
      triggerWipe();
      return;
    }
    if (value > lastActivity) {
      lastActivity = value;
      schedule();
    }
  };

  const handleLocalActivity = () => {
    if (wiped || disposed) return;
    // While warned, ordinary input in this tab must NOT extend or dismiss the warning.
    if (warned) return;
    syncFromStorage();
    const current = now();
    // Check expiry BEFORE processing arriving input on a woken/suspended tab.
    if (current - lastActivity >= IDLE_LIMIT_MS) {
      triggerWipe();
      return;
    }
    lastActivity = current;
    publishActivity(current, false);
    schedule();
  };

  const handleVisibilityWake = () => {
    if (wiped || disposed) return;
    syncFromStorage();
    if (now() - lastActivity >= IDLE_LIMIT_MS) {
      triggerWipe();
      return;
    }
    schedule();
  };

  const extendSession = () => {
    if (wiped || disposed) return;
    const current = now();
    if (current - lastActivity >= IDLE_LIMIT_MS) {
      triggerWipe();
      return;
    }
    lastActivity = current;
    warned = false;
    publishActivity(current, true);
    deps.onWarnChange?.(false, Math.ceil(IDLE_LIMIT_MS / 1000));
    schedule();
  };

  const mount = () => {
    const current = now();
    const stored = readStoredActivity(storage);
    // Expiry takes precedence on mount: distinguish absent vs expired stored timestamp.
    if (stored !== null && current - stored >= IDLE_LIMIT_MS) {
      lastActivity = stored;
      triggerWipe();
      return;
    }
    lastActivity = current;
    publishActivity(current, true);
    schedule();
  };

  const dispose = () => {
    disposed = true;
    stopTimers();
    try {
      channel?.close?.();
    } catch {
      /* Ignore close failure. */
    }
  };

  return {
    mount,
    dispose,
    handleLocalActivity,
    handleVisibilityWake,
    receivePeerActivity,
    extendSession,
    triggerWipe,
    flushPendingActivity,
    isWarned: () => warned,
    isWiped: () => wiped,
    getLastActivity: () => lastActivity,
  };
}

export function IdlePrivacyGuard() {
  const [warningOpen, setWarningOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(120);
  const [wiping, setWiping] = useState(false);
  const keepWorkingRef = useRef<HTMLButtonElement>(null);
  const controllerRef = useRef<ReturnType<typeof createIdlePrivacyController> | null>(null);

  useEffect(() => {
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(IDLE_CHANNEL_NAME) : null;
    const controller = createIdlePrivacyController({
      storage: typeof window !== 'undefined' ? window.localStorage : null,
      channel,
      onWarnChange: (isWarned, seconds) => {
        setWarningOpen(isWarned);
        setRemainingSeconds(seconds);
      },
      onWipe: async () => {
        setWiping(true);
        try {
          await clearAllUserData();
        } catch {
          window.alert('Hindi nabura ang lahat ng datos. Burahin ang site data sa browser bago umalis.');
        } finally {
          setWiping(false);
        }
      },
    });
    controllerRef.current = controller;

    if (channel) {
      channel.onmessage = event => controller.receivePeerActivity(event.data);
    }

    const onLocalInput = () => controller.handleLocalActivity();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        controller.handleVisibilityWake();
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === IDLE_ACTIVITY_KEY && event.newValue) {
        controller.receivePeerActivity(Number(event.newValue));
      }
    };

    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'input', 'scroll'];
    events.forEach(event => window.addEventListener(event, onLocalInput, { passive: true }));
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    controller.mount();

    return () => {
      events.forEach(event => window.removeEventListener(event, onLocalInput));
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const formattedCountdown = `${minutes}:${String(seconds).padStart(2, '0')}`;
  const coarseAnnouncement = warningOpen && (remainingSeconds === 120 || remainingSeconds === 60 || remainingSeconds === 30 || remainingSeconds === 10)
    ? `Auto-wipe in ${formattedCountdown}. Select Keep Working to extend your session.`
    : '';

  return (
    <CivicDialog
      open={warningOpen}
      onClose={() => controllerRef.current?.extendSession()}
      titleId="idle-warning-dialog-title"
      descriptionId="idle-warning-dialog-desc"
      role="alertdialog"
      closeOnBackdropClick={false}
      disableClose={wiping}
      initialFocusRef={keepWorkingRef}
      className="fixed inset-0 m-auto w-[calc(100%_-_24px)] max-w-md max-h-[calc(100dvh_-_24px)] overflow-y-auto rounded-2xl border border-[#E2DFD6] bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/60"
    >
      <div className="space-y-4">
        <span className="sr-only" role="status" aria-live="polite">{coarseAnnouncement}</span>
        <div className="flex items-start gap-3.5">
          <span className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-200">
            <ShieldAlert className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h2 id="idle-warning-dialog-title" className="text-base sm:text-lg font-bold leading-snug text-slate-900">
              Nariyan pa po ba kayo? / Still working?
            </h2>
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Auto-wipe in {formattedCountdown}
            </p>
          </div>
        </div>
        <p id="idle-warning-dialog-desc" className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          Para sa iyong privacy sa pampublikong computer o ospital, buburahin ng TulongPH ang lahat ng nakasave na datos sa browser pagkatapos ng 15 minutong walang galaw. Pindutin ang &ldquo;Keep Working&rdquo; para magpatuloy.
        </p>
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={wiping}
            onClick={() => controllerRef.current?.triggerWipe()}
            className={`${civicSecondary} text-red-700 border-red-200 hover:bg-red-50 flex items-center justify-center gap-2`}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            Wipe Now
          </button>
          <button
            ref={keepWorkingRef}
            type="button"
            disabled={wiping}
            onClick={() => controllerRef.current?.extendSession()}
            className={civicPrimary}
          >
            Keep Working / Extend Session
          </button>
        </div>
      </div>
    </CivicDialog>
  );
}
