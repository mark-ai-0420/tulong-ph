'use client';

import { ArrowLeft, ArrowRight, Search, GraduationCap, CheckCircle2 } from 'lucide-react';
import { PlainLanguageGlossaryCard, QuickStartActionCard } from '@/components/shared/PlainLanguageGuide';
import { civicCard, civicLabel, civicInput, civicPrimary, civicSecondary, civicPill, civicSelectedPill } from '@/components/shared/civicStyles';

import { useEffect, useRef, useState } from 'react';
import { WizardStepper } from '@/components/shared/WizardStepper';
import { loadRouteStep, saveRouteStep, type PillarWizardStep } from '@/lib/routeMemory';
import { LocationHierarchyFields } from '@/components/shared/LocationHierarchyFields';
import { EducationSchoolAutocomplete } from './EducationSchoolAutocomplete';
import { EducationCourseAutocomplete } from './EducationCourseAutocomplete';
import { ScholarshipCalendarCard } from './ScholarshipCalendarCard';
import { GWATrackerCard } from './GWATrackerCard';
import { LGUScholarshipDirectoryCard } from './LGUScholarshipDirectoryCard';
import { FirstTimeJobseekerCard } from './FirstTimeJobseekerCard';
import { LiveReliefBreakdownBox, ActionRoadmapStepCard, PrintablePacketCallout } from '@/components/shared/CivicStepCards';
import { CrossPillarBridgeCard } from '@/components/shared/CrossPillarBridgeCard';
import { ShareChecklistCard } from '@/components/shared/ShareChecklistCard';
import { buildEducationShareText, projectEducationShareInput } from '@/lib/shareChecklist';
import { getProvince, resolveLocationMetadata } from '@/lib/data/phLocations';
import type { EducationMatch, StudentEducationProfile } from '@/types/education';
import type { Language } from '@/lib/i18n';
import type { EducationWorksheetSelection } from '@/lib/pdfGenerator';
import { evaluateEducationAssistance } from '@/lib/educationEngine';
import { educationPrograms } from '@/lib/data/educationPrograms';

