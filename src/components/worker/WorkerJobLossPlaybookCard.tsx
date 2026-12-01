'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { civicCard, civicLabel, civicSecondary, civicTextarea } from '@/components/shared/civicStyles';
import type { Language } from '@/lib/i18n';
import { getWipeGeneration, isWipeFailedFrozen, isWipingInProgress, type WorkerWorksheetFields } from '@/lib/storage';
import {
  buildHrDemandLetter,
  getJobLoss72HourSteps,
  getUnremittedContributionsGuide,
  getUnremittedGuideMode,
  getWorkerJobLossCopy,
  shouldShowJobLossPack,
} from '@/lib/workerJobLossGuide';
import type { WorkerCalculationResult, WorkerProfileInput } from '@/types/worker';

interface Props {
  profile: WorkerProfileInput;
  worksheet: WorkerWorksheetFields;
  result: WorkerCalculationResult;
  language: Language;
  onOpenDemandLetter: () => void;
}

const summaryStyle = 'min-h-[44px] cursor-pointer rounded-lg py-3 text-sm font-bold text-slate-900 focus-ring';

function tryLegacyCopy(letter: string, button: HTMLButtonElement) {
  if (typeof document.execCommand !== 'function') return false;
  const textarea = document.createElement('textarea');
  textarea.value = letter;
  textarea.readOnly = true;
  textarea.style.position = 'fixed';
  textarea.style.insetInlineStart = '-9999px';
  document.body.appendChild(textarea);
  try {
    textarea.focus({ preventScroll: true });
    textarea.select();
    return document.execCommand('copy') === true;
  } catch {
    return false;
  } finally {
    textarea.remove();
    if (button.isConnected) button.focus({ preventScroll: true });
  }
}

export function WorkerJobLossPlaybookCard({ profile, worksheet, result, language, onOpenDemandLetter }: Props) {
  const id = useId();
  const manualTextarea = useRef<HTMLTextAreaElement>(null);
  const copyAttempt = useRef(0);
  const [copyStatus, setCopyStatus] = useState<{ outcome: 'idle' | 'copied' | 'manual' }>({ outcome: 'idle' });
  const showJobLossPack = shouldShowJobLossPack(profile);
  const remittanceMode = getUnremittedGuideMode(profile);
  const labels = getWorkerJobLossCopy(language);
  const letter = showJobLossPack ? buildHrDemandLetter(profile, worksheet, result, language) : '';

  useEffect(() => {
    if (copyStatus.outcome !== 'manual' || isWipingInProgress() || isWipeFailedFrozen()) return;
    manualTextarea.current?.focus();
    manualTextarea.current?.select();
  }, [copyStatus]);

  async function copyLetter(button: HTMLButtonElement) {
    const attempt = ++copyAttempt.current;
    const generation = getWipeGeneration();
    const canFinish = () => button.isConnected && attempt === copyAttempt.current
      && !isWipingInProgress() && !isWipeFailedFrozen() && generation === getWipeGeneration();
    if (!canFinish()) return;
    setCopyStatus({ outcome: 'idle' });
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(letter);
        if (canFinish()) setCopyStatus({ outcome: 'copied' });
        return;
      }
    } catch {
      // Older browsers may still allow copy within a user gesture.
    }
    if (canFinish()) setCopyStatus({ outcome: tryLegacyCopy(letter, button) ? 'copied' : 'manual' });
  }

  if (!showJobLossPack && remittanceMode === 'hidden') return null;
  const remittanceSteps = remittanceMode === 'hidden' ? null : (
    <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-700">
      {getUnremittedContributionsGuide(language).map(({ title, detail, offices }) => (
        <li key={title}>
          <p className="font-bold text-slate-900">{title}</p>
          <p>{detail}</p>
          {offices.length > 0 && <ul className="mt-1 list-disc space-y-1 pl-5">{offices.map(office => <li key={office}>{office}</li>)}</ul>}
        </li>
      ))}
    </ol>
  );

  return <div lang={labels.locale} className="space-y-6 print:hidden">
    {showJobLossPack && <section className={civicCard} aria-labelledby={`${id}-playbook`}>
      <div className="space-y-2">
        <h3 id={`${id}-playbook`} className="text-xl font-bold text-slate-900">{labels.playbookTitle}</h3>
        <p className="text-sm text-slate-700">{labels.guidance}</p>
      </div>
      <ol className="list-decimal space-y-4 pl-5 text-sm leading-relaxed text-slate-700">
        {getJobLoss72HourSteps(language).map(({ hours, title, detail }) => (
          <li key={hours}>
            <p className="font-bold text-slate-900">{hours} · {title}</p>
            <p>{detail}</p>
          </li>
        ))}
      </ol>
      <details className="border-t border-[#E2DFD6] pt-2">
        <summary className={summaryStyle}>{labels.title}</summary>
        <div className="space-y-3 pt-2">
          <p className="whitespace-pre-wrap break-words rounded-xl border border-[#E2DFD6] bg-stone-50 p-4 text-sm text-slate-800">{letter}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={civicSecondary} onClick={event => void copyLetter(event.currentTarget)}>{labels.copyButton}</button>
            <button type="button" className={civicSecondary} onClick={onOpenDemandLetter}>{labels.openPacket}</button>
          </div>
          <p role="status" aria-live="polite" className="text-sm text-slate-800">
            {copyStatus.outcome === 'copied' ? labels.copied : copyStatus.outcome === 'manual' ? labels.manual : ''}
          </p>
          {copyStatus.outcome === 'manual' && <div>
            <label htmlFor={`${id}-manual`} className={civicLabel}>{labels.manualLabel}</label>
            <textarea id={`${id}-manual`} ref={manualTextarea} rows={6} readOnly value={letter} className={civicTextarea} />
          </div>}
        </div>
      </details>
    </section>}
    {remittanceMode === 'open' && <section className={civicCard} aria-labelledby={`${id}-remittance`}>
      <h3 id={`${id}-remittance`} className="text-xl font-bold text-slate-900">{labels.remittanceTitle}</h3>
      {remittanceSteps}
    </section>}
    {remittanceMode === 'collapsed' && <details className={civicCard}>
      <summary className={summaryStyle}>{labels.remittanceTitle}</summary>
      {remittanceSteps}
    </details>}
  </div>;
}
