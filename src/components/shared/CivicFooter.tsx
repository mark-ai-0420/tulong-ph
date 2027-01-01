import Link from 'next/link';
import { TulongLogo } from './TulongLogo';
import type { Language } from '@/lib/i18n';
import { civicContainer } from './civicStyles';

const copy: Record<Language, { shortcuts: string; install: string; privacy: string; description: string }> = {
  taglish: {
    shortcuts: 'Mga link sa footer',
    install: 'I-install sa Phone (Offline)',
    privacy: 'Privacy at Disclaimer',
    description: 'Open-Source Philippine Assistance Navigator',
  },
  cebuano: {
    shortcuts: 'Mga link sa ubos',
    install: 'I-install sa Phone (Offline)',
    privacy: 'Privacy ug Disclaimer',
    description: 'Open-source nga giya sa tabang sa Pilipinas',
  },
  hil: {
    shortcuts: 'Mga link sa idalom',
    install: 'I-install sa Telepono (Offline)',
    privacy: 'Privacy kag Disclaimer',
    description: 'Open-source nga giya sa bulig sa Pilipinas',
  },
  war: {
    shortcuts: 'Mga sumpay ha ubos',
    install: 'I-install ha Cellphone (Offline)',
    privacy: 'Privacy ngan Disclaimer',
    description: 'Giya ha bulig ha Pilipinas nga abrido an source code',
  },
  ilocano: {
    shortcuts: 'Dagiti link iti baba',
    install: 'I-install iti Phone (Offline)',
    privacy: 'Privacy ken Disclaimer',
    description: 'Open-source a giya iti tulong iti Pilipinas',
  },
  en: {
    shortcuts: 'Footer links',
    install: 'Install Offline App',
    privacy: 'Privacy & Disclaimer',
    description: 'Open-Source Philippine Assistance Navigator',
  },
};

interface Props {
  language: Language;
  disclaimer: string;
}

export function CivicFooter({ language, disclaimer }: Props) {
  return (
    <footer className="print:hidden bg-white border-t border-[#E2DFD6] mt-8 py-6 text-xs text-slate-600">
      <div className={`${civicContainer} space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <TulongLogo className="h-6 w-auto shrink-0" />
            <span className="font-bold text-xs text-slate-900">
              Tulong<span className="text-blue-900">PH</span>
            </span>
            <span>· {copy[language].description}</span>
          </div>
          <nav aria-label={copy[language].shortcuts} className="flex flex-wrap items-center gap-x-5">
            <Link prefetch={false}
              href="/install"
              className="min-h-[44px] inline-flex items-center font-semibold text-slate-700 hover:text-blue-900 focus-ring rounded"
            >
              {copy[language].install}
            </Link>
            <Link prefetch={false}
              href="/privacy"
              className="min-h-[44px] inline-flex items-center font-semibold text-slate-700 hover:text-blue-900 focus-ring rounded"
            >
              {copy[language].privacy}
            </Link>
          </nav>
        </div>
        <p className="leading-relaxed text-slate-500">{disclaimer}</p>
      </div>
    </footer>
  );
}
