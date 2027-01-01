'use client';

import { useCivicRouteSync } from '@/components/shared/useCivicRouteSync';
import { lazyOnDemand } from '@/components/shared/lazyOnDemand';

import { useEffect, useRef, useState } from 'react';
// Print and directory tabs load on demand; the wizard is the initial view.
const WorkerPrintView = lazyOnDemand(() => import('@/components/worker/WorkerPrintView').then((m) => m.WorkerPrintView));
const WorkerDirectoryView = lazyOnDemand(() => import('@/components/worker/WorkerDirectoryView').then((m) => m.WorkerDirectoryView));
import { X } from 'lucide-react';
import { CivicPageShell } from '@/components/shared/CivicPageShell';
import { CivicFooter } from '@/components/shared/CivicFooter';
import { PisonetPrivacyDialog } from '@/components/shared/PisonetPrivacyDialog';
import { CivicStatusBanner } from '@/components/shared/CivicStatusBanner';
import { CivicHeroBanner } from '@/components/shared/CivicHeroBanner';
import { CivicWorkflowTabs } from '@/components/shared/CivicWorkflowTabs';
import { Navbar } from '@/components/Navbar';
import { WorkerWizard } from '@/components/worker/WorkerWizard';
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
  loadLocationData,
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
import { getNextLanguage, translations } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';
import type { WorkerWorksheetSelection } from '@/lib/pdfGenerator';

type LocatedWorkerProfile = WorkerProfileInput & { province?: string; cityMunicipality?: string; barangay?: string; region?: string; hasDisabilityOrDependent?: boolean };

