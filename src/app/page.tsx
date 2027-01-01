'use client';

import type { MedicalPrintableForm } from '@/components/PrintFormsView';

import { useCivicRouteSync } from '@/components/shared/useCivicRouteSync';
import { lazyOnDemand } from '@/components/shared/lazyOnDemand';

import React, { useState, useEffect, useRef } from 'react';
// Secondary tabs load on demand so the initial medical wizard
// does not pay for the print, directory and infographic code.
const PrintFormsView = lazyOnDemand(() => import('@/components/PrintFormsView').then((m) => m.PrintFormsView));
const DirectoryView = lazyOnDemand(() => import('@/components/DirectoryView').then((m) => m.DirectoryView));
import { CivicPageShell } from '@/components/shared/CivicPageShell';
import { CivicDialog } from '@/components/shared/CivicDialog';
import { CivicFooter } from '@/components/shared/CivicFooter';
import { PisonetPrivacyDialog } from '@/components/shared/PisonetPrivacyDialog';
import { CivicStatusBanner } from '@/components/shared/CivicStatusBanner';
import { CivicHeroBanner } from '@/components/shared/CivicHeroBanner';
import { CivicWorkflowTabs } from '@/components/shared/CivicWorkflowTabs';
import { Navbar } from '@/components/Navbar';
import { TriageWizard } from '@/components/TriageWizard';
import { StackingInfographic } from '@/components/StackingInfographic';
import {
  PatientProfile,
  RepresentativeProfile,
  MedicalCase,
  StoredDocument,
  ApplicationRecord,
} from '@/types/assistance';
import {
  loadPatientProfile,
  savePatientProfile,
  loadRepresentativeProfile,
  saveRepresentativeProfile,
  loadMedicalCase,
  saveMedicalCase,
  loadDocuments,
  saveDocuments,
  loadApplications,
  saveApplications,
  clearAllUserData,
  ensureReadyForStorage,
  getWipeGeneration,
  isWipeFailedFrozen,
  isWipingInProgress,
  applySharedFamilyContextToPatient,
  loadLocationData,
  defaultPatientProfile,
  defaultRepresentativeProfile,
  defaultMedicalCase,
  loadSharedFamilyContext,
  saveSharedFamilyContext,
  type SharedFamilyContext,
} from '@/lib/storage';
import {
  clearRouteMemory,
  loadRouteTab,
  saveRouteTab,
  type PillarRouteTab,
} from '@/lib/routeMemory';
import { resolveLocationMetadata } from '@/lib/data/phLocations';
import { getNextLanguage, Language, translations } from '@/lib/i18n';
import { X, Layers } from 'lucide-react';

