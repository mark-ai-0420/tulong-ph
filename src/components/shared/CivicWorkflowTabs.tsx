'use client';

import React from 'react';
import type { Language } from '@/lib/i18n';

interface CivicWorkflowTabsProps {
  currentTab: string;
  onTabChange: (tab: string) => void;
  language: Language;
  readyDocCount?: number;
}

const navAriaLabels: Record<Language, string> = {
  taglish: 'Daloy ng tulong',
  cebuano: 'Dagan sa tabang',
  hil: 'Dalagan sang bulig',
  war: 'Pagkasunod-sunod han bulig',
  ilocano: 'Panagsasaruno ti tulong',
  en: 'Workflow steps',
};

const tabLabels: Record<'triage' | 'print_forms' | 'directory', Record<Language, string>> = {
  triage: {
    taglish: '1. Gabay',
    cebuano: '1. Giya',
    hil: '1. Giya',
    war: '1. Giya',
    ilocano: '1. Giya',
    en: '1. Guide',
  },
  print_forms: {
    taglish: '2. Forms & PDF',
    cebuano: '2. Forms & PDF',
    hil: '2. Forms & PDF',
    war: '2. Forms & PDF',
    ilocano: '2. Forms & PDF',
    en: '2. Forms & PDF',
  },
  directory: {
    taglish: '3. Direktoryo',
    cebuano: '3. Direktoryo',
    hil: '3. Direktoryo',
    war: '3. Direktoryo',
    ilocano: '3. Direktorio',
    en: '3. Directory',
  },
};

function normalizeTab(tab: string): 'triage' | 'print_forms' | 'directory' {
  if (tab === 'print_forms' || tab === 'vault') return 'print_forms';
  if (tab === 'directory' || tab === 'malasakit' || tab === 'senate' || tab === 'pcso') return 'directory';
  return 'triage';
}

export const CivicWorkflowTabs: React.FC<CivicWorkflowTabsProps> = ({
  currentTab,
  onTabChange,
  language,
  readyDocCount = 0,
}) => {
  const activeTab = normalizeTab(currentTab);
  const tabs: { id: 'triage' | 'print_forms' | 'directory'; badge?: number }[] = [
    { id: 'triage' },
    { id: 'print_forms', badge: readyDocCount > 0 ? readyDocCount : undefined },
    { id: 'directory' },
  ];

  return (
    <nav
      aria-label={navAriaLabels[language]}
      className="print:hidden border-b border-[#E2DFD6] overflow-x-auto"
    >
      <div className="flex items-center gap-1 sm:gap-2 min-w-0">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`min-h-[44px] px-3 sm:px-4 -mb-px border-b-2 text-xs sm:text-sm whitespace-nowrap inline-flex items-center gap-1.5 transition-colors focus-ring cursor-pointer shrink-0 ${
                isActive
                  ? 'border-blue-900 text-blue-900 font-bold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 font-semibold'
              }`}
            >
              <span>{tabLabels[tab.id][language]}</span>
              {tab.badge !== undefined && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-xs font-bold tabular-nums leading-none ${
                    isActive ? 'bg-blue-900 text-white' : 'bg-blue-50 text-blue-900'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