const copy: Record<Language, {
  title: string;
  dismiss: string;
  disclaimer: string;
  badge: string;
  accent: string;
  subtitle: string;
  loading: string;
  sessionReadError: string;
  sessionSaveError: string;
  bridgeNotice: (source: string) => string;
}> = {
  taglish: {
    title: 'Gabay sa',
    dismiss: 'Isara',
    disclaimer: 'Disclaimer: Ang TulongPH ay isang independiyenteng civic utility at hindi ahensya ng gobyerno. Gabay lamang ang benefit, loan at livelihood estimates; ang kaukulang ahensya at employer ang nagpapatunay ng eligibility, records at final amount alinsunod sa kanilang opisyal na proseso.',
    badge: 'Gabay sa Manggagawa at Benepisyo',
    accent: 'Manggagawa at Benepisyo',
    subtitle: 'Alamin ang benepisyo, loan options, hiwalay na EC claims at karapatan sa trabaho. Ahensya ang magpapatunay ng eligibility at final amount.',
    loading: 'Binubuksan ang local session...',
    sessionReadError: 'Hindi mabuksan ang local save. Maaari pa ring magkompyut; i-print bago umalis.',
    sessionSaveError: 'Hindi na-save sa device. I-print ang worksheet bago umalis.',
    bridgeNotice: (source: string) => `Na-prefill ang lokasyon at sektor ng iyong pamilya mula sa ${source}. Nasa device lang ang shared context.`,
  },
  cebuano: {
    title: 'Giya sa',
    dismiss: 'Isira',
    disclaimer: 'Pahimangno: Ang TulongPH usa ka independente nga gamit para sa publiko ug dili ahensiya sa gobyerno. Giya ra ang banabana sa benepisyo, pautang ug panginabuhian. Ang angay nga ahensiya ug amo ang mokumpirma sa kwalipikasyon, rekord ug katapusang kantidad subay sa ilang opisyal nga proseso.',
    badge: 'Giya sa Mamumuo ug Benepisyo',
    accent: 'Mamumuo ug Benepisyo',
    subtitle: 'Hibaloi ang mga benepisyo, kapilian sa pautang, lahi nga mga EC claim ug katungod sa trabaho. Ang ahensiya ang mokumpirma sa kwalipikasyon ug katapusang kantidad.',
    loading: 'Giablihan ang natipig sa aparato...',
    sessionReadError: 'Dili maablihan ang natipig sa aparato. Makakuwenta gihapon ka. I-print una sa dili pa mobiya.',
    sessionSaveError: 'Wala matipig sa aparato. I-print ang worksheet sa dili pa mobiya.',
    bridgeNotice: (source: string) => `Gipuno daan ang lokasyon ug sektor sa imong pamilya gikan sa ${source}. Sa aparato ra kini gitipigan.`,
  },
  hil: {
    title: 'Giya sa',
    dismiss: 'Isira',
    disclaimer: 'Pahibalo: Ang TulongPH isa ka independente nga gamit para sa publiko kag indi ahensya sang gobyerno. Giya lang ang ginabanta nga benepisyo, pautang kag bulig sa pangabuhian. Ang nagakaigo nga ahensya kag amo ang nagapamatuod sang kwalipikasyon, rekord kag katapusan nga kantidad suno sa ila opisyal nga proseso.',
    badge: 'Giya sa mga Mamumugon kag Benepisyo',
    accent: 'Mga Mamumugon kag Benepisyo',
    subtitle: 'Hibalua ang mga benepisyo, mga mapilian nga pautang, separado nga mga EC claim kag mga kinamatarong sa trabaho. Ang ahensya ang magapamatuod sang kwalipikasyon kag katapusan nga kantidad.',
    loading: 'Ginabuksan ang natago sa aparato...',
    sessionReadError: 'Indi mabuksan ang natago sa aparato. Makakwenta ka pa. I-print antes maghalin.',
    sessionSaveError: 'Wala natago sa aparato. I-print ang worksheet antes maghalin.',
    bridgeNotice: (source: string) => `Ginpuno na ang lokasyon kag sektor sang imo pamilya halin sa ${source}. Sa sini lang nga aparato ini ginatago.`,
  },
  war: {
    title: 'Giya ha',
    dismiss: 'Isara',
    disclaimer: 'Pahibaro: An TulongPH usa nga independente nga garamiton para ha publiko. Diri ini ahensya han gobyerno. Giya la an banabana han benepisyo, pautang ngan bulig ha panginabuhi. An ahensya ngan amo an magkukompirma han kwalipikasyon, mga rekord ngan pinal nga kantidad sumala han ira opisyal nga proseso.',
    badge: 'Giya ha mga Trabahador ngan Benepisyo',
    accent: 'Mga Trabahador ngan Benepisyo',
    subtitle: 'Hibaroi an mga benepisyo, mga kapilian nga pautang, bulag nga mga pag-angkon ha EC ngan mga katungod ha trabaho. An ahensya an magkukompirma han kwalipikasyon ngan pinal nga kantidad.',
    loading: 'Gin-aabrihan an natipig ha aparato...',
    sessionReadError: 'Diri maabrihan an natipig ha aparato. Puydi ka pa gumamit han pangkuwenta. I-print anay antes lumakat.',
    sessionSaveError: 'Waray matipig ha aparato. I-print anay an papel han kuwenta antes lumakat.',
    bridgeNotice: (source: string) => `Gin-unhan na pagbutang an lokasyon ngan sektor han imo pamilya tikang ha ${source}. Dinhi la ha aparato natitipig ini.`,
  },
  ilocano: {
    title: 'Giya iti',
    dismiss: 'Irikep',
    disclaimer: 'Pakaammo: Ti TulongPH ket nawaya a ramit para iti publiko ken saan nga ahensia ti gobyerno. Giya laeng ti pattapatta a benepisio, bulod ken tulong iti pangbiag. Dagiti umiso nga ahensia ken employer ti mangpatalged iti kualipikasion, rekord ken maudi a gatad sigun iti opisial a proseso.',
    badge: 'Giya iti Mangmangged ken Benepisio',
    accent: 'Mangmangged ken Benepisio',
    subtitle: 'Ammoen dagiti benepisio, pagpili a bulod, naisina nga EC claim ken karbengan iti trabaho. Ti ahensia ti mangpatalged iti kualipikasion ken maudi a gatad.',
    loading: 'Malukluktan ti naidulin iti device...',
    sessionReadError: 'Saan a maluktan ti naidulin iti device. Mabalin ka pay nga agkuenta. I-print sakbay a pumanaw.',
    sessionSaveError: 'Saan a naidulin iti device. I-print ti worksheet sakbay a pumanaw.',
    bridgeNotice: (source: string) => `Naikabilen ti lokasion ken sektor ti pamilyam manipud iti ${source}. Iti laeng device mo a naidulin daytoy.`,
  },
  en: {
    title: 'Your guide to',
    dismiss: 'Dismiss',
    disclaimer: 'Disclaimer: TulongPH is an independent civic utility and not a government agency. Benefit, loan and livelihood estimates are guidance; the relevant agencies and employers confirm eligibility, records and final amounts through their official processes.',
    badge: 'Worker Benefits Guide',
    accent: 'Workers and Benefits',
    subtitle: 'Explore benefits, loan options, separate EC claims and worker rights. Agencies confirm eligibility and final amounts.',
    loading: 'Loading local session...',
    sessionReadError: 'The saved session could not be opened. You can still use the calculator. Print before leaving.',
    sessionSaveError: 'Could not save to this device. Print the worksheet before leaving.',
    bridgeNotice: (source: string) => `Your family location and sector details were prefilled from ${source}. Shared context stays on this device.`,
  },
};

