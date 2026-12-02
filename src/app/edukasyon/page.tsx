'use client';

import { useCivicRouteSync } from '@/components/shared/useCivicRouteSync';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CivicPageShell } from '@/components/shared/CivicPageShell';
import { CivicFooter } from '@/components/shared/CivicFooter';
import { PisonetPrivacyDialog } from '@/components/shared/PisonetPrivacyDialog';
import { CivicStatusBanner } from '@/components/shared/CivicStatusBanner';
import { CivicHeroBanner } from '@/components/shared/CivicHeroBanner';
import { Navbar } from '@/components/Navbar';
import { EducationWizard } from '@/components/education/EducationWizard';
import { EducationPrintView } from '@/components/education/EducationPrintView';
import type { EducationWorksheetSelection } from '@/lib/pdfGenerator';
import { EducationDirectoryView } from '@/components/education/EducationDirectoryView';
import { defaultEducationProfile, normalizeEducationProfile } from '@/lib/educationEngine';
import {
  clearAllUserData,
  ensureReadyForStorage,
  getWipeGeneration,
  isWipeFailedFrozen,
  isWipingInProgress,
  loadEducationSession,
  loadSharedFamilyContext,
  mergeEducationSharedContext,
  loadDocuments,
  saveDocuments,
  saveEducationSession,
  saveSharedFamilyContext,
  type SharedFamilyContext,
} from '@/lib/storage';
import {
  clearRouteMemory,
  loadRouteTab,
  saveRouteTab,
  type PillarRouteTab,
} from '@/lib/routeMemory';
import type { StoredDocument } from '@/types/assistance';
import type { StudentEducationProfile } from '@/types/education';
import { getNextLanguage } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';

type LocatedEducationProfile = StudentEducationProfile & { province?: string; barangay?: string };
function normalizeLocatedProfile(value: unknown): LocatedEducationProfile {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return { ...normalizeEducationProfile(value),
    province: typeof record.province === 'string' ? record.province.slice(0, 150) : '',
    barangay: typeof record.barangay === 'string' ? record.barangay.slice(0, 150) : '',
  };
}

