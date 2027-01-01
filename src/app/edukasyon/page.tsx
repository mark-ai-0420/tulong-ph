'use client';

import { useCivicRouteSync } from '@/components/shared/useCivicRouteSync';
import { lazyOnDemand } from '@/components/shared/lazyOnDemand';

import { useEffect, useRef, useState } from 'react';
// Print and directory tabs load on demand; the wizard is the initial view.
const EducationPrintView = lazyOnDemand(() => import('@/components/education/EducationPrintView').then((m) => m.EducationPrintView));
const EducationDirectoryView = lazyOnDemand(() => import('@/components/education/EducationDirectoryView').then((m) => m.EducationDirectoryView));
import { X } from 'lucide-react';
import { CivicPageShell } from '@/components/shared/CivicPageShell';
import { CivicFooter } from '@/components/shared/CivicFooter';
import { PisonetPrivacyDialog } from '@/components/shared/PisonetPrivacyDialog';
import { CivicStatusBanner } from '@/components/shared/CivicStatusBanner';
import { CivicHeroBanner } from '@/components/shared/CivicHeroBanner';
import { CivicWorkflowTabs } from '@/components/shared/CivicWorkflowTabs';
import { Navbar } from '@/components/Navbar';
import { EducationWizard } from '@/components/education/EducationWizard';
import type { EducationWorksheetSelection } from '@/lib/pdfGenerator';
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
  loadLocationData,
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
import { getNextLanguage, translations } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';

