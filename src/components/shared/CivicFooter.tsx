import Link from 'next/link';
import { TulongLogo } from './TulongLogo';
import { ShieldAlert, Trash2 } from 'lucide-react';
import type { Language } from '@/lib/i18n';
import { civicContainer } from './civicStyles';

const copy: Record<Language, { shortcuts: string; triage: string; print: string; directory: string; install: string; privacy: string; wipePrompt: string; wipe: string; charter: string; description: string }> = {
  taglish: {
    shortcuts: 'Mga shortcut sa footer',
    triage: 'Gabay sa Tulong',
    print: 'I-print ang Forms',
    directory: 'Direktoryo at Desks',
    install: 'I-install sa Phone (Offline App)',
    privacy: 'Patakaran sa Privacy at Disclaimer',
    wipePrompt: 'Nasa computer shop o pisonet ka ba? Burahin ang inyong profile at mga dokumento bago umalis para sa inyong privacy.',
    wipe: 'Burahin ang Datos (Pisonet)',
    charter: 'Basahin ang buong Data Privacy Charter →',
    description: 'Open-Source Philippine Assistance Navigator',
  },
  cebuano: {
    shortcuts: 'Mga shortcut sa ubos nga bahin',
    triage: 'Giya sa Tabang',
    print: 'I-print ang mga Porma',
    directory: 'Direktoryo ug mga Opisina',
    install: 'I-install sa Telepono (Offline App)',
    privacy: 'Patakaran sa Pribasiya ug Pahimangno',
    wipePrompt: 'Naa ka ba sa computer shop o pisonet? Papasa ang imong profile ug mga dokumento sa dili pa mobiya aron mapanalipdan ang imong pribasiya.',
    wipe: 'Papasa ang Datos (Pisonet)',
    charter: 'Basaha ang tibuok Patakaran sa Pribasiya sa Datos →',
    description: 'Open-source nga giya sa tabang sa Pilipinas',
  },
  hil: {
    shortcuts: 'Mga shortcut sa idalom',
    triage: 'Giya sa Bulig',
    print: 'I-print ang mga Pormas',
    directory: 'Direktoryo kag mga Opisina',
    install: 'I-install sa Telepono (Offline App)',
    privacy: 'Patakaran sa Pribasiya kag Pahibalo',
    wipePrompt: 'Ara ka bala sa computer shop ukon pisonet? Panasa ang imo profile kag mga dokumento antes maghalin para maprotektaran ang imo pribasiya.',
    wipe: 'Panasa ang Datos (Pisonet)',
    charter: 'Basaha ang bug-os nga Patakaran sa Pribasiya sang Datos →',
    description: 'Open-source nga giya sa bulig sa Pilipinas',
  },
  war: {
    shortcuts: 'Mga Sumpay',
    triage: 'Giya ha Bulig',
    print: 'I-print an mga Porma',
    directory: 'Direktoryo ngan Opisina',
    install: 'I-install ha Cellphone (Magagamit Bisan Waray Internet)',
    privacy: 'Patakaran ha Pribasiya ngan Pahibaro',
    wipePrompt: 'Aada ka ba ha pisonet o kompyuter nga ginagamit han iba? Buraha an imo profile ngan mga dokumento antes bumaya basi mapanalipdan an imo pribasiya.',
    wipe: 'Buraha an Datos (Pisonet)',
    charter: 'Basaha an bug-os nga Patakaran ha Pribasiya han Datos →',
    description: 'Giya ha bulig ha Pilipinas nga abrido an source code',
  },
  ilocano: {
    shortcuts: 'Dagiti shortcut iti baba',
    triage: 'Giya iti Tulong',
    print: 'I-print Dagiti Porma',
    directory: 'Direktorio ken Dagiti Opisina',
    install: 'I-install iti Telepono (Offline App)',
    privacy: 'Pagannurotan iti Kinapribado ken Pakaammo',
    wipePrompt: 'Adda ka kadi iti computer shop wenno pisonet? Ikkatem ti profile ken dokumentom sakbay a pumanaw para iti kinapribadom.',
    wipe: 'Ikkaten ti Datos (Pisonet)',
    charter: 'Basaen ti intero a Pagannurotan iti Kinapribado ti Datos →',
    description: 'Open-source a giya iti tulong iti Pilipinas',
  },
  en: {
    shortcuts: 'Footer shortcuts',
    triage: 'Aid Navigator',
    print: 'Print Forms',
    directory: 'Directory & Desks',
    install: 'Install on Phone (Offline App)',
    privacy: 'Privacy Policy & Civic Disclaimer',
    wipePrompt: 'Using a public computer or pisonet? Wipe your profile and documents before leaving for your privacy.',
    wipe: 'Wipe Data (Public PC)',
    charter: 'Read the full Data Privacy Charter →',
    description: 'Open-Source Philippine Assistance Navigator',
  },
};

interface Props { language: Language; onTabChange: (tab: string) => void; onOpenPrivacyModal: () => void; disclaimer: string }
export function CivicFooter({ language, onTabChange, onOpenPrivacyModal, disclaimer }: Props) {
  return <footer className="print:hidden bg-white border-t border-[#E2DFD6] mt-6 py-8 text-xs text-slate-600">
    <div className={`${civicContainer} space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 min-w-0"><TulongLogo className="h-6 w-auto shrink-0" /><span className="font-bold text-xs text-slate-900">TulongPH</span><span>· {copy[language].description}</span></div>
        <nav aria-label={copy[language].shortcuts} className="flex flex-wrap items-center gap-x-4">
          {[
            ['triage', copy[language].triage],
            ['print_forms', copy[language].print],
            ['directory', copy[language].directory],
          ].map(([tab, label]) => <button key={tab} type="button" onClick={() => onTabChange(tab)} className="min-h-[44px] inline-flex items-center text-xs font-semibold text-slate-700 hover:text-blue-900 focus-ring rounded">{label}</button>)}
          <Link href="/install" className="min-h-[44px] inline-flex items-center font-semibold text-slate-700 hover:text-blue-900 focus-ring rounded">{copy[language].install}</Link>
          <Link href="/privacy" className="min-h-[44px] inline-flex items-center font-semibold text-slate-700 hover:text-blue-900 focus-ring rounded">{copy[language].privacy}</Link>
        </nav>
      </div>
      <div className="p-4 bg-amber-50/80 border border-amber-200/90 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="flex items-start gap-2.5 text-amber-950 font-medium leading-relaxed"><ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" /><span>{copy[language].wipePrompt}</span></p>
        <button type="button" onClick={onOpenPrivacyModal} className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-2 shrink-0 focus-ring"><Trash2 className="w-4 h-4 text-amber-300" aria-hidden="true" />{copy[language].wipe}</button>
      </div>
      <p className="leading-relaxed">{disclaimer}{' '}<Link href="/privacy" className="text-blue-900 font-bold underline hover:text-blue-700 inline-flex items-center min-h-[44px] py-1 focus-ring rounded">{copy[language].charter}</Link></p>
    </div>
  </footer>;
}
