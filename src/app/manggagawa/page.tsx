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
import { WorkerWizard } from '@/components/worker/WorkerWizard';
import { WorkerPrintView } from '@/components/worker/WorkerPrintView';
import { WorkerDirectoryView } from '@/components/worker/WorkerDirectoryView';
import { defaultWorkerProfile } from '@/lib/workerBenefitsCalculator';
import {
  clearAllUserData,
  defaultWorkerWorksheetFields,
  ensureReadyForStorage,
  getWorkerBridgeScenario,
  getWipeGeneration,
  isWipeFailedFrozen,
  isWipingInProgress,
  loadSharedFamilyContext,
  loadWorkerSession,
  loadDocuments,
  mergeWorkerSharedContext,
  normalizeWorkerWorksheetFields,
  saveDocuments,
  saveSharedFamilyContext,
  saveWorkerSession,
  type SharedFamilyContext,
  type WorkerWorksheetFields,
} from '@/lib/storage';
import {
  clearRouteMemory,
  loadRouteTab,
  saveRouteTab,
  type PillarRouteTab,
} from '@/lib/routeMemory';
import { getProvince } from '@/lib/data/phLocations';
import type { StoredDocument } from '@/types/assistance';
import type { WorkerProfileInput } from '@/types/worker';
import { getNextLanguage } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';
import type { WorkerWorksheetSelection } from '@/lib/pdfGenerator';

type LocatedWorkerProfile = WorkerProfileInput & { province?: string; cityMunicipality?: string; barangay?: string; region?: string; hasDisabilityOrDependent?: boolean };