const copy: Record<Language, {
  disclaimer: string;
  infographic: string;
  infographicIntro: string;
  restorePaused: string;
  bridgeNotice: string;
  title: string;
  accent: string;
  start: string;
}> = {
  taglish: {
    disclaimer: 'Disclaimer: Ang TulongPH ay isang independiyenteng civic utility at hindi ahensya ng gobyerno. Ang tulong pinansyal at mga Guarantee Letter ay eksklusibong ipinagkakaloob ng mga opisyal na hospital social workers (MSWD), DOH, DSWD, PCSO, at Senado alinsunod sa kanilang opisyal na proseso.',
    infographic: '5-Hakbang Aid Infographic',
    infographicIntro: 'Independiyenteng gabay ng TulongPH sa karaniwang sinusunod ng billing at MSWD ng ospital, depende sa pagsusuri ng inyong kaso.',
    restorePaused: 'Nakahinto muna ang pag-save habang nire-restore ang backup.',
    bridgeNotice: 'Na-load mula sa family context ang lokasyon at detalye ng sektor. Pakisuri bago magpatuloy.',
    title: 'Huwag mawalan ng pag-asa.',
    accent: 'May tulong ang gobyerno.',
    start: 'Simulan ang Pagtutuos',
  },
  cebuano: {
    disclaimer: 'Pahimangno: Ang TulongPH usa ka independente nga gamit para sa publiko ug dili ahensiya sa gobyerno. Ang opisyal nga hospital social workers (MSWD), DOH, DSWD, PCSO ug Senado ra ang motimbang ug mohatag og pinansiyal nga tabang ug mga Guarantee Letter subay sa ilang proseso.',
    infographic: 'Lima ka Lakang sa Pagpangayo og Tabang',
    infographicIntro: 'Independiyenteng giya sa TulongPH sa kasagarang han-ay nga gisunod sa billing ug MSWD sa ospital, depende sa pagsusi sa inyong kaso.',
    restorePaused: 'Gipahunong una ang pagtipig samtang gibalik ang backup.',
    bridgeNotice: 'Gikuha sa rekord sa pamilya ang lokasyon ug detalye sa sektor. Palihog susiha sa dili pa mopadayon.',
    title: 'Ayaw kawad-i og paglaom.',
    accent: 'Adunay tabang gikan sa gobyerno.',
    start: 'Sugdi ang Pagkuwenta',
  },
  hil: {
    disclaimer: 'Pahibalo: Ang TulongPH isa ka independente nga gamit para sa publiko kag indi ahensya sang gobyerno. Ang opisyal nga hospital social workers (MSWD), DOH, DSWD, PCSO kag Senado lang ang nagasusi kag nagahatag sang pinansyal nga bulig kag mga Guarantee Letter suno sa ila opisyal nga proseso.',
    infographic: 'Lima ka Tikang sa Pagpangayo sang Bulig',
    infographicIntro: 'Independiyente nga giya sang TulongPH sa masami nga ginasunod sang billing kag MSWD sang ospital, depende sa pag-usisa sang inyo kaso.',
    restorePaused: 'Ginapundo anay ang pagtipig samtang ginabalik ang backup.',
    bridgeNotice: 'Ginkuha sa rekord sang pamilya ang lokasyon kag mga detalye sang sektor. Palihog usisaa antes magpadayon.',
    title: 'Indi madulaan sang paglaum.',
    accent: 'May bulig halin sa gobyerno.',
    start: 'Sugdi ang Pagkwenta',
  },
  war: {
    disclaimer: 'Pahibaro: An TulongPH usa nga independyente nga gamit para ha publiko ngan diri ahensya han gobyerno. An mga opisyal nga social worker han ospital (MSWD), DOH, DSWD, PCSO ngan Senado la an nagsususi ngan naghahatag hin pinansyal nga bulig ngan Guarantee Letter sumala han ira proseso.',
    infographic: 'Lima nga Lakang ha Paghangyo hin Bulig',
    infographicIntro: 'Independyente nga giya han TulongPH ha kasagaran nga ginsusunod han billing ngan MSWD han ospital, depende ha pagsusi han iyo kaso.',
    restorePaused: 'Ginpaundang anay an pagtipig samtang iginbabalik an backup.',
    bridgeNotice: 'Ginkuha ha rekord han pamilya an lokasyon ngan mga detalye han sektor. Alayon, usisaha antes magpadayon.',
    title: 'Ayaw kawad-i hin paglaom.',
    accent: 'May bulig tikang ha gobyerno.',
    start: 'Tikangi an Pagkwenta',
  },
  ilocano: {
    disclaimer: 'Pakaammo: Ti TulongPH ket nawaya a ramit para iti publiko ken saan nga ahensia ti gobyerno. Dagiti opisial a hospital social worker (MSWD), DOH, DSWD, PCSO ken Senado laeng ti mangamiris ken mangted iti pinansial a tulong ken Guarantee Letter sigun iti opisial a proseso.',
    infographic: 'Lima nga Addang iti Panagkiddaw iti Tulong',
    infographicIntro: 'Nawaya a giya ti TulongPH iti gagangay a suroten ti billing ken MSWD ti ospital, depende iti panagsukimat iti kasoyo.',
    restorePaused: 'Naisardeng ti panagidulin bayat a maisubli ti backup.',
    bridgeNotice: 'Naala iti rekord ti pamilya ti lokasion ken detalye ti sektor. Pangngaasi a kitaen sakbay nga itultuloy.',
    title: 'Dika maawanan iti namnama.',
    accent: 'Adda tulong ti gobyerno.',
    start: 'Rugian ti Panagkuenta',
  },
  en: {
    disclaimer: 'Disclaimer: TulongPH is an independent civic utility and not a government agency. Financial aid and Guarantee Letters are evaluated and granted exclusively by official hospital social workers (MSWD), DOH, DSWD, PCSO, and the Senate.',
    infographic: '5-Step Aid Infographic',
    infographicIntro: 'An independent TulongPH guide to the sequence hospital billing and MSWD desks commonly follow, subject to assessment of your case.',
    restorePaused: 'Saving is paused while a backup is being restored.',
    bridgeNotice: 'Location and sector details were loaded from family context. Please review them before continuing.',
    title: 'Never face a medical crisis alone.',
    accent: 'Government aid is available.',
    start: 'Start Triage',
  },
};

