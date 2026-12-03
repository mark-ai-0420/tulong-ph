import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { Language } from '@/lib/i18n';
import { getWipeGeneration, isWipeFailedFrozen, isWipingInProgress } from '@/lib/storage';

function isWipeBlockingWorksheet() {
  return isWipingInProgress() || isWipeFailedFrozen();
}

export function canUseWorksheet(generation: number) {
  return generation === getWipeGeneration() && !isWipeBlockingWorksheet();
}

export const worksheetPrivacyNotice: Record<Language, string> = {
  taglish: 'Nakatago ang worksheet habang nakahinto ang paggamit ng saved data para sa privacy.',
  cebuano: 'Gitago ang worksheet samtang gipahunong ang paggamit sa na-save nga datos aron mapanalipdan ang pribasiya.',
  hil: 'Ginatago ang worksheet samtang ginapundo ang paggamit sang natago nga datos para sa imo pribasiya.',
  war: 'Gintatago an pahina han pagkwenta samtang ginpapaundang an paggamit han gintipig nga datos para ha imo pribasiya.',
  ilocano: 'Nailemmeng ti worksheet bayat a naisardeng ti panagusar iti naidulin a datos para iti kinapribado.',
  en: 'The worksheet is hidden while access to saved data is paused for privacy.',
};

export function useWorksheetPrivacy({
  blocked = false,
  onSuppress,
}: {
  blocked?: boolean;
  onSuppress: () => void;
}) {
  const [wipeSuppressed, setWipeSuppressed] = useState(isWipeBlockingWorksheet);
  const previewRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    function suppress() {
      // Hide before the browser captures a new print. Jobs already handed to the OS remain there.
      if (previewRef.current) previewRef.current.hidden = true;
      onSuppress();
    }

    function onWipe() {
      suppress();
      // This mounted view can still hold old props after a wipe. A fresh view reads fresh data.
      setWipeSuppressed(true);
    }

    function onBeforePrint() {
      if (isWipeBlockingWorksheet()) onWipe();
      else if (blocked) suppress();
    }

    window.addEventListener('tulongph-wipe-state-changed', onWipe);
    window.addEventListener('tulongph-data-cleared', onWipe);
    window.addEventListener('beforeprint', onBeforePrint);
    onBeforePrint();
    return () => {
      window.removeEventListener('tulongph-wipe-state-changed', onWipe);
      window.removeEventListener('tulongph-data-cleared', onWipe);
      window.removeEventListener('beforeprint', onBeforePrint);
    };
  }, [blocked, onSuppress]);

  return { suppressed: blocked || wipeSuppressed, previewRef };
}

export function useWorksheetCopy({
  writesBlocked = false,
  copiedMessage,
  manualMessage,
}: {
  writesBlocked?: boolean;
  copiedMessage: string;
  manualMessage: string;
}) {
  const [fallback, setFallback] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const requestRef = useRef(0);
  const focusGeneration = useRef<number | null>(null);
  const invalidateCopy = useCallback(() => { requestRef.current++; }, []);
  const clearCopy = useCallback(() => {
    invalidateCopy();
    focusGeneration.current = null;
    if (fallbackRef.current) fallbackRef.current.hidden = true;
    setFallback(null);
    setStatus('');
  }, [invalidateCopy]);
  const { suppressed, previewRef } = useWorksheetPrivacy({ blocked: writesBlocked, onSuppress: clearCopy });
  const blockedRef = useRef(suppressed);

  useLayoutEffect(() => {
    blockedRef.current = suppressed;
    return invalidateCopy;
  }, [suppressed, invalidateCopy]);

  useLayoutEffect(() => {
    const generation = focusGeneration.current;
    if (!suppressed && fallback && generation !== null && canUseWorksheet(generation)) {
      focusGeneration.current = null;
      fallbackRef.current?.focus();
      if (canUseWorksheet(generation)) fallbackRef.current?.select();
    }
  }, [fallback, suppressed]);

  async function copy(text: string) {
    const generation = getWipeGeneration();
    const request = ++requestRef.current;
    const isCurrent = () => request === requestRef.current && !blockedRef.current && canUseWorksheet(generation);
    if (!isCurrent()) return;
    setFallback(null);
    setStatus('');

    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        if (!isCurrent()) return;
        // An already-dispatched clipboard operation can leave data with the OS.
        await navigator.clipboard.writeText(text);
        if (!isCurrent()) return;
        copied = true;
      } catch {
        if (!isCurrent()) return;
      }
    }
    if (!copied && typeof document.execCommand === 'function') {
      const temporaryInput = document.createElement('textarea');
      temporaryInput.value = text;
      temporaryInput.readOnly = true;
      temporaryInput.style.position = 'fixed';
      temporaryInput.style.left = '-9999px';
      temporaryInput.style.opacity = '0';
      const previousFocus = document.activeElement;
      document.body.appendChild(temporaryInput);
      try {
        temporaryInput.select();
        if (!isCurrent()) return;
        copied = document.execCommand('copy');
      } catch {
        // The visible fallback also works when the browser denies programmatic copying.
      } finally {
        temporaryInput.remove();
        if (isCurrent() && previousFocus instanceof HTMLElement) previousFocus.focus();
      }
    }
    if (!isCurrent()) return;
    setStatus(copied ? copiedMessage : manualMessage);
    if (!copied) {
      focusGeneration.current = generation;
      setFallback(text);
    }
  }

  return { suppressed, previewRef, fallbackRef, fallback, status, copy };
}

export async function sharePdfOrText(
  pdf: { output(type: 'blob'): Blob },
  { fileName, title, text, url }: { fileName: string; title: string; text: string; url?: string },
  generation: number,
): Promise<'file' | 'text' | 'clipboard' | 'unavailable' | 'interrupted'> {
  if (!canUseWorksheet(generation)) return 'interrupted';
  if (navigator.share) {
    try {
      const blob = pdf.output('blob');
      if (!canUseWorksheet(generation)) return 'interrupted';
      const file = typeof File === 'undefined' ? null : new File([blob], fileName, { type: 'application/pdf' });
      if (file && navigator.canShare?.({ files: [file] })) {
        if (!canUseWorksheet(generation)) return 'interrupted';
        await navigator.share({ files: [file], title, text });
        return canUseWorksheet(generation) ? 'file' : 'interrupted';
      }
    } catch (error) {
      if (!canUseWorksheet(generation) || (error instanceof Error && error.name === 'AbortError')) return 'interrupted';
    }
    try {
      if (!canUseWorksheet(generation)) return 'interrupted';
      await navigator.share({ title, text, ...(url ? { url } : {}) });
      return canUseWorksheet(generation) ? 'text' : 'interrupted';
    } catch (error) {
      if (!canUseWorksheet(generation) || (error instanceof Error && error.name === 'AbortError')) return 'interrupted';
    }
  }
  return copyShareText(text, generation);
}

export async function copyShareText(text: string, generation: number): Promise<'clipboard' | 'unavailable' | 'interrupted'> {
  if (!canUseWorksheet(generation)) return 'interrupted';
  if (!navigator.clipboard?.writeText) return 'unavailable';
  try {
    await navigator.clipboard.writeText(text);
    return canUseWorksheet(generation) ? 'clipboard' : 'interrupted';
  } catch {
    return canUseWorksheet(generation) ? 'unavailable' : 'interrupted';
  }
}