export default function WorkerPage() {
  const [profile, setProfile] = useState<LocatedWorkerProfile>({ ...defaultWorkerProfile, region: '', hasDisabilityOrDependent: false });
  const [worksheet, setWorksheet] = useState<WorkerWorksheetFields>(defaultWorkerWorksheetFields);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [tab, setTab] = useState('triage');
  const [initialWorksheet, setInitialWorksheet] = useState<WorkerWorksheetSelection>();
  const [language, setLanguage] = useState<Language>('taglish');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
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
    const reset = () => {
      clearRouteMemory();
      setActiveBridgeOverride(false);
      setTab('triage');
      setInitialWorksheet(undefined);
      setProfile({ ...defaultWorkerProfile, region: '', hasDisabilityOrDependent: false });
      setWorksheet(defaultWorkerWorksheetFields);
      setDocuments([]);
      setLanguage('taglish');
      setBridgeNotice(false);
      setWritesDisabled(true);
    };
    window.addEventListener('tulongph-data-cleared', reset);
    return () => window.removeEventListener('tulongph-data-cleared', reset);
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

  useEffect(() => {
    let active = true;
    const bridgeRequested = new URLSearchParams(window.location.search).get('bridge') === '1';
    const queryScenario = getWorkerBridgeScenario(window.location.search);

    async function hydrate(attempt = 0) {
      try {
        await ensureReadyForStorage();
        if (!active) return;
        if (bridgeRequested || queryScenario !== null) {
          setActiveBridgeOverride(true);
          setTab('triage');
        } else {
          setTab(loadRouteTab('worker'));
        }
        const generation = getWipeGeneration();
        const [saved, shared, savedDocuments] = await Promise.all([
          loadWorkerSession().catch(() => { throw new Error('worker-session'); }),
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
        let clean: LocatedWorkerProfile = { ...defaultWorkerProfile, region: '', hasDisabilityOrDependent: false };
        if (saved && typeof saved === 'object') {
          for (const key of Object.keys(clean) as (keyof WorkerProfileInput)[]) {
            const value = saved[key];
            if (typeof value === typeof clean[key] && (typeof value !== 'number' || Number.isFinite(value) && value >= 0)) {
              Object.assign(clean, { [key]: value });
            }
          }
          const enums = {
            sector: ['private', 'government', 'self_employed', 'ofw', 'displaced'],
            scenario: ['loans', 'maternity', 'sickness', 'unemployment', 'wages', 'livelihood', 'funeral', 'pension_savings'],
            payrollSchedule: ['six_day_week', 'five_day_week', 'monthly_paid'],
            maternityType: ['live_birth', 'solo_parent', 'miscarriage'],
            owwaMembership: ['active', 'inactive_once', 'inactive_multiple', 'none'],
          };
          for (const key of Object.keys(enums) as (keyof typeof enums)[]) {
            if (!enums[key].includes(clean[key])) Object.assign(clean, { [key]: defaultWorkerProfile[key] });
          }
          if (!/^\d{4}-\d{2}-\d{2}$/.test(clean.contingencyDate)) clean.contingencyDate = defaultWorkerProfile.contingencyDate;
          const savedLocation = saved as WorkerProfileInput & Record<string, unknown>;
          for (const key of ['province', 'cityMunicipality', 'barangay', 'region'] as const) {
            if (typeof savedLocation[key] === 'string') clean[key] = savedLocation[key].slice(0, 150);
          }
          if (typeof saved.hasDisabilityOrDependent === 'boolean') clean.hasDisabilityOrDependent = saved.hasDisabilityOrDependent;
          setWorksheet(normalizeWorkerWorksheetFields(saved));
        } else {
          setWorksheet(defaultWorkerWorksheetFields);
        }
        const beforeMerge = clean;
        if (shared) {
          clean = mergeWorkerSharedContext(clean, shared);
          const fromOther = Boolean(shared.sourcePillar && shared.sourcePillar !== 'worker');
          const changed = JSON.stringify(clean) !== JSON.stringify(beforeMerge);
          if (fromOther && changed) {
            setBridgeSource(shared.sourcePillar ?? 'medical');
            setBridgeNotice(true);
          }
        }
        if (queryScenario) clean.scenario = queryScenario;
        setProfile(clean);
        if ((shared && JSON.stringify(clean) !== JSON.stringify(beforeMerge)) || queryScenario) {
          void saveWorkerSession({ ...clean, ...normalizeWorkerWorksheetFields(saved) }).catch(() => setError('Hindi na-save sa device ang family details. Maaari ka pa ring magpatuloy at mag-print.'));
        }
        if (active && getWipeGeneration() === generation) setLoaded(true);
      } catch {
        if (active) {
          setError('Hindi mabuksan ang local save. Maaari pa ring magkompyut; i-print bago umalis.');
          setLoaded(true);
        }
      }
    }

    void hydrate();
    return () => { active = false; };
  }, []);

  function handleTabChange(nextTab: string, selection?: WorkerWorksheetSelection) {
    setInitialWorksheet(selection);
    const validTab: PillarRouteTab = nextTab === 'print_forms' || nextTab === 'directory' ? nextTab : 'triage';
    setTab(validTab);
    if (!writesDisabled && !manualWipe.current && !isWipingInProgress() && !isWipeFailedFrozen()) {
      saveRouteTab('worker', validTab);
    }
  }

  function openPrintWorksheet(selection?: WorkerWorksheetSelection) {
    if (writesDisabled || manualWipe.current || isWipingInProgress() || isWipeFailedFrozen()) return;
    handleTabChange('print_forms', selection);
  }

  function update(next: LocatedWorkerProfile) {
    if (!loaded || writesDisabled || manualWipe.current) return;
    const prev = profile;
    const updated = { ...profile, ...next };
    setProfile(updated);
    void saveWorkerSession({ ...updated, ...worksheet }).catch(() => setError('Hindi na-save sa device. I-print ang worksheet bago umalis.'));

    if (!isWipingInProgress() && !isWipeFailedFrozen()) {
      const patch: Partial<SharedFamilyContext> = {};
      if ((updated.province ?? '') !== (prev.province ?? '')) patch.province = updated.province ?? '';
      if ((updated.cityMunicipality ?? '') !== (prev.cityMunicipality ?? '')) patch.cityMunicipality = updated.cityMunicipality ?? '';
      if ((updated.barangay ?? '') !== (prev.barangay ?? '')) patch.barangay = updated.barangay ?? '';
      const prevRegion = prev.region?.trim() || getProvince(prev.province ?? '')?.region || '';
      const nextRegion = updated.region?.trim() || getProvince(updated.province ?? '')?.region || '';
      if (nextRegion !== prevRegion) patch.region = nextRegion;
      if (updated.regionalDailyWage !== prev.regionalDailyWage) patch.regionalDailyWage = updated.regionalDailyWage;
      if (Boolean(updated.hasDisabilityOrDependent) !== Boolean(prev.hasDisabilityOrDependent)) {
        patch.isPWD = Boolean(updated.hasDisabilityOrDependent);
      }
      if ((updated.sector === 'ofw') !== (prev.sector === 'ofw')) {
        patch.isOFW = updated.sector === 'ofw';
      }
      if (Object.keys(patch).length > 0) {
        patch.sourcePillar = 'worker';
        const needsParentGuard = patch.province === undefined && (
          patch.cityMunicipality !== undefined
          || patch.barangay !== undefined
          || patch.region !== undefined
          || patch.regionalDailyWage !== undefined
        );
        void saveSharedFamilyContext(
          patch,
          undefined,
          needsParentGuard ? { expectedParent: { province: updated.province ?? '', cityMunicipality: updated.cityMunicipality ?? '' } } : undefined
        );
      }
    }
  }
  function updateWorksheet(next: WorkerWorksheetFields) {
    if (!loaded || writesDisabled || manualWipe.current || isWipingInProgress() || isWipeFailedFrozen()) return;
    const safe = normalizeWorkerWorksheetFields(next);
    setWorksheet(safe);
    void saveWorkerSession({ ...profile, ...safe }).catch(() => setError('Hindi na-save sa device. I-print ang worksheet bago umalis.'));
  }
  function updateDocuments(next: StoredDocument[]) {
    if (!loaded || writesDisabled || manualWipe.current) return;
    setDocuments(next);
    void saveDocuments(next).catch(() => setError('Hindi na-save sa device ang mga dokumento. Panatilihing bukas ang page o i-download ang mga file.'));
  }
  async function wipe() {
    if (manualWipe.current) return;
    manualWipe.current = true;
    setWiping(true); setWipeError(''); setWritesDisabled(true);
    setDocuments([]);
    setProfile({ ...defaultWorkerProfile, region: '', hasDisabilityOrDependent: false });
    setWorksheet(defaultWorkerWorksheetFields);
    setLanguage('taglish');
    setTab('triage');
    setInitialWorksheet(undefined);
    try { await clearAllUserData(); }
    catch { manualWipe.current = false; setWiping(false); setWipeError(language === 'taglish' ? 'Hindi kumpleto ang pagbura. Subukan muli; huwag iwan ang shared computer habang may saved data.' : 'Clearing is incomplete. Retry before leaving this shared computer.'); }
  }
  return <CivicPageShell className="worker-page" navigation={
    <Navbar currentTab={tab} onTabChange={handleTabChange} language={language} onToggleLanguage={() => {
      const next = getNextLanguage(language);
      setLanguage(next);
      localStorage.setItem('tulong_lang', next);
    }} readyDocCount={documents.filter((document) => document.isCompliantUnder2MB).length} onOpenPrivacyModal={() => setPrivacyOpen(true)} isManualWipePending={() => manualWipe.current} />
  } footer={<CivicFooter language={language} onTabChange={handleTabChange} onOpenPrivacyModal={() => setPrivacyOpen(true)} disclaimer={language === 'taglish' ? 'Disclaimer: Ang TulongPH ay isang independiyenteng civic utility at hindi ahensya ng gobyerno. Gabay lamang ang benefit, loan at livelihood estimates; ang kaukulang ahensya at employer ang nagpapatunay ng eligibility, records at final amount alinsunod sa kanilang opisyal na proseso.' : 'Disclaimer: TulongPH is an independent civic utility and not a government agency. Benefit, loan and livelihood estimates are guidance; the relevant agencies and employers confirm eligibility, records and final amounts through their official processes.'} />}
    overlays={<PisonetPrivacyDialog open={privacyOpen} busy={wiping} cancelDisabled={writesDisabled} error={wipeError} language={language} titleId="worker-wipe-title" descriptionId="worker-wipe-desc" confirmAriaLabel={language === 'taglish' ? 'Oo, Burahin Lahat' : undefined} onCancel={() => setPrivacyOpen(false)} onConfirm={wipe} />}>
    {privacyToast && <CivicStatusBanner language={language} onDismiss={() => setPrivacyToast(false)} />}
    {bridgeNotice && <div role="status" className="mb-4 flex min-w-0 flex-col gap-3 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 text-sm text-slate-900 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 break-words">{language === 'taglish' ? `Na-prefill ang lokasyon at sektor ng iyong pamilya mula sa ${bridgeSource === 'medical' ? 'Ospital Triage' : bridgeSource === 'education' ? 'Edukasyon at Scholarship' : 'Manggagawa at Benepisyo'}. Nasa device lang ang shared context.` : `Your family location and sector details were prefilled from ${bridgeSource === 'medical' ? 'Hospital Triage' : bridgeSource === 'education' ? 'Education and Scholarship' : 'Worker Benefits'}. Shared context stays on this device.`}</p>
      <button type="button" onClick={() => setBridgeNotice(false)} className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E2DFD6] bg-white px-3 py-2 font-semibold text-slate-800 focus-ring">
        {language === 'taglish' ? 'Isara' : 'Dismiss'}<X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>}
    {tab === 'triage' && <CivicHeroBanner language={language} badge={language === 'taglish' ? 'Gabay sa Manggagawa at Benepisyo' : 'Worker Benefits Guide'} title={language === 'taglish' ? 'Gabay sa' : 'Your guide to'} accent={language === 'taglish' ? 'Manggagawa at Benepisyo' : 'Workers and Benefits'}
      subtitle={language === 'taglish' ? 'Alamin ang benepisyo, loan options, hiwalay na EC claims at karapatan sa trabaho. Ahensya ang magpapatunay ng eligibility at final amount.' : 'Explore benefits, loan options, separate EC claims and worker rights. Agencies confirm eligibility and final amounts.'}
      onStart={() => { const target = document.getElementById('worker-wizard'); target?.focus({ preventScroll: true }); target?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }}
      onPrint={() => handleTabChange('print_forms')} onDirectory={() => handleTabChange('directory')} />}
    {error && <p role="alert" className="border border-amber-300 bg-amber-50 rounded-xl p-4 print:hidden">{error}</p>}
    {!loaded ? <p role="status">{language === 'taglish' ? 'Binubuksan ang local session...' : 'Loading local session...'}</p> : writesDisabled ? <p role="status">{language === 'taglish' ? 'Nakahinto muna ang pag-save habang ina-update ang saved data.' : 'Saving is paused while saved data is being updated.'}</p> : tab === 'triage' ? <div id="worker-wizard" tabIndex={-1} className="scroll-mt-40 outline-none"><WorkerWizard language={language} profile={profile} onChange={update} onOpenPrintWorksheet={openPrintWorksheet} hydrated={loaded} stepOverride={activeBridgeOverride ? 1 : undefined} onClearBridgeOverride={() => setActiveBridgeOverride(false)} writesBlocked={writesDisabled} worksheet={worksheet} onWorksheetChange={updateWorksheet} /></div> : tab === 'print_forms' ? <WorkerPrintView initialWorksheet={initialWorksheet} profile={profile} language={language} worksheet={worksheet} onWorksheetChange={updateWorksheet} documents={documents} onUpdateDocuments={updateDocuments} /> : <WorkerDirectoryView language={language} region={profile.region} province={profile.province} />}
  </CivicPageShell>;
}
