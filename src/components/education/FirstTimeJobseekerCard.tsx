'use client';

import { useId } from 'react';
import { civicCard, civicLabel, civicPrimary, civicSecondary, civicTextarea } from '@/components/shared/civicStyles';
import { useWorksheetCopy } from '@/components/shared/useWorksheetPrivacy';
import {
  buildFirstTimeJobseekerWorksheetText,
  getFirstTimeJobseekerGuide,
  getFirstTimeJobseekerMode,
} from '@/lib/educationJobseekerGuide';
import type { Language, LocalizedMap } from '@/lib/i18n';
import type { EducationWorksheetSelection } from '@/lib/pdfGenerator';
import type { StudentEducationProfile } from '@/types/education';

const copy = {
  en: {
    locale: 'en',
    title: 'First-Time Jobseeker Assistance Act (RA 11261)',
    preview: 'Preview your barangay preparation worksheet',
    copyButton: 'Copy Preparation Guide',
    copied: 'Preparation guide copied.',
    manual: 'Automatic copy was unavailable. Copy the selected preparation guide manually.',
    manualLabel: 'Preparation guide text for manual copy',
    openWorksheet: 'Open RA 11261 Worksheet in Print Forms',
    paused: 'Worksheet access is paused while the privacy wipe is in progress or needs a retry.',
    worker: 'See the Manggagawa card below for SSS, PhilHealth, Pag-IBIG, and wage rights when you start work.',
    sources: 'Official sources',
  },
  taglish: {
    locale: 'fil',
    title: 'Tulong sa Unang Paghahanap ng Trabaho (RA 11261)',
    preview: 'Tingnan ang worksheet para sa barangay',
    copyButton: 'Kopyahin ang Gabay sa Paghahanda',
    copied: 'Nakopya ang gabay sa paghahanda.',
    manual: 'Hindi gumana ang awtomatikong pagkopya. Kopyahin nang mano-mano ang napiling gabay.',
    manualLabel: 'Teksto ng gabay na kokopyahin',
    openWorksheet: 'Buksan ang RA 11261 Worksheet sa Print Forms',
    paused: 'Pansamantalang nakahinto ang worksheet habang nagbubura ng datos o kailangang ulitin ang pagbura.',
    worker: 'Tingnan ang Manggagawa card sa ibaba para sa SSS, PhilHealth, Pag-IBIG, at mga karapatan sa sahod sa pagsisimula ng trabaho.',
    sources: 'Mga opisyal na sanggunian',
  },
  cebuano: {
    locale: 'ceb',
    title: 'Tabang sa Unang Pagpangitag Trabaho (RA 11261)',
    preview: 'Tan-awa ang imong worksheet alang sa barangay',
    copyButton: 'Kopyaha ang Giya sa Pagpangandam',
    copied: 'Nakopya ang giya sa pagpangandam.',
    manual: 'Wala makopya awtomatiko. Kopyaha sa kamot ang napiling giya.',
    manualLabel: 'Teksto sa giya nga kopyahon',
    openWorksheet: 'Ablihi ang RA 11261 Worksheet sa Print Forms',
    paused: 'Gihunong sa pagkakaron ang worksheet samtang gipapas ang datos o kinahanglan usbon ang pagpapas.',
    worker: 'Tan-awa ang Manggagawa card sa ubos alang sa SSS, PhilHealth, Pag-IBIG, ug mga katungod sa sweldo sa pagsugod sa trabaho.',
    sources: 'Mga opisyal nga tinubdan',
  },
  ilocano: {
    locale: 'ilo',
    title: 'Tulong iti Umuna a Panagbirok iti Trabaho (RA 11261)',
    preview: 'Kitaem ti worksheetmo para iti barangay',
    copyButton: 'Kopiaem ti Giya iti Panagsagana',
    copied: 'Nakopia ti giya iti panagsagana.',
    manual: 'Saan nga awtomatiko a nakopia. Kopiaem a mano-mano ti napili a giya.',
    manualLabel: 'Teksto ti giya a kopiaen',
    openWorksheet: 'Lukatan ti RA 11261 Worksheet iti Print Forms',
    paused: 'Naisardeng ti worksheet kabayatan ti panagpunas ti datos wenno no masapul uliten ti panagpunas.',
    worker: 'Kitaem ti Manggagawa card iti baba para iti SSS, PhilHealth, Pag-IBIG, ken karbengan iti suweldo no rugiam ti trabaho.',
    sources: 'Dagiti opisial a pagtaudan',
  },
} satisfies LocalizedMap<Record<string, string>>;
const copyByLanguage: LocalizedMap<typeof copy.taglish> = copy;

