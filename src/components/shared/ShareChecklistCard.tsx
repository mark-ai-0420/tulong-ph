'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import type { Language, LocalizedMap } from '@/lib/i18n';

interface ShareChecklistCardProps {
  text: string;
  language: Language;
  idPrefix: string;
}

const copyText: LocalizedMap<{
  title: string;
  subtitle: string;
  buttonIdle: string;
  buttonCopied: string;
  statusCopied: string;
  statusManual: string;
  manualLabel: string;
  previewSummary: string;
}> = {
  taglish: {
    title: 'I-share ang Gabay sa Messenger, Viber, o SMS',
    subtitle: 'Walang kasamang pangalan, address, o diagnosis. Ligtas i-forward sa kamag-anak o caregiver.',
    buttonIdle: 'Kopyahin ang Gabay',
    buttonCopied: 'Nakopya na!',
    statusCopied: 'Nakopya na ang gabay! I-paste sa Messenger, Viber, o SMS.',
    statusManual: 'Hindi awtomatikong nakopya. Piliin at kopyahin ang teksto sa ibaba.',
    manualLabel: 'Teksto ng gabay para kopyahin nang mano-mano',
    previewSummary: 'Tingnan ang teksto bago kopyahin (walang personal na impormasyon)',
  },
  cebuano: {
    title: 'I-share ang Giya sa Messenger, Viber, o SMS',
    subtitle: 'Walay apil nga ngalan, address, o diagnosis. Luwas i-forward sa paryente o caregiver.',
    buttonIdle: 'Kopyaha ang Giya',
    buttonCopied: 'Nakopya na!',
    statusCopied: 'Nakopya na ang giya! I-paste sa Messenger, Viber, o SMS.',
    statusManual: 'Wala awtomatikong makopya. Pilia ug kopyaha ang teksto sa ubos.',
    manualLabel: 'Teksto sa giya para mano-manong kopyahon',
    previewSummary: 'Tan-awa ang teksto sa dili pa kopyahon (walay personal nga impormasyon)',
  },
  ilocano: {
    title: 'I-share ti Giya iti Messenger, Viber, wenno SMS',
    subtitle: 'Awan ti nagan, address, wenno diagnosis. Natalged nga i-forward iti kabagian wenno caregiver.',
    buttonIdle: 'Kopiaen ti Giya',
    buttonCopied: 'Nakopiaen!',
    statusCopied: 'Nakopiaen ti giya! I-paste iti Messenger, Viber, wenno SMS.',
    statusManual: 'Saan nga awtomatiko a nakopia. Pilien ken kopiaen ti teksto iti baba.',
    manualLabel: 'Teksto ti giya a mano-mano a kopiaen',
    previewSummary: 'Kitaen ti teksto sakbay a kopiaen (awan personal nga impormasion)',
  },
  en: {
    title: 'Share Checklist via Messenger, Viber, or SMS',
    subtitle: 'Excludes personal names, street addresses, and medical diagnoses. Safe to forward to a family member.',
    buttonIdle: 'Copy Checklist',
    buttonCopied: 'Copied!',
    statusCopied: 'Checklist copied! Paste it into Messenger, Viber, or SMS.',
    statusManual: 'Automatic copy failed. Select and copy the checklist text below.',
    manualLabel: 'Checklist text for manual copy',
    previewSummary: 'Preview text before copying (no direct identifiers)',
  },
};

function tryExecCommandCopy(value: string): boolean {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false;
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';
  document.body.appendChild(textarea);
  try {
    textarea.focus();
    textarea.select();
    return Boolean(document.execCommand('copy'));
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

export function ShareChecklistCard({ text, language, idPrefix }: ShareChecklistCardProps) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const resetTimerRef = useRef<number | null>(null);
  const reactId = useId();
  const manualTextareaId = `${idPrefix}-manual-copy-${reactId.replace(/:/g, '')}`;
  const labels = copyText[language] ?? copyText.taglish;

  useEffect(() => () => {
    if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
  }, []);

  useEffect(() => {
    if (copyState === 'manual' && fallbackRef.current) {
      fallbackRef.current.focus();
      fallbackRef.current.select();
    }
  }, [copyState]);

  async function handleCopy() {
    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      copied = tryExecCommandCopy(text);
    }
    if (copied) {
      setCopyState('copied');
      if (resetTimerRef.current !== null) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        setCopyState(current => (current === 'copied' ? 'idle' : current));
      }, 4000);
    } else {
      setCopyState('manual');
    }
  }

  return (
    <section
      aria-label={labels.title}
      className="print:hidden rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] p-5 shadow-xs space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Share2 className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
            <span>{labels.title}</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{labels.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-xs transition-colors focus-ring cursor-pointer"
        >
          {copyState === 'copied' ? (
            <>
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{labels.buttonCopied}</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{labels.buttonIdle}</span>
            </>
          )}
        </button>
      </div>

      {/* Mounted live region before user activation for reliable screen-reader announcements */}
      <div role="status" aria-live="polite" className="min-h-[1.25rem] text-xs sm:text-sm font-semibold">
        {copyState === 'copied' && <p className="text-emerald-800">{labels.statusCopied}</p>}
        {copyState === 'manual' && <p className="text-amber-900">{labels.statusManual}</p>}
      </div>

      {copyState === 'manual' && (
        <div className="space-y-1.5">
          <label htmlFor={manualTextareaId} className="block text-xs font-bold uppercase tracking-wider text-slate-700">
            {labels.manualLabel}
          </label>
          <textarea
            ref={fallbackRef}
            id={manualTextareaId}
            readOnly
            rows={8}
            value={text}
            className="w-full rounded-xl border border-amber-400 bg-white p-3 font-mono text-xs text-slate-900 leading-relaxed focus-ring"
          />
        </div>
      )}

      <details className="rounded-xl border border-[#E2DFD6] bg-white">
        <summary className="min-h-[44px] cursor-pointer px-4 py-3 text-xs sm:text-sm font-semibold text-slate-800 focus-ring">
          {labels.previewSummary}
        </summary>
        <pre className="whitespace-pre-wrap break-words border-t border-[#E2DFD6] p-4 font-mono text-xs text-slate-800 leading-relaxed">
          {text}
        </pre>
      </details>
    </section>
  );
}