type LocatedEducationProfile = StudentEducationProfile & { province?: string; barangay?: string };
function normalizeLocatedProfile(value: unknown): LocatedEducationProfile {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return { ...normalizeEducationProfile(value),
    province: typeof record.province === 'string' ? record.province.slice(0, 150) : '',
    barangay: typeof record.barangay === 'string' ? record.barangay.slice(0, 150) : '',
  };
}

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
    disclaimer: 'Disclaimer: Ang TulongPH ay isang independiyenteng civic utility at hindi ahensya ng gobyerno. Gabay lamang ang tuition relief, scholarship at allowance estimates; ang kaukulang ahensya at paaralan ang nagpapatunay ng eligibility, pondo at final award alinsunod sa kanilang opisyal na proseso.',
    badge: 'Gabay sa Edukasyon at Scholarship',
    accent: 'Edukasyon at Scholarship',
    subtitle: 'Alamin ang posibleng tuition relief, scholarship at dagdag na tulong. Ahensya at paaralan ang magkukumpirma ng eligibility at pondo.',
    loading: 'Binabasa ang local session...',
    sessionReadError: 'Hindi mabasa ang saved session. Maaari kang magpatuloy; bagong edits lang ang ise-save.',
    sessionSaveError: 'Hindi na-save sa device ang huling edit. Panatilihing bukas ang page o i-print muna ang packet.',
    bridgeNotice: (source: string) => `Na-prefill ang lokasyon at sektor ng iyong pamilya mula sa ${source}. Nasa device lang ang shared context.`,
  },
  cebuano: {
    title: 'Giya sa',
    dismiss: 'Isira',
    disclaimer: 'Pahimangno: Ang TulongPH usa ka independente nga gamit para sa publiko ug dili ahensiya sa gobyerno. Giya ra ang banabana sa tabang sa matrikula, scholarship ug allowance. Ang angay nga ahensiya ug eskwelahan ang mokumpirma sa kwalipikasyon, pondo ug katapusang ihatag subay sa opisyal nilang proseso.',
    badge: 'Giya sa Edukasyon ug Scholarship',
    accent: 'Edukasyon ug Scholarship',
    subtitle: 'Tan-awa ang posibleng tabang sa matrikula, scholarship ug dugang suporta. Ang ahensiya ug eskwelahan ang mokumpirma sa kwalipikasyon ug pondo.',
    loading: 'Gibasa ang natipig sa aparato...',
    sessionReadError: 'Dili mabasa ang natipig nga sesyon. Makapadayon ka. Ang bag-ong mga kausaban ra ang matipig.',
    sessionSaveError: 'Wala matipig sa aparato ang kataposang kausaban. Pabiling abli ang panid o i-print una ang mga papel.',
    bridgeNotice: (source: string) => `Gipuno daan ang lokasyon ug sektor sa imong pamilya gikan sa ${source}. Sa aparato ra kini gitipigan.`,
  },
  hil: {
    title: 'Giya sa',
    dismiss: 'Isira',
    disclaimer: 'Pahibalo: Ang TulongPH isa ka independente nga gamit para sa publiko kag indi ahensya sang gobyerno. Giya lang ang ginabanta nga bulig sa matrikula, scholarship kag allowance. Ang nagakaigo nga ahensya kag eskwelahan ang nagapamatuod sang kwalipikasyon, pondo kag katapusan nga ihatag suno sa ila opisyal nga proseso.',
    badge: 'Giya sa Edukasyon kag Scholarship',
    accent: 'Edukasyon kag Scholarship',
    subtitle: 'Hibalua ang posible nga bulig sa matrikula, scholarship kag dugang pa nga suporta. Ang ahensya kag eskwelahan ang magakumpirma sang kwalipikasyon kag pondo.',
    loading: 'Ginabasa ang natago sa aparato...',
    sessionReadError: 'Indi mabasa ang natago nga sesyon. Makapadayon ka. Ang bag-o lang nga mga pagbag-o ang matago.',
    sessionSaveError: 'Wala natago sa aparato ang ulihi nga pagbag-o. Bayai nga bukas ang pahina ukon i-print anay ang mga papeles.',
    bridgeNotice: (source: string) => `Ginpuno na ang lokasyon kag sektor sang imo pamilya halin sa ${source}. Sa sini lang nga aparato ini ginatago.`,
  },
  war: {
    title: 'Giya ha',
    dismiss: 'Isara',
    disclaimer: 'Pahibaro: An TulongPH usa nga independente nga garamiton para ha publiko. Diri ini ahensya han gobyerno. Giya la an banabana han bulig ha matrikula, iskolarship ngan alawans. An ahensya ngan eskwelahan an magkukompirma han kwalipikasyon, pondo ngan pinal nga bulig nga maihahatag sumala han ira opisyal nga proseso.',
    badge: 'Giya ha Edukasyon ngan Iskolarship',
    accent: 'Edukasyon ngan Iskolarship',
    subtitle: 'Hibaroi an posible nga bulig ha matrikula, iskolarship ngan iba pa nga suporta. An ahensya ngan eskwelahan an magkukompirma han kwalipikasyon ngan pondo.',
    loading: 'Ginbabasa an natipig ha aparato...',
    sessionReadError: 'Diri mabasa an natipig ha aparato. Puydi ka magpadayon. An bag-o la nga mga pagbag-o an matitipig.',
    sessionSaveError: 'Waray matipig ha aparato an kataposan nga pagbag-o. Pabay-i nga abrido ini nga pahina o i-print anay an mga papeles.',
    bridgeNotice: (source: string) => `Gin-unhan na pagbutang an lokasyon ngan sektor han imo pamilya tikang ha ${source}. Dinhi la ha aparato natitipig ini.`,
  },
  ilocano: {
    title: 'Giya iti',
    dismiss: 'Irikep',
    disclaimer: 'Pakaammo: Ti TulongPH ket nawaya a ramit para iti publiko ken saan nga ahensia ti gobyerno. Giya laeng ti pattapatta a tulong iti matrikula, scholarship ken allowance. Dagiti umiso nga ahensia ken eskuelaan ti mangpatalged iti kualipikasion, pondo ken maudi a maipaay sigun iti opisial a proseso.',
    badge: 'Giya iti Edukasion ken Scholarship',
    accent: 'Edukasion ken Scholarship',
    subtitle: 'Ammoen ti mabalin a tulong iti matrikula, scholarship ken nayon a suporta. Dagiti ahensia ken eskuelaan ti mangpatalged iti kualipikasion ken pondo.',
    loading: 'Mabasbasa ti naidulin iti device...',
    sessionReadError: 'Saan a mabasa ti naidulin a sesion. Mabalinmo nga ituloy. Dagiti baro laeng a panagbalbaliw ti maidulin.',
    sessionSaveError: 'Saan a naidulin iti device ti kaudian a panagbalbaliw. Bay-am a silulukat ti panid wenno i-print nga umuna dagiti papel.',
    bridgeNotice: (source: string) => `Naikabilen ti lokasion ken sektor ti pamilyam manipud iti ${source}. Iti laeng device mo a naidulin daytoy.`,
  },
  en: {
    title: 'Your guide to',
    dismiss: 'Dismiss',
    disclaimer: 'Disclaimer: TulongPH is an independent civic utility and not a government agency. Tuition relief, scholarship and allowance estimates are guidance; the relevant agencies and schools confirm eligibility, funding and final awards through their official processes.',
    badge: 'Education and Scholarship Guide',
    accent: 'Education and Scholarships',
    subtitle: 'Explore possible tuition relief, scholarships and additional support. Agencies and schools confirm eligibility and funding.',
    loading: 'Loading local session...',
    sessionReadError: 'The saved session could not be read. You can continue. Only new edits will be saved.',
    sessionSaveError: 'The last edit could not be saved to this device. Keep this page open or print the packet first.',
    bridgeNotice: (source: string) => `Your family location and sector details were prefilled from ${source}. Shared context stays on this device.`,
  },
};

