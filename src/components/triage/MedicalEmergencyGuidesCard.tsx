'use client';

import { useId } from 'react';
import { Copy, Printer } from 'lucide-react';
import type { MedicalPrintableForm } from '@/components/PrintFormsView';
import { useWorksheetCopy } from '@/components/shared/useWorksheetPrivacy';
import {
  buildBurialAidSheetText,
  getBurialAidStackingGuide,
  getPhilHealthPosGuide,
  getPhilHealthPosGuideMode,
  shouldShowBurialGuide,
} from '@/lib/medicalEmergencyGuides';
import type { Language, MedicalCase, PatientProfile, RepresentativeProfile, StoredDocument } from '@/types/assistance';
import type { LocalizedMap } from '@/lib/i18n';

interface MedicalEmergencyGuidesCardProps {
  patient: PatientProfile;
  representative: RepresentativeProfile;
  medicalCase: MedicalCase;
  documents: StoredDocument[];
  language: Language;
  writesBlocked?: boolean;
  onOpenPrintForm?: (form?: MedicalPrintableForm) => void;
}

const actions = {
  en: {
    copy: 'Copy Request & Checklist',
    copied: 'Request and checklist copied.',
    manual: 'Automatic copy failed. Select and copy the text below.',
    fallbackLabel: 'Burial request and checklist for manual copy',
    preview: 'Preview the Burial Assistance Request & Checklist',
    print: 'Open Burial Sheet in Print Forms',
  },
  taglish: {
    copy: 'Kopyahin ang Kahilingan at Checklist',
    copied: 'Nakopya na ang kahilingan at checklist.',
    manual: 'Hindi awtomatikong nakopya. Piliin at kopyahin ang teksto sa ibaba.',
    fallbackLabel: 'Kahilingan at checklist na puwedeng kopyahin nang mano-mano',
    preview: 'Tingnan ang Kahilingan para sa Tulong sa Libing at Checklist',
    print: 'Buksan ang Burial Sheet sa Print Forms',
  },
  cebuano: {
    copy: 'Kopyaha ang Hangyo ug Checklist',
    copied: 'Nakopya na ang hangyo ug checklist.',
    manual: 'Wala awtomatikong makopya. Pilia ug kopyaha ang teksto sa ubos.',
    fallbackLabel: 'Hangyo ug checklist nga kopyahon sa kamot',
    preview: 'Tan-awa ang Hangyo sa Tabang sa Lubong ug Checklist',
    print: 'Ablihi ang Burial Sheet sa Print Forms',
  },
  ilocano: {
    copy: 'Kopiaen ti Dawat ken Checklist',
    copied: 'Nakopiaen ti dawat ken checklist.',
    manual: 'Saan nga awtomatiko a nakopia. Piliem ken kopiaem ti teksto iti baba.',
    fallbackLabel: 'Dawat ken checklist a mano-mano a kopiaen',
    preview: 'Kitaen ti Dawat ti Tulong iti Panangitanem ken Checklist',
    print: 'Lukatan ti Burial Sheet iti Print Forms',
  },
} satisfies LocalizedMap<Record<string, string>>;
const actionsByLanguage: LocalizedMap<typeof actions.taglish> = actions;

const cardClass = 'min-w-0 rounded-2xl border border-[#E2DFD6] bg-white p-5 shadow-xs';

