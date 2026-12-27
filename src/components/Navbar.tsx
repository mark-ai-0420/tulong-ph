'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { TulongLogo } from './shared/TulongLogo';
import { CivicAidAssistant } from './shared/CivicAidAssistant';
import { Languages, Trash2 } from 'lucide-react';
import { getNextLanguage, Language, supportedLanguages, translations } from '@/lib/i18n';

const compactLanguageNames: Record<Language, string> = {
  taglish: 'Taglish',
  cebuano: 'Bisaya',
  hil: 'Ilonggo',
  war: 'Waray',
  ilocano: 'Ilocano',
  en: 'English',
};

const PILLARS: { href: string; labels: Record<Language, string> }[] = [
  {
    href: '/',
    labels: {
      taglish: 'Kalusugan',
      cebuano: 'Panglawas',
      hil: 'Ikaayong Lawas',
      war: 'Kalusugan',
      ilocano: 'Salun-at',
      en: 'Health',
    },
  },
  {
    href: '/edukasyon',
    labels: {
      taglish: 'Edukasyon',
      cebuano: 'Edukasyon',
      hil: 'Edukasyon',
      war: 'Edukasyon',
      ilocano: 'Edukasion',
      en: 'Education',
    },
  },
  {
    href: '/manggagawa',
    labels: {
      taglish: 'Manggagawa',
      cebuano: 'Mamumuo',
      hil: 'Mamumugon',
      war: 'Trabahador',
      ilocano: 'Mangmangged',
      en: 'Workers',
    },
  },
];

interface NavbarProps {
  language: Language;
  onToggleLanguage: () => void;
  onOpenPrivacyModal?: () => void;
  isManualWipePending?: () => boolean;
  onResetTab?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  language,
  onToggleLanguage,
  onOpenPrivacyModal,
  isManualWipePending,
  onResetTab,
}) => {
  const t = translations[language];
  const currentLanguage = supportedLanguages.find(({ id }) => id === language) ?? supportedLanguages[0];
  const nextLanguage = supportedLanguages.find(({ id }) => id === getNextLanguage(language)) ?? supportedLanguages[0];
  const pathname = usePathname();
  const manualWipeReader = useRef(isManualWipePending);
  useEffect(() => { manualWipeReader.current = isManualWipePending; }, [isManualWipePending]);
  useEffect(() => {
    const reload = () => {
      if (manualWipeReader.current?.()) {
        window.history.replaceState(null, '', pathname + '#privacy-cleared');
        window.location.reload();
      } else window.location.replace(pathname);
    };
    const refreshAfterRestore = () => { window.setTimeout(() => window.location.reload(), 300); };
    const recoverHistory = (event: PageTransitionEvent) => { if (event.persisted) window.location.reload(); };
    window.addEventListener('tulongph-data-cleared', reload);
    window.addEventListener('tulongph-data-restored', refreshAfterRestore);
    window.addEventListener('pageshow', recoverHistory);
    return () => {
      window.removeEventListener('tulongph-data-cleared', reload);
      window.removeEventListener('tulongph-data-restored', refreshAfterRestore);
      window.removeEventListener('pageshow', recoverHistory);
    };
  }, [pathname]);

  return (
    <>
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-[#E2DFD6] print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-14 sm:h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onResetTab?.()}
            className="flex items-center gap-1.5 sm:gap-2 min-h-[44px] py-1 pr-1 rounded-lg cursor-pointer group focus-ring shrink-0"
          >
            <TulongLogo className="h-8 sm:h-9 w-auto shrink-0" />
            <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-800 whitespace-nowrap">
              Tulong<span className="text-blue-900">PH</span>
            </span>
          </button>

          <nav aria-label={t.navPillarsAria} className="hidden md:flex items-center gap-1 shrink-0">
            {PILLARS.map((pillar) => {
              const isActive = pathname === pillar.href;
              return (
                <Link
                  key={pillar.href}
                  href={pillar.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] rounded-lg px-3.5 py-2 text-sm flex items-center justify-center whitespace-nowrap transition-colors focus-ring ${
                    isActive
                      ? 'bg-blue-900 text-white font-bold'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-stone-100 font-semibold'
                  }`}
                >
                  {pillar.labels[language]}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 py-2 rounded-lg border border-[#E2DFD6] bg-white hover:bg-stone-50 text-xs font-semibold text-slate-700 shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 focus-ring cursor-pointer shrink-0"
              aria-label={`Current language: ${currentLanguage.label}. Switch to ${nextLanguage.label}`}
              title={`Current language: ${currentLanguage.label}. Switch to ${nextLanguage.label}`}
            >
              <Languages className="w-4 h-4 text-blue-900 shrink-0" aria-hidden="true" />
              <span className="font-bold">{currentLanguage.shortLabel}</span>
              <span className="hidden sm:inline 2xl:hidden">{compactLanguageNames[language]}</span>
              <span className="hidden 2xl:inline">{currentLanguage.label}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPrivacyModal}
              className="min-h-[44px] min-w-[44px] px-2.5 xl:px-3 py-2 rounded-lg border border-[#E2DFD6] bg-white hover:bg-stone-100 hover:border-[#CDC8BD] text-xs font-semibold text-slate-700 hover:text-red-700 shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 focus-ring cursor-pointer group shrink-0"
              aria-label={t.navWipeAria}
              title={t.navWipeAria}
            >
              <Trash2 className="w-4 h-4 text-slate-600 group-hover:text-red-600 transition-colors shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline whitespace-nowrap">{t.navWipeShort}</span>
            </button>
          </div>
        </div>

        <nav aria-label={t.navPillarsAria} className="md:hidden grid grid-cols-3 gap-1 pb-2">
          {PILLARS.map((pillar) => {
            const isActive = pathname === pillar.href;
            return (
              <Link
                key={pillar.href}
                href={pillar.href}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[44px] min-w-0 flex items-center justify-center rounded-lg px-1 py-2 text-center text-xs transition-colors focus-ring whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-900 text-white font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-stone-100 font-semibold'
                }`}
              >
                {pillar.labels[language]}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
    <CivicAidAssistant language={language} />
    </>
  );
};