export default function EducationPage() {
  const [profile, setProfile] = useState<LocatedEducationProfile>(defaultEducationProfile);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<'documentsReadError' | 'familySaveError' | 'documentsSaveError' | 'sessionReadError' | 'sessionSaveError' | ''>('');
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
  const t = translations[language];
  const text = copy[language];
  const bridgeLabel = bridgeSource === 'medical' ? t.navPillarMedical
    : bridgeSource === 'worker' ? t.navPillarWorker : t.navPillarEducation;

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
            if (active) setError('sessionReadError');
            return null;
          }),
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
            void saveEducationSession(next).catch(() => setError('familySaveError'));
          }
        }
        setProfile(next);
        setLoaded(true);
      } catch {
        if (active) {
          setError('sessionReadError');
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
    saveEducationSession(safe).then(() => setError('')).catch(() => setError('sessionSaveError'));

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
    saveDocuments(next).catch(() => setError('documentsSaveError'));
  }

  async function wipe() {
    if (manualWipe.current) return;
    manualWipe.current = true;
    setWiping(true); setWipeError(''); setWritesDisabled(true);
    setDocuments([]);
    setLanguage('taglish');
    try { await clearAllUserData(); }
    catch { manualWipe.current = false; setWiping(false); setWipeError(t.wipeIncomplete); }
  }

  return <CivicPageShell className="education-page" navigation={
    <Navbar language={language} onToggleLanguage={() => {
      const next = getNextLanguage(language);
      setLanguage(next);
      localStorage.setItem('tulong_lang', next);
    }} onOpenPrivacyModal={() => setPrivacyOpen(true)} isManualWipePending={() => manualWipe.current} onResetTab={() => handleTabChange('triage')} />
  } footer={<CivicFooter language={language} disclaimer={text.disclaimer} />}
    overlays={<PisonetPrivacyDialog open={privacyOpen} busy={wiping} cancelDisabled={writesDisabled} error={wipeError} language={language} titleId="education-wipe-title" descriptionId="education-wipe-desc" onCancel={() => setPrivacyOpen(false)} onConfirm={wipe} />}>
    {privacyToast && <CivicStatusBanner language={language} onDismiss={() => setPrivacyToast(false)} />}
    {bridgeNotice && <div role="status" className="mb-4 flex min-w-0 flex-col gap-3 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 text-sm text-slate-900 sm:flex-row sm:items-center sm:justify-between">
      <p className="min-w-0 break-words">{text.bridgeNotice(bridgeLabel)}</p>
      <button type="button" onClick={() => setBridgeNotice(false)} className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E2DFD6] bg-white px-3 py-2 font-semibold text-slate-800 focus-ring">
        {text.dismiss}<X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>}
    {error && <p role="alert" className="print:hidden rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{error === 'sessionReadError' || error === 'sessionSaveError' ? text[error] : t[error]}</p>}
    <CivicHeroBanner
      language={language}
      title={text.title}
      accent={text.accent}
      subtitle={text.subtitle}
    />
    <CivicWorkflowTabs
      currentTab={currentTab}
      onTabChange={handleTabChange}
      language={language}
      readyDocCount={documents.filter((document) => document.isCompliantUnder2MB).length}
    />
    {!loaded ? <p role="status" className="min-h-[1400px] text-sm">{text.loading}</p>
      : writesDisabled ? <p role="status" className="text-sm">{t.savingPaused}</p>
      : currentTab === 'print_forms' ? <EducationPrintView profile={profile} onChange={update} language={language} documents={documents} onUpdateDocuments={updateDocuments} initialWorksheet={initialWorksheet} focusOnMount={initialWorksheet !== undefined} />
      : currentTab === 'directory' ? <EducationDirectoryView language={language} />
      : <div id="education-wizard" tabIndex={-1} className="scroll-mt-40 outline-none"><EducationWizard profile={profile} onChange={update} onPrint={() => handleTabChange('print_forms')} onOpenPrintWorksheet={(worksheet) => handleTabChange('print_forms', worksheet)} hydrated={loaded} stepOverride={activeBridgeOverride ? 1 : undefined} onClearBridgeOverride={() => setActiveBridgeOverride(false)} writesBlocked={writesDisabled} language={language} /></div>}
  </CivicPageShell>;
}
