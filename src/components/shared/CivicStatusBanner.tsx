import { CheckCircle2, X } from 'lucide-react';
import { translations, type Language } from '@/lib/i18n';

const copy: Record<Language, string> = {
  taglish: 'Nabura na ang lahat ng datos para sa inyong privacy.',
  cebuano: 'Napapas na ang tanang datos aron mapanalipdan ang imong pribasiya.',
  hil: 'Napanas na ang tanan nga datos para sa imo pribasiya.',
  war: 'Nabura na an ngatanan nga datos para ha imo pribasiya.',
  ilocano: 'Naikkaten amin a datos para iti kinapribadom.',
  en: 'All data has been wiped for your privacy.',
};

export function CivicStatusBanner({ language, onDismiss }: { language: Language; onDismiss: () => void }) {
  return <div role="status" className="print:hidden rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-3 text-sm text-emerald-900">
    <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" /><p className="flex-1">{copy[language]}</p>
    <button type="button" onClick={onDismiss} aria-label={translations[language].dismissNotice} className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-emerald-100 focus-ring"><X className="w-5 h-5" aria-hidden="true" /></button>
  </div>;
}