function BurialGuide({
  patient, representative, medicalCase, documents, language, writesBlocked, onOpenPrintForm,
}: MedicalEmergencyGuidesCardProps) {
  const guide = getBurialAidStackingGuide(language);
  const labels = actionsByLanguage[language] ?? actionsByLanguage.taglish;
  const id = useId();
  const { suppressed, previewRef, fallbackRef, fallback, status, copy } = useWorksheetCopy({
    writesBlocked,
    copiedMessage: labels.copied,
    manualMessage: labels.manual,
  });

  const sheetText = suppressed ? '' : buildBurialAidSheetText(patient, representative, medicalCase, documents, language);

  return (
    <section className={`${cardClass} space-y-4`} aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="font-bold text-slate-900">{guide.title}</h3>
      <div className="space-y-4 text-sm leading-relaxed text-slate-700">
        <div>
          <h4 className="font-semibold text-slate-900">{guide.documentTitle}</h4>
          <p className="mt-1">{guide.documentNote}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {guide.checklist.map(item => <li key={item}>{item}</li>)}
          </ul>
        </div>
        {guide.sections.map(({ title, body }) => (
          <div key={title}>
            <h4 className="font-semibold text-slate-900">{title}</h4>
            <p className="mt-1">{body}</p>
          </div>
        ))}
      </div>
      {!suppressed && (
        <>
          <details ref={node => { previewRef.current = node; }} className="rounded-xl border border-[#E2DFD6]">
            <summary className="min-h-[44px] cursor-pointer px-4 py-3 text-sm font-semibold text-slate-900 focus-ring">
              {labels.preview}
            </summary>
            <pre className="whitespace-pre-wrap break-words border-t border-[#E2DFD6] p-4 text-sm leading-relaxed text-slate-800">
              {sheetText}
            </pre>
          </details>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void copy(sheetText)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#E2DFD6] px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-stone-50 focus-ring"
            >
              <Copy className="size-4 shrink-0" aria-hidden="true" />
              {labels.copy}
            </button>
            {onOpenPrintForm && (
              <button
                type="button"
                onClick={() => onOpenPrintForm('burial_aid')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-ring"
              >
                <Printer className="size-4 shrink-0" aria-hidden="true" />
                {labels.print}
              </button>
            )}
          </div>
        </>
      )}
      <div role="status" aria-live="polite" className="text-sm font-medium text-slate-800">
        {!suppressed && status}
      </div>
      {!suppressed && fallback !== null && (
        <div className="space-y-1.5">
          <label htmlFor={`${id}-manual-copy`} className="block text-sm font-semibold text-slate-900">
            {labels.fallbackLabel}
          </label>
          <textarea
            ref={fallbackRef}
            id={`${id}-manual-copy`}
            readOnly
            rows={8}
            value={fallback}
            className="w-full rounded-xl border border-amber-500 bg-white p-3 text-sm leading-relaxed text-slate-800 focus-ring"
          />
        </div>
      )}
    </section>
  );
}

export function MedicalEmergencyGuidesCard(props: MedicalEmergencyGuidesCardProps) {
  const { patient, medicalCase, language } = props;
  const posMode = getPhilHealthPosGuideMode(patient, medicalCase);
  const showBurial = shouldShowBurialGuide(medicalCase);
  if (posMode === 'hidden' && !showBurial) return null;

  const pos = posMode === 'hidden' ? null : getPhilHealthPosGuide(patient, medicalCase, language);
  const posBody = pos && (
    <div className="space-y-2 text-sm leading-relaxed text-slate-700">
      {pos.paragraphs.map((paragraph, index) => (
        <p key={paragraph} className={index === 0 ? 'font-semibold text-slate-900' : undefined}>{paragraph}</p>
      ))}
      <p>
        {pos.contactLabel}{' '}
        <a className="break-words font-semibold text-blue-900 underline focus-ring" href="tel:+63286622588">{pos.hotline}</a>
        {' · '}
        <a className="break-words font-semibold text-blue-900 underline focus-ring" href={`mailto:${pos.email}`}>{pos.email}</a>
      </p>
    </div>
  );

  return (
    <div className="space-y-4 print:hidden">
      {pos && (posMode === 'open' ? (
        <section className={`${cardClass} space-y-3`}>
          <h3 className="font-bold text-slate-900">{pos.title}</h3>
          {posBody}
        </section>
      ) : (
        <details className={`${cardClass} py-0`}>
          <summary className="min-h-[44px] cursor-pointer py-3 font-bold text-slate-900 focus-ring">{pos.title}</summary>
          <div className="pb-5">{posBody}</div>
        </details>
      ))}
      {showBurial && <BurialGuide {...props} />}
    </div>
  );
}