const inputClass = civicInput;
const primaryButton = civicPrimary;
const secondaryButton = civicSecondary;
type LocatedEducationProfile = StudentEducationProfile & { province?: string; barangay?: string };
const money = (value: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP', maximumFractionDigits: 2 }).format(value);

interface Props {
  profile: LocatedEducationProfile;
  onChange: (profile: StudentEducationProfile) => void;
  onPrint: () => void;
  onOpenPrintWorksheet?: (selection?: EducationWorksheetSelection) => void;
  hydrated?: boolean;
  stepOverride?: PillarWizardStep;
  onClearBridgeOverride?: () => void;
  writesBlocked?: boolean;
  language?: Language;
}

function isEducationStep1Valid(profile: StudentEducationProfile): boolean {
  return profile.educationLevel === 'jhs'
    ? profile.yearLevel >= 7 && profile.yearLevel <= 10
    : profile.educationLevel === 'shs'
    ? profile.yearLevel >= 11 && profile.yearLevel <= 12
    : profile.yearLevel >= 1 && profile.yearLevel <= 8;
}

export function EducationWizard({
  profile,
  onChange,
  onPrint,
  onOpenPrintWorksheet,
  hydrated = true,
  stepOverride,
  onClearBridgeOverride,
  writesBlocked = false,
  language = 'taglish',
}: Props) {
  const [roadmapQuery, setRoadmapQuery] = useState('');
  const [roadmapAgency, setRoadmapAgency] = useState('all');
  const [rawStep, setStep] = useState<number>(stepOverride ?? 1);
  const step = stepOverride ?? rawStep;
  const restoredStepOnceRef = useRef(false);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [stepAnimating, setStepAnimating] = useState(true);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (stepOverride !== undefined || !hydrated || restoredStepOnceRef.current) return;
    const savedStep = loadRouteStep('education');
    if (savedStep === 1) {
      restoredStepOnceRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      restoredStepOnceRef.current = true;
      if (!isEducationStep1Valid(profile)) {
        setStep(1);
        return;
      }
      setStep(savedStep);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [hydrated, profile, stepOverride]);

  useEffect(() => {
    const resetStep = () => setStep(1);
    window.addEventListener('tulongph-data-cleared', resetStep);
    return () => window.removeEventListener('tulongph-data-cleared', resetStep);
  }, []);
  const result = evaluateEducationAssistance(profile);
  const local = (taglish: string, en: string, cebuano: string, ilocano: string) =>
    language === 'en' ? en : language === 'cebuano' ? cebuano : language === 'ilocano' ? ilocano : taglish;
  const sharedContext = {
    province: profile.province,
    cityMunicipality: profile.cityMunicipality,
    barangay: profile.barangay,
    locationTier: profile.location,
    regionalDailyWage: profile.regionalDailyWage,
    is4Ps: profile.is4PsOrListahanan,
    isPWD: profile.isPWD,
    isOFW: profile.isOWWADependent,
    isSoloParent: profile.isSoloParentDependent,
    monthlyIncome: profile.annualHouseholdIncome / 12,
    sourcePillar: 'education' as const,
  };
  const matchVisible = (match: EducationMatch) => (roadmapAgency === 'all' || match.program.agency === roadmapAgency) && `${match.program.name} ${match.program.agency} ${match.reason}`.toLowerCase().includes(roadmapQuery.trim().toLowerCase());
  const primaryMatches = result.primaryPrograms.filter(matchVisible);
  const supplementalMatches = result.supplementalPrograms.filter(matchVisible);
  const roadmapAgencies = [...new Set([...result.primaryPrograms, ...result.supplementalPrograms].map(match => match.program.agency))];
  const collegePathway = profile.educationLevel === 'college' || profile.educationLevel === 'medicine';
  const update = <K extends keyof StudentEducationProfile>(key: K, value: StudentEducationProfile[K]) => onChange({ ...profile, [key]: value });
  function move(next: number) {
    if (next > step && step === 1) {
      const validYear = profile.educationLevel === 'jhs' ? profile.yearLevel >= 7 && profile.yearLevel <= 10
        : profile.educationLevel === 'shs' ? profile.yearLevel >= 11 && profile.yearLevel <= 12
        : profile.yearLevel >= 1 && profile.yearLevel <= 8;
      if (!validYear) {
        setError(local(
          'Ilagay ang tamang grade o year level bago magpatuloy.',
          'Enter a valid grade or year level before continuing.',
          'Isulod ang saktong grade o year level sa dili pa mopadayon.',
          'Ikabil ti umiso a grade wenno year level sakbay nga agtuloy.',
        ));
        return;
      }
    }
    restoredStepOnceRef.current = true;
    setError(''); setDirection(next > step ? 'forward' : 'backward'); setStepAnimating(true); setStep(next);
    if (stepOverride !== undefined) onClearBridgeOverride?.();
    if (!writesBlocked) {
      const clamped: PillarWizardStep = next === 2 ? 2 : next === 3 ? 3 : 1;
      saveRouteStep('education', clamped);
    }
    requestAnimationFrame(() => heading.current?.focus());
  }
  function numberField(key: keyof StudentEducationProfile, id: string, label: string, max?: number, min = 0) {
    const numericValue = profile[key] as number;
    const displayValue = min === 0 && numericValue === 0 ? '' : numericValue;
    return <div key={id}><label htmlFor={id} className={civicLabel}>{label}</label><input autoComplete="off" id={id} type="number" inputMode="decimal" min={min} max={max} placeholder={min === 0 ? '0' : undefined} step={key === 'gwa' || key === 'annualTuitionAndFees' || key === 'annualHouseholdIncome' ? '0.01' : '1'} className={`${inputClass} text-base sm:text-sm`} value={displayValue} onChange={(event) => { const raw = event.target.value; const parsed = raw === '' ? 0 : Number(raw); const value = Number.isFinite(parsed) ? Math.max(0, parsed) : 0; if (key === 'regionalDailyWage') onChange({ ...profile, regionalDailyWage: value, regionalDailyWageManual: true }); else update(key, value); }} /></div>;
  }
  function checkbox(key: keyof StudentEducationProfile, id: string, label: string) {
    return <label key={id} htmlFor={id} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${profile[key] ? 'border-blue-600 bg-blue-50/50 text-blue-900' : 'border-[#E2DFD6] bg-white text-slate-800'}`}><input autoComplete="off" id={id} type="checkbox" checked={profile[key] as boolean} onChange={(event) => update(key, event.target.checked)} className="h-5 w-5 shrink-0 accent-blue-900 focus-ring" /><span>{label}</span></label>;
  }
  const renderMatch = (match: EducationMatch, index: number, supplemental = false) => <details open={!supplemental && index === 0} key={`${match.program.id}-${index}`} className="rounded-xl border border-[#E2DFD6] bg-white animate-relief-pillar animate-cascade-item relief-pillar">
    <summary className="min-h-[44px] cursor-pointer p-4 font-semibold text-slate-900 focus-ring"><span className="block">{match.program.name}</span><span className="mt-1 block text-sm font-medium tabular-nums text-blue-900">{match.annualCashAmount === null ? local('Halaga ayon sa assessment / terms', 'Amount subject to assessment / terms', 'Kantidad sumala sa assessment / terms', 'Gatad sigun iti assessment / terms') : `${money(match.annualCashAmount)} / ${local('taon o program cycle', 'year or program cycle', 'tuig o program cycle', 'tawen wenno program cycle')}`}</span></summary>
    <div className="space-y-3 border-t border-[#E2DFD6] p-4 text-sm leading-relaxed text-slate-700">
      <p>{match.reason}</p><p className="font-semibold text-amber-800">{match.condition}</p>
      {match.tuitionAmount > 0 && <p className="tabular-nums">{local('Karagdagang tuition ceiling sa napiling award', 'Tuition ceiling within this award', 'Dugang nga tuition ceiling sa napiling award', 'Nayon a tuition ceiling iti napili nga award')}: {money(match.tuitionAmount)}</p>}
      {match.oneTimeAmount > 0 && <p className="tabular-nums">{local('One-time ceiling, hiwalay sa annual cash', 'One-time ceiling, separate from annual cash', 'One-time ceiling, lahi sa annual cash', 'Maminpinsan a ceiling, naiduma iti tinawen a cash')}: {money(match.oneTimeAmount)}</p>}
      {match.requiresPrimaryProgram && <p>{local('Kailangan ang primary award', 'Requires primary award', 'Kinahanglan ang primary award', 'Kasapulan ti kangrunaan nga award')}: {match.requiresPrimaryProgram.toUpperCase()}. {local('Hindi idinadagdag sa ibang scholarship.', 'Not added to other scholarships.', 'Dili idugang sa ubang scholarship.', 'Saan a mainayon iti sabali a scholarship.')}</p>}
      <ol className="list-decimal space-y-1 pl-5">{match.program.steps.map((item) => <li key={item}>{item}</li>)}</ol>
      <p>{match.program.stackingRule}</p><p className="text-xs">{match.program.statutoryBasis}; {match.program.verifiedAsOf}</p>
      <a className="inline-flex min-h-[44px] items-center break-all font-semibold text-blue-900 underline focus-ring" href={match.program.sourceUrl} target="_blank" rel="noreferrer">{local('Opisyal na source at application guidance', 'Official source and application guidance', 'Opisyal nga tinubdan ug giya sa aplikasyon', 'Opisial a nagtaudan ken giya iti aplikasion')}</a>{match.program.additionalSources?.map((source) => <a key={source.url} className="flex min-h-[44px] items-center font-semibold text-blue-900 underline focus-ring" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}
      {!supplemental && <button type="button" className={secondaryButton} aria-pressed={profile.selectedPrimaryProgram === match.id} onClick={() => update('selectedPrimaryProgram', match.id)}>{profile.selectedPrimaryProgram === match.id ? local('Napili para sa print packet', 'Selected for print packet', 'Napili para sa print packet', 'Napili para iti print packet') : local('Piliin para sa print packet', 'Choose for print packet', 'Pilia para sa print packet', 'Piliem para iti print packet')}</button>}
    </div>
  </details>;

  const stepHeader = <div className="space-y-4">
    <div>
      <h2 ref={heading} tabIndex={-1} className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 focus:outline-none"><GraduationCap aria-hidden="true" className="mr-2 inline h-5 w-5 text-blue-900" />{local('Hakbang', 'Step', 'Lakang', 'Addang')} {step}: {local(['Paaralan at Tuition', 'Pamilya at Kwalipikasyon', 'Gabay sa Scholarship'][step - 1], ['School and Tuition', 'Family and Eligibility', 'Scholarship Roadmap'][step - 1], ['Eskwelahan ug Tuition', 'Pamilya ug Kwalipikasyon', 'Giya sa Scholarship'][step - 1], ['Eskuwaan ken Tuition', 'Pamilia ken Kualipikasion', 'Giya iti Scholarship'][step - 1])}</h2>
      <p className="mt-1 text-sm text-slate-600 leading-relaxed">{step === 1 ? local('Saan nag-aaral at magkano ang covered tuition at fees?', 'Where are you studying and what are your covered tuition and fees?', 'Asa nag-eskwela ug pila ang covered nga tuition ug bayronon?', 'Sadino ti pageskuelaam ken mano ti covered a tuition ken bayadan?') : step === 2 ? local('Ano ang kita at kalagayan ng pamilya?', 'What are your family income and circumstances?', 'Unsa ang kita ug kahimtang sa pamilya?', 'Ania ti sapul ken kasasaad ti pamilia?') : local('Suriin ang posibleng tulong at mga susunod na hakbang.', 'Review possible assistance and your next steps.', 'Susiha ang posibleng tabang ug mga mosunod nga lakang.', 'Padasen a kitaen ti posible a tulong ken dagiti sumaruno nga addang.')}</p>
    </div>
  </div>;

  return <section className="space-y-6">
    <WizardStepper currentStep={step} onStepChange={move} steps={[
      { title: local('Paaralan at Tuition', 'School and Tuition', 'Eskwelahan ug Tuition', 'Eskuwaan ken Tuition'), subtitle: local('Saan nag-aaral at magkano?', 'School and covered fees', 'Asa nag-eskwela ug pila?', 'Sadino ti pageskuelaam ken mano?') },
      { title: local('Pamilya at Kwalipikasyon', 'Family and Eligibility', 'Pamilya ug Kwalipikasyon', 'Pamilia ken Kualipikasion'), subtitle: local('Kita at sektor ng pamilya', 'Family income and circumstances', 'Kita ug sektor sa pamilya', 'Kiteb ken sektor ti pamilia') },
      { title: local('Gabay sa Scholarship', 'Scholarship Roadmap', 'Giya sa Scholarship', 'Giya iti Scholarship'), subtitle: local('Tatlong hakbang sa tulong', 'Three steps to assistance', 'Tulo ka lakang sa tabang', 'Tallo a bagi ti tulong') },
    ]} />

    <form autoComplete="off" className={stepAnimating ? 'overflow-x-clip motion-reduce:overflow-x-visible' : undefined} onSubmit={(event) => { event.preventDefault(); if (step < 3) move(step + 1); }}>
      <div key={step} onAnimationEnd={(event) => { if (event.target === event.currentTarget) setStepAnimating(false); }} className={`space-y-6 animate-step-enter ${direction === 'forward' ? 'step-enter-forward' : 'animate-step-enter-back step-enter-backward'}`}>
        {step === 1 && <section className={civicCard}>
          {stepHeader}
          <fieldset className="m-0 min-w-0 border-0 p-0 space-y-4"><legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Antas at paaralan', 'Level and school', 'Ang-ang ug eskwelahan', 'Tukad ken eskuwaan')}</legend><div className="grid gap-4 sm:grid-cols-2">
            <div><label htmlFor="edu-level" className={civicLabel}>{local('Antas ng pag-aaral', 'Education level', 'Ang-ang sa pagtungha', 'Tukad ti panagadal')}</label><select autoComplete="off" id="edu-level" className={inputClass} value={profile.educationLevel} onChange={(event) => { const level = event.target.value as StudentEducationProfile['educationLevel']; onChange({ ...profile, educationLevel: level, yearLevel: level === 'jhs' ? 7 : level === 'shs' ? 11 : 1, selectedPrimaryProgram: '' }); }}><option value="jhs">Junior High School (JHS: Grades 7 to 10)</option><option value="shs">Senior High School (SHS: Grades 11 to 12)</option><option value="college">College / Undergraduate Degree</option><option value="tvet">TESDA Tech-Voc / Skills Training (TVET)</option><option value="medicine">Doctor of Medicine (Medisina)</option></select><p className="mt-1.5 text-xs text-slate-600">Junior High School (JHS, Grades 7-10) · Senior High School (SHS, Grades 11-12) · Technical-Vocational Education and Training (TVET)</p></div>
            <div className="sm:col-span-2"><EducationSchoolAutocomplete id="edu-school-search" profile={profile} onChange={onChange} language={language} onSelect={() => setError('')} /></div>
            <div><label htmlFor="edu-school-type" className={civicLabel}>{local('Uri ng paaralan', 'School type', 'Klase sa eskwelahan', 'Kita ti eskuwaan')}</label><select autoComplete="off" id="edu-school-type" className={inputClass} value={profile.schoolType} onChange={(event) => update('schoolType', event.target.value as StudentEducationProfile['schoolType'])}><option value="public">Pampublikong Paaralan (DepEd Public School / TESDA Training Center)</option><option value="suc_luc">State University o Local University/College (SUC / LUC, hal. UP, PUP, PLM, State Univ)</option><option value="private">Private school, college, or Tech-Voc program (Higher Education Institution / HEI / Technical-Vocational Institution / TVI)</option></select><p className="mt-1.5 text-xs text-slate-600">{local('Piliin ang uri ng paaralang nakasaad sa enrollment record.', 'Choose the school type shown on your enrollment record.', 'Pilia ang klase sa eskwelahan nga naa sa enrollment record.', 'Pilien ti kita ti pagadalan a naisurat iti enrollment record.')}</p></div>
            <div className="sm:col-span-2"><LocationHierarchyFields idPrefix="edu" value={profile} language={language} onChange={(location, updateMetadata) => onChange({ ...profile, province: location.province, cityMunicipality: location.cityMunicipality, barangay: location.barangay, ...(updateMetadata ? { location: location.locationTier, regionalDailyWage: profile.regionalDailyWageManual ? profile.regionalDailyWage : location.regionalDailyWage } : {}) } as LocatedEducationProfile)} /></div>
            <details className="rounded-xl border border-[#E2DFD6] bg-white p-3"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-900 focus-ring">{local('I-edit ang klasipikasyon ng lugar ng paaralan (Optional)', 'Edit the school location category (Optional)', 'Usba ang klase sa lokasyon sa eskwelahan (Opsyonal)', 'Baliwan ti klasipasion ti lokasion ti eskuelaan (Opsyonal)')}</summary><div className="mt-2"><label htmlFor="edu-location" className={civicLabel}>{local('Klasipikasyon ng lugar ng paaralan (School Location Tier)', 'School location classification (School Location Tier)', 'Klasipikasyon sa lokasyon sa eskwelahan', 'Klasipikasion ti ayan ti eskuwaan')}</label><select autoComplete="off" id="edu-location" className={inputClass} value={profile.location} onChange={(event) => {
              const location = event.target.value as StudentEducationProfile['location'];
              const resolvedWage = getProvince(profile.province ?? '')
                ? resolveLocationMetadata(profile.province ?? '', profile.cityMunicipality).regionalDailyWage
                : profile.regionalDailyWage;
              const regionalDailyWage = profile.regionalDailyWageManual || !resolvedWage ? profile.regionalDailyWage : resolvedWage;
              onChange({ ...profile, location, regionalDailyWage });
            }}><option value="NCR">Metro Manila (National Capital Region / NCR)</option><option value="HUC">{local('Malaking Lungsod sa labas ng National Capital Region (NCR): Highly Urbanized City (HUC), hal. Cebu, Davao, Baguio', 'Highly Urbanized City (HUC) outside the National Capital Region (NCR), e.g. Cebu, Davao, Baguio', 'Dakong Dakbayan gawas sa NCR (HUC), e.g. Cebu, Davao, Baguio', 'Dakkel a Siudad iti ruar ti NCR (HUC), e.g. Cebu, Davao, Baguio')}</option><option value="other">{local('Ibang lungsod o bayan (Other City / Municipality)', 'Other city or municipality', 'Uban pang dakbayan o munisipyo', 'Sabali a siudad wenno ili')}</option></select><p className="mt-2 text-xs text-slate-600">{local('Awtomatikong sumusunod sa lokasyon sa itaas. Kumpirmahin ang school classification at lokal na rate.', 'Follows the location above. Confirm the school classification and local wage rate.', 'Awtomatikong mosunod sa lokasyon sa ibabaw. Kumpirmaha ang school classification ug lokal nga suhol.', 'Awtomatiko a sumursurot iti lokasion iti ngato. Kumpirmaran ti klasipikasion ti eskuwaan ken lokal a sueldo.')}</p></div></details>
            {numberField('annualTuitionAndFees', 'edu-tuition', local('Covered tuition at fees bawat taon (PHP)', 'Covered annual tuition and fees (PHP)', 'Covered nga tuition ug bayronon matag tuig (PHP)', 'Covered a tuition ken bayadan tunggal tawen (PHP)'))}
            {numberField('gwa', 'edu-gwa', local('General Weighted Average / Kabuuang Grado (GWA %)', 'General Weighted Average (GWA %)', 'General Weighted Average / Kinatibuk-ang Grado (GWA %)', 'General Weighted Average / Dagup a Grado (GWA %)'), 100)}
            {numberField('yearLevel', 'edu-year', 'Grade / year level', profile.educationLevel === 'jhs' ? 10 : profile.educationLevel === 'shs' ? 12 : 8, profile.educationLevel === 'jhs' ? 7 : profile.educationLevel === 'shs' ? 11 : 1)}
          </div><p className="mt-3 text-xs leading-relaxed text-slate-600">{local('Ilagay ang covered fees lamang; PHP0 kung libre na. Hindi kasama ang dorm, pagkain, multa o ibang hindi covered na gastos.', 'Enter covered fees only; PHP0 if already free. Exclude lodging, food, penalties and other uncovered costs.', 'Isulod ang covered fees lamang; PHP0 kung libre na. Dili apil ang dorm, pagkaon, multa o uban pang dili sakop.', 'Ikabil laeng dagiti covered a bayadan; PHP0 no libreton. Saan a karaman ti pagnaedan, taraon, multa wenno saan a covered.')}</p><div className="mt-4">{checkbox('schoolParticipates', 'edu-school-participates', local('Kumpirmado ng school na kasali ito sa programa', 'School confirms program participation / recognition', 'Gikumpirma sa eskwelahan nga apil kini sa programa', 'Pinatalgedan ti eskuwaan a makipaset iti programa'))}</div></fieldset>
          {profile.educationLevel === 'jhs' && checkbox('isExistingEsc', 'edu-existing-esc', local('May Education Service Contracting (ESC) tuition subsidy ng DepEd-PEAC mula Grade 7 (para sa nagpapatuloy na estudyante)', 'Existing Education Service Contracting (ESC) tuition subsidy from DepEd-PEAC since Grade 7 (for continuing students)', 'Adunay ESC tuition subsidy gikan sa Grade 7', 'Addaan iti ESC tuition subsidy manipud Grade 7'))}
          {((profile.educationLevel === 'jhs' && profile.yearLevel > 7 && profile.isExistingEsc) || (profile.educationLevel === 'shs' && profile.yearLevel === 12 && profile.hasSHSVoucher)) && <div className="rounded-xl border border-[#E2DFD6] bg-white p-4">{numberField('previousAnnualGrant', 'edu-previous-grant', local('Kumpirmadong original annual grant (PHP; 0 kung hindi alam)', 'Confirmed original annual grant (PHP; 0 if unknown)', 'Gikumpirma nga orihinal nga annual grant (PHP; 0 kon wala masayod)', 'Pinatalgedan nga orihinal a tinawen a grant (PHP; 0 no saan nga ammo)'))}<p className="mt-2 text-xs text-slate-600">{local('Hindi tataas ang voucher sa paglipat sa mas mahal na lokasyon. Kumpirmahin sa school ang continuing grant.', 'A transfer to a higher-value location does not increase your voucher. Confirm the continuing grant with the school.', 'Dili mosaka ang voucher kon mobalhin sa mas mahal nga lokasyon. Kumpirmaha sa eskwelahan.', 'Saan a ngumato ti voucher no umakar iti nangina a lokasion. Kumpirmaran iti eskuwaan.')}</p></div>}{profile.educationLevel === 'shs' && <div className="border-t border-[#E2DFD6] pt-6"><fieldset className="m-0 min-w-0 border-0 p-0 space-y-4"><legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">Senior High School (SHS) voucher</legend><label htmlFor="edu-voucher-category" className="block text-sm font-bold">{local('Kumpirmadong voucher category', 'Confirmed voucher category', 'Gikumpirma nga voucher category', 'Pinatalgedan a voucher category')}</label><select autoComplete="off" id="edu-voucher-category" className={inputClass} value={profile.voucherCategory} onChange={(event) => update('voucherCategory', event.target.value as StudentEducationProfile['voucherCategory'])}><option value="none">{local('Hindi pa kumpirmado', 'Not yet confirmed', 'Wala pa makumpirma', 'Saan pay a pinatalgedan')}</option><option value="public_jhs">{local('Nakapagtapos sa pampublikong Junior High, may Education Service Contracting (ESC) grant, o pumasa sa Alternative Learning System (ALS) / Placement Test (PEPT)', 'Completed public Junior High, held an Education Service Contracting (ESC) grant, or passed the Alternative Learning System (ALS) / Placement Test (PEPT)', 'Nakatapos sa pampublikong Junior High, may ESC, o mipasar sa ALS / PEPT', 'Nakalpas iti pampubliko a Junior High, adda ESC, wenno nakapasa iti ALS / PEPT')}</option><option value="esc">{local('Nagtapos sa pribadong Junior High na may Education Service Contracting (ESC) tuition subsidy', 'Completed private Junior High with an Education Service Contracting (ESC) tuition subsidy', 'Nakatapos sa pribadong Junior High nga may ESC subsidy', 'Nakalpas iti pribado a Junior High nga addaan ESC subsidy')}</option><option value="approved_private">{local('Naaprubahang aplikante ng voucher sa pribadong Junior High na walang Education Service Contracting (ESC) grant', 'Approved private Junior High voucher applicant without an Education Service Contracting (ESC) grant', 'Naaprobahan nga aplikante sa pribadong Junior High nga walay ESC', 'Naaprobaran nga aplikante iti pribado a Junior High nga awan ESC-na')}</option></select>{checkbox('hasSHSVoucher', 'edu-existing-shs', local('May voucher sa Grade 11 (kailangan para sa Grade 12)', 'Used a voucher in Grade 11 (required for Grade 12)', 'Adunay voucher sa Grade 11 (kinahanglan para Grade 12)', 'Addaan voucher iti Grade 11 (kasapulan para Grade 12)'))}</fieldset></div>}
          <LiveReliefBreakdownBox title="Live Tuition Relief Breakdown" rows={[
            { label: local('Covered tuition at fees', 'Covered tuition and fees', 'Covered nga tuition ug bayronon', 'Covered a tuition ken bayadan'), amount: profile.annualTuitionAndFees },
            { label: local('Less: Automatic Tuition Relief / Voucher', 'Less: Automatic Tuition Relief / Voucher', 'Ibawas: Awtomatikong Tuition Relief / Voucher', 'Kessayan: Awtomatiko a Tuition Relief / Voucher'), amount: result.directTuitionRelief, testId: 'education-relief' },
            { label: local('Net Remaining Tuition', 'Net Remaining Tuition', 'Nabilin nga Bayronon sa Tuition', 'Mabati a Bayadan iti Tuition'), amount: result.netRemainingTuitionBalance, testId: 'education-balance', isResult: true },
          ]} note={local('Covered fees lamang. School at ahensya ang magkukumpirma ng tulong.', 'Covered fees only. Schools and agencies confirm assistance.', 'Covered fees lamang. Eskwelahan ug ahensya ang magkumpirma sa tabang.', 'Covered fees laeng. Eskuwaan ken ahensia ti mangkumpirma ti tulong.')} />
          <div className="border-t border-[#E2DFD6] pt-6"><fieldset className="m-0 min-w-0 border-0 p-0 space-y-4"><legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Pangunahing kwalipikasyon', 'Basic eligibility', 'Panguna nga kwalipikasyon', 'Kangrunaan a kualipikasion')}</legend>{checkbox('isFilipino', 'edu-filipino', 'Filipino citizen')}{['college', 'tvet'].includes(profile.educationLevel) && checkbox('firstDegree', 'edu-first-degree', local('Unang college degree o post-secondary Technical-Vocational Education and Training (TVET) certificate (wala pang bachelor degree)', 'First undergraduate degree or post-secondary Technical-Vocational Education and Training (TVET) certificate', 'Unang college degree o post-secondary TVET certificate', 'Umuna a college degree wenno post-secondary TVET certificate'))}</fieldset></div>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
          <div className="flex flex-wrap justify-between gap-3 border-t border-[#E2DFD6] pt-4"><span /><button type="submit" className={primaryButton}>{local('Susunod', 'Next', 'Sunod', 'Sumaruno')}<ArrowRight aria-hidden="true" className="h-4 w-4" /></button></div>
        </section>}
        {step === 2 && <section className={civicCard}>
          {stepHeader}
          <fieldset className="m-0 min-w-0 border-0 p-0 space-y-4">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Kita, pamilya, at pag-aaral', 'Income, family, and education', 'Kita, pamilya, ug pag-eskwela', 'Kita, pamilya, ken panagadal')}</legend>
            {collegePathway && <div><EducationCourseAutocomplete id="edu-degree-program" profile={profile} onChange={onChange} language={language} onSelect={() => setError('')} /></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              {numberField('annualHouseholdIncome', 'edu-income', local('Kabuuang kita ng pamilya bawat taon (PHP)', 'Combined family income per year (PHP)', 'Kinatibuk-ang kita sa pamilya matag tuig (PHP)', 'Dagup a kita ti pamilya tunggal tawen (PHP)'))}
              {numberField('age', 'edu-age', local('Edad ng estudyante', 'Student age', 'Edad sa estudyante', 'Tawen ti estudiente'), 100)}
              {collegePathway && <details className="rounded-xl border border-[#E2DFD6] bg-white p-3"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-900 focus-ring">{local('I-edit ang minimum wage sa lugar (Optional)', 'Edit the local minimum wage (Optional)', 'Usba ang lokal nga minimum wage (Opsyonal)', 'Baliwan ti lokal a minimum wage (Opsyonal)')}</summary><div className="mt-2">{numberField('regionalDailyWage', 'edu-daily-wage', local('Sahod bawat araw sa lugar mo (PHP; 0 kung hindi alam)', 'Local daily wage (PHP; 0 if unknown)', 'Suhol matag adlaw sa inyong lugar (PHP; 0 kon wala masayod)', 'Sueldo tunggal aldaw iti ayanyo (PHP; 0 no saan nga ammo)'))}</div></details>}
              {profile.educationLevel === 'tvet' && numberField('trainingDays', 'edu-training-days', local('Mga araw ng training na aprubado', 'Approved training days', 'Mga adlaw sa training nga gi-aprobahan', 'Dagiti aldaw ti training a naaprobaran'), 365)}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section aria-labelledby="edu-family-card" className="rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 space-y-3">
                <h3 id="edu-family-card" className="font-bold text-slate-900">{local('1. Tungkol sa Pamilya at Kalagayan', '1. About Your Family and Circumstances', '1. Bahin sa Pamilya ug Kahimtang', '1. Maipapan iti Pamilya ken Kasasaad')}</h3>
                <div className="grid gap-3">
                  {checkbox('is4PsOrListahanan', 'edu-4ps', local('May 4Ps o Listahanan record ang pamilya', 'Family has a 4Ps or Listahanan record', 'Adunay 4Ps o Listahanan record ang pamilya', 'Addaan ti pamilya iti rekord ti 4Ps wenno Listahanan'))}
                  {collegePathway && checkbox('noLocalSUC', 'edu-no-suc', local('Pribadong kolehiyo kami at walang pampublikong unibersidad o kolehiyo sa bayan', 'We use a private college and have no public university or college in our town', 'Pribado ang kolehiyo ug walay pampublikong unibersidad o kolehiyo sa lungsod', 'Pribado ti kolehio ken awan ti pampubliko a unibersidad wenno kolehio iti ili'))}
                  {checkbox('isPWD', 'edu-pwd', local('May kapansanan ang estudyante (PWD)', 'Student has a disability (PWD)', 'Adunay disability ang estudyante (PWD)', 'Addaan iti disabilidad ti estudiente (PWD)'))}
                  {checkbox('isSoloParentDependent', 'edu-solo-parent', local('Anak o dependent ng solo parent', 'Child or dependent of a solo parent', 'Anak o dependent sa solo parent', 'Anak wenno dependent ti solo parent'))}
                  {checkbox('isOWWADependent', 'edu-owwa', local('Dependent ng Overseas Filipino Worker (OFW)', 'Dependent of an Overseas Filipino Worker (OFW)', 'Dependent sa Overseas Filipino Worker (OFW)', 'Dependent ti Overseas Filipino Worker (OFW)'))}
                  {checkbox('isCoconutFarmerDependent', 'edu-coconut', local('Magsasaka ng niyog o dependent na rehistrado sa PCA', 'Coconut farmer or dependent registered with PCA', 'Magtatanom og lubi o dependent nga rehistrado sa PCA', 'Mannalon ti niog wenno dependent a nakarehistro iti PCA'))}
                  {checkbox('isGSISDependent', 'edu-gsis', local('Anak o dependent ng kawani ng gobyerno (GSIS)', 'Child or dependent of a government employee (GSIS)', 'Anak o dependent sa empleyado sa gobyerno (GSIS)', 'Anak wenno dependent ti empleado ti gobyerno (GSIS)'))}
                  {checkbox('hasFamilyCrisis', 'edu-crisis', local('May mabigat na krisis sa pamilya ngayon', 'Family is facing a serious crisis now', 'Naay dakong krisis sa pamilya karon', 'Addaan iti napigsa a krisis ti pamilya ita'))}
                </div>
                {profile.isOWWADependent && <div className="space-y-3 rounded-xl bg-white p-3">{checkbox('owwaActive', 'edu-owwa-active', local('Aktibo ang membership sa OWWA', 'OWWA membership is active', 'Aktibo ang membership sa OWWA', 'Aktibo ti membership iti OWWA'))}{checkbox('isDeceasedOFWDependent', 'edu-owwa-deceased', local('Pumanaw na miyembro ng OWWA ang magulang na OFW', 'The OFW parent was an OWWA member and has died', 'Namatay na miyembro sa OWWA ang ginikanan nga OFW', 'Pimmusay a kameng ti OWWA ti nagannak nga OFW'))}{numberField('ofwMonthlySalaryUSD', 'edu-ofw-salary', local('Buwanang sahod ng OFW (USD; 0 kung hindi alam)', 'OFW monthly salary (USD; 0 if unknown)', 'Bulanan nga suhol sa OFW (USD; 0 kon wala masayod)', 'Bulanan a sueldo ti OFW (USD; 0 no saan nga ammo)'))}</div>}
                {profile.isGSISDependent && <div>{numberField('gsisSalaryGrade', 'edu-gsis-sg', local('Salary grade ng magulang sa GSIS', 'Parent GSIS salary grade', 'Salary grade sa ginikanan sa GSIS', 'Salary grade ti nagannak iti GSIS'), 33)}</div>}
              </section>
              <section aria-labelledby="edu-course-card" className="rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 space-y-3">
                <h3 id="edu-course-card" className="font-bold text-slate-900">{local('2. Tungkol sa Grado at Kurso', '2. About Your Grade and Course', '2. Bahin sa Grado ug Kurso', '2. Maipapan iti Grado ken Kurso')}</h3>
                <div className="grid gap-3">
                  {collegePathway && checkbox('isIncomingFreshman', 'edu-incoming', local('Papasok pa lang sa unang taon ng college', 'Starting the first year of college', 'Mosulod pa lang sa unang tuig sa college', 'Rugrugian pay laeng ti umuna a tawen ti college'))}
                  {collegePathway && checkbox('isTop10PublicHS', 'edu-top10', local('Nagtapos sa Top 10 ng pampublikong high school', 'Graduated in the top 10 of a public high school', 'Nakahuman sa Top 10 sa pampublikong high school', 'Nakalpas iti Top 10 ti pampubliko a high school'))}
                  {collegePathway && checkbox('priorityCourse', 'edu-priority-course', local('Kursong prayoridad sa agham, teknolohiya, engineering, o math (STEM)', 'Course on the science, technology, engineering, or math (STEM) priority list', 'Kursong prayoridad sa science, technology, engineering, o math (STEM)', 'Kurso a prayoridad iti science, technology, engineering, wenno math (STEM)'))}
                  {collegePathway && checkbox('isSTEMGraduateOrTop5', 'edu-stem-rank', local('STEM strand graduate o kabilang sa Top 5% ng ibang strand', 'STEM strand graduate or in the top 5% of another strand', 'Nakahuman sa STEM strand o apil sa Top 5% sa laing strand', 'Nakalpas iti STEM strand wenno adda iti Top 5% ti sabali a strand'))}
                  {collegePathway && checkbox('dostQualifiedSchool', 'edu-dost-school', local('Kumpirmado ng DOST na sakop ang school at kurso', 'DOST confirms the school and course qualify', 'Gikumpirma sa DOST nga kwalipikado ang eskwelahan ug kurso', 'Pinatalgedan ti DOST a kualipikado ti eskuelaan ken kurso'))}
                  {collegePathway && checkbox('willingReturnService', 'edu-return-service', local('Handang pumirma sa kasunduan na magtrabaho rito pagkatapos mag-aral', 'Willing to sign an agreement to work here after studying', 'Andam mopirma sa kasabotan nga motrabaho dinhi human mag-eskwela', 'Sagana a pumirma iti tulag a nagtrabaho ditoy kalpasan ti panagadal'))}
                  {checkbox('hasOtherNationalScholarship', 'edu-other-award', local('May natatanggap nang ibang national scholarship', 'Already receiving another national scholarship', 'Nakadawat na og laing national scholarship', 'Umaw-awat iti sabali a national scholarship'))}
                  {profile.educationLevel === 'tvet' && checkbox('hasNC3OrHigher', 'edu-nc3', local('May TESDA National Certificate III (NC III) o mas mataas', 'Has a TESDA National Certificate III (NC III) or higher', 'Adunay TESDA National Certificate III (NC III) o mas taas', 'Addaan iti TESDA National Certificate III (NC III) wenno nangatngato'))}
                  {collegePathway && checkbox('needsLicensureReimbursement', 'edu-licensure', local('Nagtapos sa TES at may resibo ng board exam', 'TES graduate with a board exam receipt', 'Nakahuman sa TES ug adunay resibo sa board exam', 'Nakalpas iti TES ken addaan resibo ti board exam'))}
                  {collegePathway && checkbox('withinResidencyLimit', 'edu-residency', local('Regular na estudyante at hindi pa lampas sa takdang taon ng kurso', 'Regular student still within the usual program duration', 'Regular nga estudyante ug wala pa molapas sa kasagarang gidugayon sa kurso', 'Regular nga estudiente ken saan pay a nalablabes iti kadawyan a kaatiddog ti kurso'))}
                </div>
                {collegePathway && profile.isCoconutFarmerDependent && <div className="rounded-xl bg-white p-3">{checkbox('coconutPriorityCourse', 'edu-coconut-course', local('Kursong pang-agrikultura o niyog sa prayoridad ng PCA', 'Agriculture or coconut course on PCA’s priority list', 'Kursong pang-agrikultura o lubi sa prayoridad sa PCA', 'Kurso a pang-agrikultura wenno niog iti listaan ti prayoridad ti PCA'))}</div>}
              </section>
            </div>
          </fieldset>
          <LiveReliefBreakdownBox title="Live Tuition Relief Breakdown" rows={[{ label: local('Covered tuition at fees', 'Covered tuition and fees', 'Covered nga tuition ug bayronon', 'Covered a tuition ken bayadan'), amount: profile.annualTuitionAndFees }, { label: local('Less: Automatic Tuition Relief / Voucher', 'Less: Automatic Tuition Relief / Voucher', 'Ibawas: Awtomatikong Tuition Relief / Voucher', 'Kessayan: Awtomatiko a Tuition Relief / Voucher'), amount: result.directTuitionRelief, testId: 'education-relief' }, { label: local('Net Remaining Tuition', 'Net Remaining Tuition', 'Nabilin nga Bayronon sa Tuition', 'Mabati a Bayadan iti Tuition'), amount: result.netRemainingTuitionBalance, testId: 'education-balance', isResult: true }]} note={local('Covered fees lamang. School at ahensya ang magkukumpirma ng tulong.', 'Covered fees only. Schools and agencies confirm assistance.', 'Covered fees lamang. Eskwelahan ug ahensya ang magkumpirma sa tabang.', 'Covered fees laeng. Eskuwaan ken ahensia ti mangkumpirma ti tulong.')} />
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
          <div className="flex flex-wrap justify-between gap-3 border-t border-[#E2DFD6] pt-4"><button type="button" className={secondaryButton} onClick={() => move(1)}><ArrowLeft aria-hidden="true" className="h-4 w-4" />{local('Bumalik', 'Back', 'Balik', 'Agsubli')}</button><button type="submit" className={primaryButton}>{local('Tingnan ang mga programa', 'See possible programs', 'Tan-awa ang mga programa', 'Kitaen dagiti programa')}<ArrowRight aria-hidden="true" className="h-4 w-4" /></button></div>
        </section>}
        {step === 3 && <div className="space-y-6">
          <QuickStartActionCard pillar="education" language={language} organizationName={profile.schoolName} />
          <PlainLanguageGlossaryCard pillar="education" language={language} />
          <section className={civicCard}>
            {stepHeader}
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{local('Handa na ang inyong gabay', 'Your guide is ready', 'Andam na ang imong giya', 'Sagananton ti giyayo')}</span>
            <p className="text-sm leading-relaxed text-slate-600">{local('Gabay lang ang halaga; ahensya ang magpapasya sa approval at pondo. Nasa device lang ang iyong impormasyon.', 'Estimates only; agencies decide approval and funding. Your information stays on this device.', 'Banabana lamang ang kantidad; ahensya ang mohukom sa pag-apruba ug pondo. Dinhi ra sa device ang impormasyon.', 'Tantiya laeng ti gatad; ahensia ti mangikeddeng ti pammalubos ken pondo. Adda laeng iti ramit ti impormasionmo.')}</p>
          <div className="grid gap-3 sm:grid-cols-3" aria-live="polite" aria-atomic="true">{[
            [local('Libre o bawas sa tuition', 'Free or reduced tuition', 'Libre o diskwento sa tuition', 'Libre wenno bawas iti tuition'), result.directTuitionRelief, 'education-relief'],
            [local('Natitirang babayaran', 'Remaining covered fees', 'Nabilin nga bayronon', 'Mabati a bayadan'), result.netRemainingTuitionBalance, 'education-balance'],
            [local('Posibleng cash allowance / taon', 'Possible annual cash allowance', 'Posibleng cash allowance / tuig', 'Posible a cash allowance / tawen'), result.bestPrimaryAnnualStipend, 'education-primary'],
          ].map(([label, amount, testId]) => <div key={testId} className="rounded-xl border border-[#E2DFD6] bg-white p-4 animate-relief-pillar animate-cascade-item relief-pillar"><p className="text-sm text-slate-600">{label}</p><p data-testid={testId} className="mt-2 break-words text-xl font-bold tabular-nums text-slate-900">{money(Number(amount))}</p></div>)}</div>
          </section>
          <details className="rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900"><summary className="min-h-[44px] cursor-pointer p-4 font-semibold focus-ring">{local('Bakit ito mahalaga? / Batas at Paalala', 'Why this matters / Rules and reminders', 'Nganong importante kini? / Balaod ug Pahimangno', 'Apay a napateg daytoy? / Linteg ken Palagip')}</summary><div className="space-y-2 px-4 pb-4 leading-relaxed">{result.advisories.map((item) => <p key={item}>{item}</p>)}</div></details>
          <div className={civicCard}>
            <label htmlFor="education-roadmap-search" className={civicLabel}>{local('Hanapin ang scholarship o ahensya', 'Find a scholarship or agency', 'Pangitaa ang scholarship o ahensya', 'Biroken ti scholarship wenno ahensia')}</label>
            <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-slate-500" /><input autoComplete="off" id="education-roadmap-search" type="search" className={`${civicInput} pl-10`} value={roadmapQuery} onChange={event => setRoadmapQuery(event.target.value)} /></div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={local('Roadmap: ahensya', 'Roadmap agencies', 'Roadmap: ahensya', 'Roadmap: ahensia')}>{['all', ...roadmapAgencies].map(agency => <button type="button" key={agency} aria-pressed={roadmapAgency === agency} className={roadmapAgency === agency ? civicSelectedPill : civicPill} onClick={() => setRoadmapAgency(agency)}>{agency === 'all' ? local('Lahat ng scholarship', 'All scholarships', 'Tanan nga scholarship', 'Amin a scholarship') : agency}</button>)}</div>
            {(roadmapQuery || roadmapAgency !== 'all') && <button type="button" className={civicSecondary} onClick={() => { setRoadmapQuery(''); setRoadmapAgency('all'); }}>{local('I-clear ang roadmap filter', 'Clear roadmap filter', 'I-clear ang filter sa roadmap', 'I-clear ti filter ti roadmap')}</button>}
            <p role="status" className="text-sm tabular-nums text-slate-600">{primaryMatches.length + supplementalMatches.length} {local('scholarship match', 'scholarship matches', 'scholarship match', 'scholarship match')}</p>
            {(roadmapQuery || roadmapAgency !== 'all') && !primaryMatches.length && !supplementalMatches.length && <p className="text-sm">{local('Walang tugma sa roadmap filter. Subukan ang ibang pangalan o i-clear ang filter.', 'No roadmap matches. Try another name or clear the filter.', 'Walay mitakdo sa filter. Sulayi ang laing ngalan o i-clear ang filter.', 'Awan ti nagparis iti filter. Padasen ti sabali a nagan wenno i-clear ti filter.')}</p>}
          </div>
          <h2 className="text-xl font-bold">{local('Tatlong Hakbang: Action Roadmap', 'Three-step Action Roadmap', 'Tulo ka Lakang: Action Roadmap', 'Tallo nga Addang: Action Roadmap')}</h2>
          {result.tuitionProgram && <ActionRoadmapStepCard step={1} title={local('Libreng Tuition / Voucher sa Paaralan', 'Free Tuition / School Voucher', 'Libreng Tuition / Voucher sa Eskwelahan', 'Libre a Tuition / Voucher iti Eskuwaan')} amount={result.directTuitionRelief} open>
            <h3 className="text-lg font-bold">{result.tuitionProgram.name}</h3>
            <ol className="list-decimal space-y-2 pl-5">{result.tuitionProgram.steps.map(item => <li key={item}>{item}</li>)}</ol>
            <p>{result.tuitionProgram.stackingRule}</p><p className="text-xs">{result.tuitionProgram.statutoryBasis}; {result.tuitionProgram.verifiedAsOf}</p>
            <a href={result.tuitionProgram.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center text-blue-900 underline focus-ring">{local('Opisyal na source at application guidance', 'Official source and application guidance', 'Opisyal nga tinubdan ug giya sa aplikasyon', 'Opisial a nagtaudan ken giya iti aplikasion')}</a>
          </ActionRoadmapStepCard>}
          {!result.tuitionProgram && <ActionRoadmapStepCard step={1} title={local('Libreng Tuition / Voucher sa Paaralan', 'Free Tuition / School Voucher', 'Libreng Tuition / Voucher sa Eskwelahan', 'Libre a Tuition / Voucher iti Eskuwaan')} open><p>{local('Kumpirmahin sa registrar kung may libreng tuition o voucher na sakop ng iyong school at antas.', 'Ask the registrar whether your school and level have a free tuition or voucher pathway.', 'Kumpirmaha sa registrar kon aduna bay libreng tuition o voucher nga sakop sa eskwelahan.', 'Kumpirmaran iti registrar no adda libre a tuition wenno voucher nga adda iti eskuwaan.')}</p></ActionRoadmapStepCard>}
          <ActionRoadmapStepCard step={2} title={local('Cash Allowance at Scholarship', 'Cash Allowance and Scholarships', 'Cash Allowance ug mga Scholarship', 'Cash Allowance ken dagiti Scholarship')} open>
            <p className="text-sm text-slate-600">{local('Pumili ng isang primary scholarship. Naka-rank ayon sa annual cash; hiwalay ang tuition at one-time items.', 'Choose one primary scholarship. Ranked by annual cash; tuition and one-time items are separate.', 'Pagpili og usa ka nag-unang scholarship. Naka-rank sumala sa tinuig nga cash; lahi ang tuition ug one-time items.', 'Agpili iti maysa a kangrunaan a scholarship. Naka-rank sigun iti tinawen a cash; naiduma ti tuition ken one-time items.')}</p>
            {primaryMatches.length ? primaryMatches.map((match, index) => renderMatch(match, index)) : <p className="rounded-xl border border-[#E2DFD6] bg-white p-4 text-sm">{result.primaryPrograms.length > 0 ? local('May eligible na primary scholarship, pero walang tumugma sa kasalukuyang filter. Baguhin o i-clear ang filter para makita ang mga ito.', 'Eligible primary scholarships exist, but none match the current filter. Change or clear the filter to see them.', 'Adunay kwalipikadong scholarship apan walay mitakdo sa filter.', 'Addaan kualipikado a scholarship ngem awan ti nagparis iti filter.') : result.tuitionProgram ? local('Ang pangunahing tulong mo ngayon ay ang Tuition Relief / Voucher sa Unang Hakbang. Tingnan ang LGU at DSWD na dagdag na tulong sa ibaba.', 'Your main benefit now is the Tuition Relief / Voucher in the First Step. Check LGU and DSWD additional support below.', 'Ang imong pangunang tabang karon mao ang Tuition Relief sa Unang Lakang.', 'Ti kangrunaan a tulongmo ita ket ti Tuition Relief iti Umuna nga Addang.') : local('Wala pang primary match sa iyong inputs. Tingnan ang lahat ng programa o makipag-usap sa school scholarship desk.', 'No primary match for these inputs. Review all programs or contact the school scholarship desk.', 'Wala pay primary match. Tan-awa ang tanan nga programa o pakig-istorya sa scholarship desk.', 'Awan pay ti primary match. Kitaen amin a programa wenno makisarita iti scholarship desk.')}</p>}
          </ActionRoadmapStepCard>
          <ActionRoadmapStepCard step={3} title={local('Dagdag na Tulong at Printable Packet', 'Additional Support and Printable Packet', 'Dugang nga Tabang ug Printable Packet', 'Nayon a Tulong ken Printable Packet')} open>
            {supplementalMatches.map((match, index) => renderMatch(match, index, true))}
            {result.supplementalPrograms.length === 0 && <p className="text-sm text-slate-600">{local('Walang supplemental match sa kasalukuyang profile. Maaari kang magtanong sa LGU o school desk tungkol sa ibang lokal na tulong.', 'No supplemental match for the current profile. Ask the LGU or school desk about other local assistance.', 'Walay supplemental match sa kasamtangang profile. Mahimong mangutana sa LGU o school desk bahin sa lokal nga tabang.', 'Awan ti supplemental match iti agdama a profile. Mabalin ti agdamag iti LGU wenno school desk maipapan iti lokal a tulong.')}</p>}
            <PrintablePacketCallout language={language} buttonLabel={local('Buksan ang printable scholarship packet', 'Open printable scholarship packet', 'Ablihi ang printable nga scholarship packet', 'Lukatan ti printable a scholarship packet')} onPrint={onPrint} />
          </ActionRoadmapStepCard>
          <ShareChecklistCard text={buildEducationShareText(projectEducationShareInput(result, profile), language)} language={language} idPrefix="education-share" />
          <details className="rounded-2xl border border-[#E2DFD6] bg-white">
            <summary className="min-h-[44px] cursor-pointer p-4 font-semibold text-slate-900 focus-ring">{local('Pang-monitor ng Grado at Deadlines ng Scholarship (Optional)', 'Track grades and scholarship deadlines (Optional)', 'Pag-monitor sa grado ug deadline sa scholarship (Opsyonal)', 'Subaybayan dagiti grado ken deadline ti scholarship (Opsyonal)')}</summary>
            <div className="grid gap-4 border-t border-[#E2DFD6] p-4 lg:grid-cols-2">
              <GWATrackerCard language={language} />
              <ScholarshipCalendarCard language={language} />
            </div>
          </details>
          <details className="rounded-xl border border-[#E2DFD6] bg-white"><summary className="min-h-[44px] cursor-pointer p-4 font-bold focus-ring">{local('Lahat ng sakop na programa at requirements', 'All covered programs and requirements', 'Tanan nga sakop nga programa ug rekisito', 'Amin a sakop a programa ken kasapulan')}</summary><div className="space-y-5 p-4">{educationPrograms.map((program) => <article key={program.id} className="border-t border-[#E2DFD6] pt-4 text-sm leading-relaxed"><h3 className="font-bold">{program.name}</h3><p className="mt-2 tabular-nums">{program.benefits}</p><ul className="my-2 list-disc pl-5">{program.eligibility.map((item) => <li key={item}>{item}</li>)}</ul><a href={program.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center text-blue-900 underline focus-ring">{program.statutoryBasis}</a></article>)}</div></details>
          <LGUScholarshipDirectoryCard profile={profile} language={language} />
          <FirstTimeJobseekerCard
            profile={profile}
            language={language}
            writesBlocked={writesBlocked}
            onOpenPrintWorksheet={onOpenPrintWorksheet}
          />
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <CrossPillarBridgeCard pillar="medical" title={local('May gastusin o bayarin sa ospital ang pamilya?', 'Does your family have hospital expenses or bills?', 'Aduna bay bayronon sa ospital ang pamilya?', 'Adda kadi bayadan iti ospital ti pamilia?')}
              description={local('Gamitin ang 5-layer aid stacking para suriin ang PhilHealth, Malasakit Center, at PCSO MAP.', 'Use the five-layer aid sequence to review PhilHealth, Malasakit Center, and PCSO MAP options.', 'Gamita ang 5-layer aid stacking aron masusi ang PhilHealth, Malasakit Center, ug PCSO MAP.', 'Usaren ti 5-layer aid stacking a mangkita iti PhilHealth, Malasakit Center, ken PCSO MAP.')}
              benefit={local('PhilHealth + Malasakit + PCSO MAP; assessment ng ahensya ang susunod', 'PhilHealth + Malasakit + PCSO MAP; agency assessment applies', 'PhilHealth + Malasakit + PCSO MAP; assessment sa ahensya ang mosunod', 'PhilHealth + Malasakit + PCSO MAP; assessment ti ahensia ti sumaruno')}
              href="/?bridge=1" context={sharedContext} language={language} />
            <CrossPillarBridgeCard pillar="worker" title={local('Tulong para sa Nagtatrabahong Magulang o Estudyante', 'Support for a Working Parent or Student', 'Tabang alang sa Nagtrabaho nga Ginikanan o Estudyante', 'Tulong para iti Agtatrabaho a Nagannak wenno Estudiente')}
              description={local('Magtanong tungkol sa DOLE SPES, SSS Educational Assistance Loan Program (EALP), o OWWA ODSP.', 'Ask about DOLE SPES, the SSS Educational Assistance Loan Program (EALP), or OWWA ODSP.', 'Pangutana bahin sa DOLE SPES, SSS EALP, o OWWA ODSP.', 'Agdamag maipapan iti DOLE SPES, SSS EALP, wenno OWWA ODSP.')}
              benefit={local('May edad, kita, membership, school, at slot requirements', 'Age, income, membership, school, and slot requirements apply', 'Adunay edad, kita, membership, ug slot requirements', 'Adda edad, kita, membership, ken slot requirements')}
              href="/manggagawa?bridge=1" context={sharedContext} language={language} />
          </div>
        </div>}
      </div>
      {step === 3 && <div className="flex justify-start border-t border-[#E2DFD6] pt-4"><button type="button" className={secondaryButton} onClick={() => move(2)}><ArrowLeft aria-hidden="true" className="h-4 w-4" />{local('Bumalik', 'Back', 'Balik', 'Agsubli')}</button></div>}
    </form>
  </section>;
}
