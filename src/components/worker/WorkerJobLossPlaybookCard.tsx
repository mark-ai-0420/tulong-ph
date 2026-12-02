'use client';

import { useId } from 'react';
import { civicCard, civicLabel, civicSecondary, civicTextarea } from '@/components/shared/civicStyles';
import { useWorksheetCopy, worksheetPrivacyNotice } from '@/components/shared/useWorksheetPrivacy';
import type { Language } from '@/lib/i18n';
import type { WorkerWorksheetFields } from '@/lib/storage';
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

export function WorkerJobLossPlaybookCard({ profile, worksheet, result, language, onOpenDemandLetter }: Props) {
  const id = useId();
  const showJobLossPack = shouldShowJobLossPack(profile);
  const remittanceMode = getUnremittedGuideMode(profile);
  const labels = getWorkerJobLossCopy(language);
  const { suppressed, previewRef, fallbackRef, fallback, status, copy } = useWorksheetCopy({
    writesBlocked: !showJobLossPack,
    copiedMessage: labels.copied,
    manualMessage: labels.manual,
  });
  const letter = showJobLossPack && !suppressed ? buildHrDemandLetter(profile, worksheet, result, language) : '';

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
        {suppressed ? <p role="status" className="pt-2 text-sm text-slate-800">{worksheetPrivacyNotice[language]}</p> : <div ref={node => { previewRef.current = node; }} className="space-y-3 pt-2">
          <p className="whitespace-pre-wrap break-words rounded-xl border border-[#E2DFD6] bg-stone-50 p-4 text-sm text-slate-800">{letter}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={civicSecondary} onClick={() => void copy(letter)}>{labels.copyButton}</button>
            <button type="button" className={civicSecondary} onClick={onOpenDemandLetter}>{labels.openPacket}</button>
          </div>
          <p role="status" aria-live="polite" className="text-sm text-slate-800">
            {status}
          </p>
          {fallback && <div>
            <label htmlFor={`${id}-manual`} className={civicLabel}>{labels.manualLabel}</label>
            <textarea id={`${id}-manual`} ref={fallbackRef} rows={6} readOnly value={fallback} className={civicTextarea} />
          </div>}
        </div>}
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