export default function EducationPage() {
  const [profile, setProfile] = useState<LocatedEducationProfile>(defaultEducationProfile);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [currentTab, setCurrentTab] = useState('triage');
  const [initialWorksheet, setInitialWorksheet] = useState<EducationWorksheetSelection>();
  const [language, setLanguage] = useState<Language>('taglish');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [wipeError, setWipeError] = useState('');
  const [writesDisabled, setWritesDisabled] = useState(false);
  const manualWipe = useRef(false);
  const { privacyToast, setPrivacyToast } = useCivicRouteSync(setLanguage, language);
  const [bridgeNotice, setBridgeNotice] = useState(false);
  const [bridgeSource, setBridgeSource] = useState('medical');
  const [activeBridgeOverride, setActiveBridgeOverride] = useState(false);

  useEffect(() => {
    let active = true;
    const bridgeRequested = new URLSearchParams(window.location.search).get('bridge') === '1';

    async function hydrate(attempt = 0) {
      try {
        await ensureReadyForStorage();
        if (!active) return;
        if (bridgeRequested) {
          setActiveBridgeOverride(true);
          setCurrentTab('triage');
        } else {
          setCurrentTab(loadRouteTab('education'));
        }
        const generation = getWipeGeneration();
        const [saved, shared, savedDocuments] = await Promise.all([
          loadEducationSession().catch(() => {
            if (active) setError('Hindi mabasa ang saved session. Maaari kang magpatuloy; bagong edits lang ang ise-save.');
            return null;
          }),
          loadSharedFamilyContext().catch(() => null),
          loadDocuments().catch(() => {
            if (active) setError('Hindi mabasa ang saved documents. Maaari kang magpatuloy; maaaring i-upload muli ang mga ito.');
            return [];
          }),
        ]);
        if (!active) return;
        if (getWipeGeneration() !== generation) {
          if (attempt === 0 && !isWipingInProgress() && !isWipeFailedFrozen()) {
            await hydrate(1);
          }
          return;
        }
        setDocuments(savedDocuments);
        const beforeMerge = normalizeLocatedProfile(saved);
        let next = beforeMerge;
        if (shared) {
          const hasSavedIncome = Boolean(saved && typeof saved.annualHouseholdIncome === 'number'
            && Number.isFinite(saved.annualHouseholdIncome) && saved.annualHouseholdIncome >= 0);
          next = mergeEducationSharedContext(beforeMerge, shared, { hasSavedIncome });
          const fromOther = Boolean(shared.sourcePillar && shared.sourcePillar !== 'education');
          const changed = JSON.stringify(next) !== JSON.stringify(beforeMerge);
          if (fromOther && changed) {
            setBridgeSource(shared.sourcePillar ?? 'medical');
            setBridgeNotice(true);
            void saveEducationSession(next).catch(() => setError('Hindi na-save sa device ang family details. Maaari ka pa ring magpatuloy at mag-print.'));
          }
        }
        setProfile(next);
        setLoaded(true);
      } catch {
        if (active) {
          setError('Hindi mabasa ang saved session. Maaari kang magpatuloy; bagong edits lang ang ise-save.');
          setLoaded(true);
        }
      }
    }

    void hydrate();
    const freeze = () => {
      if (active) {
        clearRouteMemory();
        setActiveBridgeOverride(false);
        setCurrentTab('triage');
        setWritesDisabled(true);
        setProfile(defaultEducationProfile);
        setDocuments([]);
        setLanguage('taglish');
      }
    };
    const clearPrintHandoff = () => setInitialWorksheet(undefined);
    window.addEventListener('tulongph-data-cleared', freeze);
    window.addEventListener('tulongph-data-cleared', clearPrintHandoff);
    window.addEventListener('tulongph-wipe-state-changed', clearPrintHandoff);
    return () => {
      active = false;
      window.removeEventListener('tulongph-data-cleared', freeze);
      window.removeEventListener('tulongph-data-cleared', clearPrintHandoff);
      window.removeEventListener('tulongph-wipe-state-changed', clearPrintHandoff);
    };
  }, []);

  useEffect(() => {
    const pauseWrites = () => setWritesDisabled(true);
    const resumeWrites = () => setWritesDisabled(false);
    const reloadAfterRestore = () => window.location.reload();
    window.addEventListener('tulongph-backup-restore-started', pauseWrites);
    window.addEventListener('tulongph-backup-restore-failed', resumeWrites);
    window.addEventListener('tulongph-data-restored', reloadAfterRestore);
    return () => {
      window.removeEventListener('tulongph-backup-restore-started', pauseWrites);
      window.removeEventListener('tulongph-backup-restore-failed', resumeWrites);
      window.removeEventListener('tulongph-data-restored', reloadAfterRestore);
    };
  }, []);

  function handleTabChange(nextTab: string, worksheet?: EducationWorksheetSelection) {
    const validTab: PillarRouteTab = nextTab === 'print_forms' || nextTab === 'directory' ? nextTab : 'triage';
    setInitialWorksheet(validTab === 'print_forms' ? worksheet : undefined);
    setCurrentTab(validTab);
    if (!writesDisabled && !manualWipe.current && !isWipingInProgress() && !isWipeFailedFrozen()) {
      saveRouteTab('education', validTab);
    }
  }

  function update(next: StudentEducationProfile) {
    if (!loaded || writesDisabled) return;
    const prev = profile;
    const safe = normalizeLocatedProfile(next);
    setProfile(safe);
    saveEducationSession(safe).then(() => setError('')).catch(() => setError('Hindi na-save sa device ang huling edit. Panatilihing bukas ang page o i-print muna ang packet.'));

    if (!manualWipe.current && !isWipingInProgress() && !isWipeFailedFrozen()) {
      const patch: Partial<SharedFamilyContext> = {};
      if ((safe.province ?? '') !== (prev.province ?? '')) patch.province = safe.province ?? '';
      if (safe.cityMunicipality !== prev.cityMunicipality) patch.cityMunicipality = safe.cityMunicipality;
      if ((safe.barangay ?? '') !== (prev.barangay ?? '')) patch.barangay = safe.barangay ?? '';
      if (safe.location !== prev.location) patch.locationTier = safe.location;
      if (safe.regionalDailyWage !== prev.regionalDailyWage) patch.regionalDailyWage = safe.regionalDailyWage;
      if (safe.is4PsOrListahanan !== prev.is4PsOrListahanan) patch.is4Ps = safe.is4PsOrListahanan;
      if (safe.isPWD !== prev.isPWD) patch.isPWD = safe.isPWD;
      if (safe.isOWWADependent !== prev.isOWWADependent) patch.isOFW = safe.isOWWADependent;
      if (safe.isSoloParentDependent !== prev.isSoloParentDependent) patch.isSoloParent = safe.isSoloParentDependent;
      if (safe.annualHouseholdIncome !== prev.annualHouseholdIncome) {
        patch.monthlyIncome = Math.round((safe.annualHouseholdIncome / 12) * 100) / 100;
      }
      if (Object.keys(patch).length > 0) {
        patch.sourcePillar = 'education';
        const needsParentGuard = patch.province === undefined && (
          patch.cityMunicipality !== undefined
          || patch.barangay !== undefined
          || patch.locationTier !== undefined
          || patch.regionalDailyWage !== undefined
        );
        void saveSharedFamilyContext(
          patch,
          undefined,
          needsParentGuard ? { expectedParent: { province: safe.province ?? '', cityMunicipality: safe.cityMunicipality } } : undefined
        );
      }
    }
  }

  function updateDocuments(next: StoredDocument[]) {
    if (!loaded || writesDisabled) return;
    setDocuments(next);
    saveDocuments(next).catch(() => setError('Hindi na-save sa device ang mga dokumento. Panatilihing bukas ang page o i-download ang mga file.'));
  }

  async function wipe() {
    if (manualWipe.current) return;
    manualWipe.current = true;
    setWiping(true); setWipeError(''); setWritesDisabled(true);
    setDocuments([]);
    setLanguage('taglish');
    try { await clearAllUserData(); }
    catch { manualWipe.current = false; setWiping(false); setWipeError('Hindi kumpleto ang pagbura. Subukan muli; huwag iwan ang shared computer habang may saved data.'); }
  }

  return <CivicPageShell className="education-page" navigation={
    <Navbar currentTab={currentTab} onTabChange={handleTabChange} language={language} onToggleLanguage={() => {
      const next = getNextLanguage(language);
      setLanguage(next);
      localStorage.setItem('tulong_lang', next);
    }} readyDocCount={documents.filter((document) => document.isCompliantUnder2MB).length} onOpenPrivacyModal={() => setPrivacyOpen(true)} isManualWipePending={() => manualWipe.current} />
  } footer={<CivicFooter language={language} onTabChange={handleTabChange} onOpenPrivacyModal={() => setPrivacyOpen(true)} disclaimer={language === 'taglish' ? 'Disclaimer: Ang TulongPH ay isang independiyenteng civic utility at hindi ahensya ng gobyerno. Gabay lamang ang tuition relief, scholarship at allowance estimates; ang kaukulang ahensya at paaralan ang nagpapatunay ng eligibility, pondo at final award alinsunod sa kanilang opisyal na proseso.' : 'Disclaimer: TulongPH is an independent civic utility and not a government agency. Tuition relief, scholarship and allowance estimates are guidance; the relevant agencies and schools confirm eligibility, funding and final awards through their official processes.'} />}
    overlays={<PisonetPrivacyDialog open={privacyOpen} busy={wiping} cancelDisabled={writesDisabled} error={wipeError} language={language} titleId="education-wipe-title" descriptionId="education-wipe-desc" onCancel={() => setPrivacyOpen(false)} onConfirm={wipe} />}>
    {privacyToast && <CivicStatusBanner language={language} onDismiss={() => setPrivacyToast(false)} />}
    {bridgeNotice && <div role="status" className="mb-4 flex min-w-0 flex-col gap-3 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 text-sm text-slate-900 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 break-words">{language === 'taglish' ? `Na-prefill ang lokasyon at sektor ng iyong pamilya mula sa ${bridgeSource === 'medical' ? 'Ospital Triage' : bridgeSource === 'worker' ? 'Manggagawa at Benepisyo' : 'Edukasyon at Scholarship'}. Nasa device lang ang shared context.` : `Your family location and sector details were prefilled from ${bridgeSource === 'medical' ? 'Hospital Triage' : bridgeSource === 'worker' ? 'Worker Benefits' : 'Education and Scholarship'}. Shared context stays on this device.`}</p>
      <button type="button" onClick={() => setBridgeNotice(false)} className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E2DFD6] bg-white px-3 py-2 font-semibold text-slate-800 focus-ring">
        {language === 'taglish' ? 'Isara' : 'Dismiss'}<X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>}
    {error && <p role="alert" className="print:hidden rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error}</p>}
    {!loaded ? <p role="status" className="text-sm">{language === 'taglish' ? 'Binabasa ang local session...' : 'Loading local session...'}</p>
      : writesDisabled ? <p role="status" className="text-sm">{language === 'taglish' ? 'Nakahinto muna ang pag-save habang ina-update ang saved data.' : 'Saving is paused while saved data is being updated.'}</p>
      : currentTab === 'print_forms' ? <EducationPrintView profile={profile} onChange={update} language={language} documents={documents} onUpdateDocuments={updateDocuments} initialWorksheet={initialWorksheet} focusOnMount={initialWorksheet !== undefined} />
      : currentTab === 'directory' ? <EducationDirectoryView language={language} />
      : <><CivicHeroBanner language={language} badge={language === 'taglish' ? 'Gabay sa Edukasyon at Scholarship' : 'Education and Scholarship Guide'}
        title={language === 'taglish' ? 'Gabay sa' : 'Your guide to'} accent={language === 'taglish' ? 'Edukasyon at Scholarship' : 'Education and Scholarships'}
        subtitle={language === 'taglish' ? 'Alamin ang posibleng tuition relief, scholarship at dagdag na tulong. Ahensya at paaralan ang magkukumpirma ng eligibility at pondo.' : 'Explore possible tuition relief, scholarships and additional support. Agencies and schools confirm eligibility and funding.'}
        onStart={() => { const target = document.getElementById('education-wizard'); target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }}
        onPrint={() => handleTabChange('print_forms')} onDirectory={() => handleTabChange('directory')} />
        <div id="education-wizard" tabIndex={-1} className="scroll-mt-40 outline-none"><EducationWizard profile={profile} onChange={update} onPrint={() => handleTabChange('print_forms')} onOpenPrintWorksheet={(worksheet) => handleTabChange('print_forms', worksheet)} hydrated={loaded} stepOverride={activeBridgeOverride ? 1 : undefined} onClearBridgeOverride={() => setActiveBridgeOverride(false)} writesBlocked={writesDisabled} language={language} /></div></>}
  </CivicPageShell>;
}