interface Props {
  profile: StudentEducationProfile & { barangay?: string; province?: string };
  language: Language;
  writesBlocked?: boolean;
  onOpenPrintWorksheet?: (selection: EducationWorksheetSelection) => void;
}

const summaryClass = 'min-h-[44px] cursor-pointer rounded-xl py-3 font-bold text-slate-900 focus-ring';

export function FirstTimeJobseekerCard({
  profile,
  language,
  writesBlocked = false,
  onOpenPrintWorksheet,
}: Props) {
  const id = useId();
  const labels = copyByLanguage[language] ?? copyByLanguage.taglish;
  const guide = getFirstTimeJobseekerGuide(language);
  const { suppressed, previewRef, fallbackRef, fallback, status, copy: copyWorksheet } = useWorksheetCopy({
    writesBlocked,
    copiedMessage: labels.copied,
    manualMessage: labels.manual,
  });
  const worksheet = suppressed ? '' : buildFirstTimeJobseekerWorksheetText(profile, language);
  const body = (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
      <p>{guide.overview}</p>
      <ol className="list-decimal space-y-2 pl-5">
        {[guide.oath, guide.certification, guide.original].map(item => <li key={item}>{item}</li>)}
      </ol>
      <div>
        <h4 className="font-bold text-slate-900">{guide.coveredHeading}</h4>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          {guide.checklist.map(item => <li key={item}>{item}</li>)}
        </ul>
      </div>
      <p>{guide.excluded}</p>
      <p>{labels.worker}</p>
      <details className="rounded-xl border border-[#E2DFD6] bg-stone-50 px-4">
        <summary className={summaryClass}>{labels.sources}</summary>
        <div className="flex flex-wrap gap-x-4 gap-y-1 pb-2">
          <a className="inline-flex min-h-[44px] items-center font-semibold text-blue-900 underline focus-ring" href="https://lawphil.net/statutes/repacts/ra2019/ra_11261_2019.html" target="_blank" rel="noreferrer">RA 11261</a>
          <a className="inline-flex min-h-[44px] items-center font-semibold text-blue-900 underline focus-ring" href="https://issuances-library.senate.gov.ph/sites/default/files/2021-08/RA%2011261%20IRR.pdf" target="_blank" rel="noreferrer">IRR (Joint Memorandum Circular No. 001, s. 2019)</a>
          <a className="inline-flex min-h-[44px] items-center font-semibold text-blue-900 underline focus-ring" href="https://ble.dole.gov.ph/ftjaa/" target="_blank" rel="noreferrer">DOLE</a>
        </div>
      </details>
      {suppressed ? <p>{labels.paused}</p> : (
        <>
          <details ref={node => { previewRef.current = node; }} className="rounded-xl border border-[#E2DFD6] bg-stone-50 px-4">
            <summary className={summaryClass}>{labels.preview}</summary>
            <p className="whitespace-pre-wrap break-words border-t border-[#E2DFD6] py-3">{worksheet}</p>
          </details>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={civicPrimary} onClick={() => void copyWorksheet(worksheet)}>{labels.copyButton}</button>
            {onOpenPrintWorksheet && (
              <button type="button" className={civicSecondary} onClick={() => onOpenPrintWorksheet('first_time_jobseeker')}>
                {labels.openWorksheet}
              </button>
            )}
          </div>
        </>
      )}
      <p role="status" aria-live="polite">{suppressed ? '' : status}</p>
      {!suppressed && fallback !== null && (
        <div>
          <label htmlFor={`${id}-manual`} className={civicLabel}>{labels.manualLabel}</label>
          <textarea id={`${id}-manual`} ref={fallbackRef} className={civicTextarea} readOnly rows={8} value={fallback} />
        </div>
      )}
    </div>
  );

  return getFirstTimeJobseekerMode(profile) === 'open' ? (
    <section lang={labels.locale} aria-labelledby={id} className={`${civicCard} print:hidden`}>
      <h3 id={id} className="text-xl font-bold text-slate-900">{labels.title}</h3>
      {body}
    </section>
  ) : (
    <details lang={labels.locale} className={`${civicCard} print:hidden`}>
      <summary className={`${summaryClass} text-lg`}>{labels.title}</summary>
      {body}
    </details>
  );
}