export default function Home() {
  const [language, setLanguage] = useState<Language>('taglish');
  const t = translations[language];
  const text = copy[language];
  const [currentTab, setCurrentTab] = useState<string>('triage');
  const [initialPrintForm, setInitialPrintForm] = useState<MedicalPrintableForm>();
  const [isPrivacyModalOpen, setIsPrivacyModalOpen] = useState(false);
  const [isInfographicModalOpen, setIsInfographicModalOpen] = useState(false);
  const { privacyToast, setPrivacyToast } = useCivicRouteSync(setLanguage, language);
  const [bridgeNotice, setBridgeNotice] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [wipeError, setWipeError] = useState('');
  const [writesFrozen, setWritesFrozen] = useState(false);
  const [backupRestorePending, setBackupRestorePending] = useState(false);
  const manualWipe = useRef(false);
  const writesDisabled = useRef(false);





  // Domain State
  const [patient, setPatient] = useState<PatientProfile>(defaultPatientProfile);
  const [representative, setRepresentative] = useState<RepresentativeProfile>(
    defaultRepresentativeProfile
  );
  const [medicalCase, setMedicalCase] = useState<MedicalCase>(defaultMedicalCase);
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [activeBridgeOverride, setActiveBridgeOverride] = useState(false);

  useEffect(() => {
    const handleCleared = () => {
      clearRouteMemory();
      setActiveBridgeOverride(false);
      setCurrentTab('triage');
      writesDisabled.current = true;
    };
    const clearPrintHandoff = () => setInitialPrintForm(undefined);
    window.addEventListener('tulongph-data-cleared', handleCleared);
    window.addEventListener('tulongph-data-cleared', clearPrintHandoff);
    window.addEventListener('tulongph-wipe-state-changed', clearPrintHandoff);
    return () => {
      window.removeEventListener('tulongph-data-cleared', handleCleared);
      window.removeEventListener('tulongph-data-cleared', clearPrintHandoff);
      window.removeEventListener('tulongph-wipe-state-changed', clearPrintHandoff);
    };
  }, []);

  useEffect(() => {
    const pauseWrites = () => {
      writesDisabled.current = true;
      setBackupRestorePending(true);
    };
    const resumeWrites = () => {
      if (manualWipe.current) return;
      writesDisabled.current = false;
      setBackupRestorePending(false);
    };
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

  // Load from IndexedDB on initial mount
  useEffect(() => {
    let active = true;
    async function initData(attempt = 0) {
      try {
        await ensureReadyForStorage();
        if (!active) return;
        const bridgeRequested = new URLSearchParams(window.location.search).get('bridge') === '1';
        if (bridgeRequested) {
          setActiveBridgeOverride(true);
          setCurrentTab('triage');
        } else {
          setCurrentTab(loadRouteTab('medical'));
        }
        const generation = getWipeGeneration();
        const [savedP, savedR, savedC, savedDocs, savedApps, shared] = await Promise.all([
          loadPatientProfile(),
          loadRepresentativeProfile(),
          loadMedicalCase(),
          loadDocuments(),
          loadApplications(),
          loadSharedFamilyContext().catch(() => null),
          loadLocationData().catch(() => null),
        ]);
        if (!active) return;
        if (getWipeGeneration() !== generation) {
          if (attempt === 0 && !isWipingInProgress() && !isWipeFailedFrozen()) {
            await initData(1);
          }
          return;
        }
        const loadedPatient = shared ? applySharedFamilyContextToPatient(savedP, shared) : savedP;
        const now = new Date();
        const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        setPatient(loadedPatient);
        setRepresentative(savedR);
        setMedicalCase(savedC.dateAdmitted ? savedC : { ...savedC, dateAdmitted: localToday });
        setDocuments(savedDocs);
        setApplications(savedApps);
        const fromAnotherPillar = shared?.sourcePillar === 'education' || shared?.sourcePillar === 'worker';
        const changedByShared = fromAnotherPillar && JSON.stringify(loadedPatient) !== JSON.stringify(savedP);
        if (changedByShared) {
          setBridgeNotice(true);
          await savePatientProfile(loadedPatient);
        }
        if (active && getWipeGeneration() === generation) setIsLoaded(true);
      } catch (err) {
        if (process.env.NODE_ENV !== 'production') {
          console.error('Failed to load local state', err);
        }
        if (active) setIsLoaded(true);
      }
    }
    initData();
    return () => { active = false; };
  }, []);

  const handleTabChange = (nextTab: string, initialForm?: MedicalPrintableForm) => {
    const validTab: PillarRouteTab = nextTab === 'print_forms' || nextTab === 'directory' ? nextTab : 'triage';
    setInitialPrintForm(validTab === 'print_forms' ? initialForm : undefined);
    setCurrentTab(validTab);
    if (!writesDisabled.current && !backupRestorePending && !isWipingInProgress() && !isWipeFailedFrozen()) {
      saveRouteTab('medical', validTab);
    }
  };

  // Handlers with persistent sync
  const handleUpdatePatient = (p: PatientProfile) => {
    if (writesDisabled.current) return;
    const prev = patient;
    setPatient(p);
    savePatientProfile(p);

    if (isLoaded && !backupRestorePending && !isWipingInProgress() && !isWipeFailedFrozen()) {
      const patch: Partial<SharedFamilyContext> = {};
      if (p.address.province !== prev.address.province) patch.province = p.address.province;
      if (p.address.cityMunicipality !== prev.address.cityMunicipality) patch.cityMunicipality = p.address.cityMunicipality;
      if (p.address.barangay !== prev.address.barangay) patch.barangay = p.address.barangay;
      if (p.address.region !== prev.address.region) patch.region = p.address.region;
      if (p.address.province && p.address.cityMunicipality && (patch.province !== undefined || patch.cityMunicipality !== undefined)) {
        const meta = resolveLocationMetadata(p.address.province, p.address.cityMunicipality);
        patch.locationTier = meta.locationTier;
        patch.regionalDailyWage = meta.regionalDailyWage;
      }
      if (p.is4PsBeneficiary !== prev.is4PsBeneficiary) patch.is4Ps = Boolean(p.is4PsBeneficiary);
      if (p.isPWD !== prev.isPWD) patch.isPWD = Boolean(p.isPWD);
      if (p.isOFWOrDependent !== prev.isOFWOrDependent) patch.isOFW = Boolean(p.isOFWOrDependent);
      if (p.isSoloParent !== prev.isSoloParent) patch.isSoloParent = Boolean(p.isSoloParent);
      if (p.isSeniorCitizen !== prev.isSeniorCitizen) patch.isSeniorCitizen = Boolean(p.isSeniorCitizen);
      if (p.monthlyHouseholdIncome !== prev.monthlyHouseholdIncome && p.monthlyHouseholdIncome !== undefined) {
        patch.monthlyIncome = p.monthlyHouseholdIncome;
      }
      if (Object.keys(patch).length > 0) {
        patch.sourcePillar = 'medical';
        const needsParentGuard = patch.province === undefined && (
          patch.cityMunicipality !== undefined
          || patch.barangay !== undefined
          || patch.region !== undefined
          || patch.locationTier !== undefined
          || patch.regionalDailyWage !== undefined
        );
        void saveSharedFamilyContext(
          patch,
          undefined,
          needsParentGuard ? { expectedParent: { province: p.address.province, cityMunicipality: p.address.cityMunicipality } } : undefined
        );
      }
    }
  };

  const handleUpdateRepresentative = (r: RepresentativeProfile) => {
    if (writesDisabled.current) return;
    setRepresentative(r);
    saveRepresentativeProfile(r);
  };

  const handleUpdateMedicalCase = (c: MedicalCase) => {
    if (writesDisabled.current) return;
    setMedicalCase(c);
    saveMedicalCase(c);
  };

  const handleUpdateDocuments = (docs: StoredDocument[]) => {
    if (writesDisabled.current) return;
    setDocuments(docs);
    saveDocuments(docs);
  };

  const handleSaveApplications = (apps: ApplicationRecord[]) => {
    if (writesDisabled.current) return;
    setApplications(apps);
    saveApplications(apps);
  };

  const handleToggleLanguage = () => {
    const nextLang = getNextLanguage(language);
    setLanguage(nextLang);
    localStorage.setItem('tulong_lang', nextLang);
  };

  const handleConfirmWipeData = async () => {
    if (manualWipe.current) return;
    manualWipe.current = true;
    writesDisabled.current = true;
    setWritesFrozen(true);
    setWiping(true);
    setWipeError('');
    setLanguage('taglish');
    try {
      // 1. Revoke all active document blob URLs to purge in-memory scans
      documents.forEach((d) => {
        if (d.dataUrl?.startsWith('blob:')) {
          try {
            URL.revokeObjectURL(d.dataUrl);
          } catch {
            // ignore
          }
        }
      });

      // 2. Purge storage layers and tracked print artifacts
      await clearAllUserData();

      // Navbar owns the successful full reload and the generic notice fragment.
    } catch {
      manualWipe.current = false;
      setWiping(false);
      setWipeError(t.wipeIncomplete);
    }
  };

  const readyDocsCount = documents.filter((d) => d.isCompliantUnder2MB).length;

  return (
    <CivicPageShell navigation={<Navbar
        language={language}
        onToggleLanguage={handleToggleLanguage}
        onOpenPrivacyModal={() => setIsPrivacyModalOpen(true)}
        isManualWipePending={() => manualWipe.current}
        onResetTab={() => handleTabChange('triage')}
      />} footer={<CivicFooter language={language}
        disclaimer={text.disclaimer}
      />} overlays={<>
        <PisonetPrivacyDialog open={isPrivacyModalOpen} busy={wiping} cancelDisabled={writesFrozen} error={wipeError} language={language}
          titleId="privacy-modal-title" descriptionId="privacy-modal-desc"
          onCancel={() => setIsPrivacyModalOpen(false)} onConfirm={handleConfirmWipeData} />
      {/* 5-Step Aid Stacking Infographic Modal */}
      <CivicDialog
        open={isInfographicModalOpen}
        onClose={() => setIsInfographicModalOpen(false)}
        titleId="infographic-modal-title"
        descriptionId="infographic-modal-desc"
        className="fixed inset-0 m-auto w-[calc(100%_-_24px)] max-w-4xl max-h-[90dvh] rounded-2xl border border-[#E2DFD6] bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/70 overflow-hidden"
      >
        <div className="flex flex-col max-h-[90dvh]">
          <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#E2DFD6] bg-[#FAF9F5]">
            <div>
              <h2 id="infographic-modal-title" className="text-base sm:text-lg font-bold text-slate-900">
                {text.infographic}
              </h2>
              <p id="infographic-modal-desc" className="text-xs text-slate-600">
                {text.infographicIntro}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsInfographicModalOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-stone-200 text-slate-600 transition-colors focus-ring cursor-pointer"
              aria-label={t.closeLabel}
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
            <StackingInfographic
              language={language}
              onSelectTab={(tab) => {
                setIsInfographicModalOpen(false);
                handleTabChange(tab);
              }}
            />
          </div>

          <div className="p-3 sm:p-4 border-t border-[#E2DFD6] bg-[#FAF9F5] flex justify-end">
            <button
              type="button"
              onClick={() => setIsInfographicModalOpen(false)}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs transition-colors focus-ring cursor-pointer"
            >
              {t.closeLabel}
            </button>
          </div>
        </div>
      </CivicDialog>
      </>}>
      {privacyToast && <CivicStatusBanner language={language} onDismiss={() => setPrivacyToast(false)} />}
      {backupRestorePending && <p role="status" className="mb-4 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-4 text-sm text-slate-900">
        {text.restorePaused}
      </p>}
      {bridgeNotice && <div role="status" className="mb-4 flex items-center gap-3 rounded-2xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] px-4 py-3 text-sm text-slate-900">
        <p className="flex-1">{text.bridgeNotice}</p>
        <button type="button" onClick={() => setBridgeNotice(false)} aria-label={t.dismissNotice} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl hover:bg-white focus-ring">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>}
      <CivicHeroBanner
        language={language}
        title={text.title}
        accent={text.accent}
        subtitle={t.appSubtitle}
        inlineActionIcon={Layers}
        inlineActionLabel={text.infographic}
        onInlineAction={() => setIsInfographicModalOpen(true)}
      />
      <CivicWorkflowTabs
        currentTab={currentTab}
        onTabChange={handleTabChange}
        language={language}
        readyDocCount={readyDocsCount}
      />

        {/* View Switcher Container hosting the 3 consolidated tabs */}
        <div
          id={currentTab === 'triage' ? 'triage-wizard-root' : undefined}
          tabIndex={-1}
          className="scroll-mt-40 outline-none focus:outline-none"
        >
          {currentTab === 'triage' && (
            <TriageWizard
              patient={patient}
              representative={representative}
              medicalCase={medicalCase}
              documents={documents}
              applications={applications}
              onSaveApplications={handleSaveApplications}
              onUpdatePatient={handleUpdatePatient}
              onUpdateRepresentative={handleUpdateRepresentative}
              onUpdateMedicalCase={handleUpdateMedicalCase}
              onNavigateToTab={(tab) => {
                if (tab === 'vault') handleTabChange('print_forms');
                else if (tab === 'malasakit' || tab === 'senate' || tab === 'pcso') handleTabChange('directory');
                else handleTabChange(tab);
              }}
              hydrated={isLoaded}
              stepOverride={activeBridgeOverride ? 1 : undefined}
              onClearBridgeOverride={() => setActiveBridgeOverride(false)}
              writesBlocked={writesFrozen || backupRestorePending}
              onOpenPrintForm={(form) => handleTabChange('print_forms', form)}
              language={language}
            />
          )}

          {(currentTab === 'print_forms' || currentTab === 'vault') && (
            <PrintFormsView
              patient={patient}
              representative={representative}
              medicalCase={medicalCase}
              documents={documents}
              onUpdatePatient={handleUpdatePatient}
              onUpdateMedicalCase={handleUpdateMedicalCase}
              onUpdateDocuments={handleUpdateDocuments}
              applications={applications}
              onSaveApplications={handleSaveApplications}
              initialForm={initialPrintForm}
              focusOnMount={initialPrintForm !== undefined}
              language={language}
            />
          )}

          {(currentTab === 'directory' || currentTab === 'malasakit' || currentTab === 'senate' || currentTab === 'pcso') && (
            <DirectoryView language={language} />
          )}
        </div>
    </CivicPageShell>
  );
}