export default function WorkerPage() {
  const [profile, setProfile] = useState<LocatedWorkerProfile>({ ...defaultWorkerProfile, region: '', hasDisabilityOrDependent: false });
  const [worksheet, setWorksheet] = useState<WorkerWorksheetFields>(defaultWorkerWorksheetFields);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [tab, setTab] = useState('triage');
  const [initialWorksheet, setInitialWorksheet] = useState<WorkerWorksheetSelection>();
  const [language, setLanguage] = useState<Language>('taglish');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<'documentsReadError' | 'familySaveError' | 'documentsSaveError' | 'sessionReadError' | 'sessionSaveError' | ''>('');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [wipeError, setWipeError] = useState('');
  const [writesDisabled, setWritesDisabled] = useState(false);
  const manualWipe = useRef(false);
  const { privacyToast, setPrivacyToast } = useCivicRouteSync(setLanguage, language);
  const [bridgeNotice, setBridgeNotice] = useState(false);
  const [bridgeSource, setBridgeSource] = useState('medical');
  const [activeBridgeOverride, setActiveBridgeOverride] = useState(false);
  const t = translations[language];
  const text = copy[language];
  const bridgeLabel = bridgeSource === 'medical' ? t.navPillarMedical
    : bridgeSource === 'worker' ? t.navPillarWorker : t.navPillarEducation;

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
            if (active) setError('documentsReadError');
            return [];
          }),
          loadLocationData().catch(() => null),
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
          void saveWorkerSession({ ...clean, ...normalizeWorkerWorksheetFields(saved) }).catch(() => setError('familySaveError'));
        }
        if (active && getWipeGeneration() === generation) setLoaded(true);
      } catch {
        if (active) {
          setError('sessionReadError');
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
    if (!loaded || writesDisabled || manualWipe.current || isWipingInProgress() || isWipeFailedFrozen()) return;
    const prev = profile;
    const updated = { ...profile, ...next };
    setProfile(updated);
    void saveWorkerSession({ ...updated, ...worksheet }).catch(() => setError('sessionSaveError'));

    if (!isWipingInProgress() && !isWipeFailedFrozen()) {
      const patch: Partial<SharedFamilyContext> = {};
      if ((updated.province ?? '') !== (prev.province ?? '')) patch.province = updated.province ?? '';
      if ((updated.cityMunicipality ?? '') !== (prev.cityMunicipality ?? '')) patch.cityMunicipality = updated.cityMunicipality ?? '';
      if ((updated.barangay ?? '') !== (prev.barangay ?? '')) patch.barangay = updated.barangay ?? '';
      const prevRegion = prev.region?.trim() || getProvince(prev.province ?? '')?.region || '';
      const nextRegion = updated.region?.trim() || getProvince(updated.province ?? '')?.region || '';
      if (nextRegion !== prevRegion) patch.region = nextRegion;
      if (updated.regionalDailyWage !== prev.regionalDailyWage) patch.regionalDailyWage = updated.regionalDailyWage;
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
    void saveWorkerSession({ ...profile, ...safe }).catch(() => setError('sessionSaveError'));
  }
  function updateDocuments(next: StoredDocument[]) {
    if (!loaded || writesDisabled || manualWipe.current || isWipingInProgress() || isWipeFailedFrozen()) return;
    setDocuments(next);
    void saveDocuments(next).catch(() => setError('documentsSaveError'));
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
    catch { manualWipe.current = false; setWiping(false); setWipeError(t.wipeIncomplete); }
  }
  return <CivicPageShell className="worker-page" navigation={
    <Navbar language={language} onToggleLanguage={() => {
      const next = getNextLanguage(language);
      setLanguage(next);
      localStorage.setItem('tulong_lang', next);
    }} onOpenPrivacyModal={() => setPrivacyOpen(true)} isManualWipePending={() => manualWipe.current} onResetTab={() => handleTabChange('triage')} />
  } footer={<CivicFooter language={language} disclaimer={text.disclaimer} />}
    overlays={<PisonetPrivacyDialog open={privacyOpen} busy={wiping} cancelDisabled={writesDisabled} error={wipeError} language={language} titleId="worker-wipe-title" descriptionId="worker-wipe-desc" confirmAriaLabel={language === 'taglish' ? 'Oo, Burahin Lahat' : undefined} onCancel={() => setPrivacyOpen(false)} onConfirm={wipe} />}>
    {privacyToast && <CivicStatusBanner language={language} onDismiss={() => setPrivacyToast(false)} />}
    {bridgeNotice && <div role="status" className="mb-4 flex min-w-0 flex-col gap-3 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 text-sm text-slate-900 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 break-words">{text.bridgeNotice(bridgeLabel)}</p>
      <button type="button" onClick={() => setBridgeNotice(false)} className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E2DFD6] bg-white px-3 py-2 font-semibold text-slate-800 focus-ring">
        {text.dismiss}<X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>}
    <CivicHeroBanner
      language={language}
      title={text.title}
      accent={text.accent}
      subtitle={text.subtitle}
    />
    <CivicWorkflowTabs
      currentTab={tab}
      onTabChange={handleTabChange}
      language={language}
      readyDocCount={documents.filter((document) => document.isCompliantUnder2MB).length}
    />
    {error && <p role="alert" className="border border-amber-300 bg-amber-50 rounded-xl p-4 print:hidden">{error === 'sessionReadError' || error === 'sessionSaveError' ? text[error] : t[error]}</p>}
    {!loaded ? <p role="status" className="min-h-[1400px]">{text.loading}</p> : writesDisabled ? <p role="status">{t.savingPaused}</p> : tab === 'triage' ? <div id="worker-wizard" tabIndex={-1} className="scroll-mt-40 outline-none"><WorkerWizard language={language} profile={profile} onChange={update} onOpenPrintWorksheet={openPrintWorksheet} hydrated={loaded} stepOverride={activeBridgeOverride ? 1 : undefined} onClearBridgeOverride={() => setActiveBridgeOverride(false)} writesBlocked={writesDisabled} worksheet={worksheet} onWorksheetChange={updateWorksheet} /></div> : tab === 'print_forms' ? <WorkerPrintView initialWorksheet={initialWorksheet} profile={profile} language={language} worksheet={worksheet} onWorksheetChange={updateWorksheet} documents={documents} onUpdateDocuments={updateDocuments} /> : <WorkerDirectoryView language={language} region={profile.region} province={profile.province} />}
  </CivicPageShell>;
}
