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
  const [showYearError, setShowYearError] = useState(false);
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
  const local = (taglish: string, en: string, cebuano: string, hil: string, ilocano: string) =>
    ({ taglish, en, cebuano, hil, ilocano })[language];
  const tuitionBreakdownTitle = local('Kuwenta ng tulong sa matrikula', 'Live Tuition Relief Breakdown', 'Kuwenta sa tabang sa matrikula', 'Kuwenta sang bulig sa matrikula', 'Kuwenta ti tulong iti matrikula');
  const yearError = local(
    'Ilagay ang tamang grade o year level bago magpatuloy.',
    'Enter a valid grade or year level before continuing.',
    'Isulod ang hustong grado o tuig sa pag-eskwela sa dili pa mopadayon.',
    'Isulod ang husto nga grado ukon tuig sa pag-eskwela antes magpadayon.',
    'Ikabil ti umiso a grade wenno year level sakbay nga agtuloy.',
  );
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
        setShowYearError(true);
        return;
      }
    }
    restoredStepOnceRef.current = true;
    setShowYearError(false); setDirection(next > step ? 'forward' : 'backward'); setStepAnimating(true); setStep(next);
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
    <summary className="min-h-[44px] cursor-pointer p-4 font-semibold text-slate-900 focus-ring"><span className="block">{match.program.name}</span><span className="mt-1 block text-sm font-medium tabular-nums text-blue-900">{match.annualCashAmount === null ? local('Halaga ayon sa assessment / terms', 'Amount subject to assessment / terms', 'Kantidad sumala sa pagsusi o mga kondisyon', 'Kantidad suno sa pag-usisa ukon mga kondisyon', 'Gatad sigun iti assessment / terms') : `${money(match.annualCashAmount)} / ${local('taon o program cycle', 'year or program cycle', 'tuig o siklo sa programa', 'tuig ukon siklo sang programa', 'tawen wenno program cycle')}`}</span></summary>
    <div className="space-y-3 border-t border-[#E2DFD6] p-4 text-sm leading-relaxed text-slate-700">
      <p>{match.reason}</p><p className="font-semibold text-amber-800">{match.condition}</p>
      {match.tuitionAmount > 0 && <p className="tabular-nums">{local('Karagdagang tuition ceiling sa napiling award', 'Tuition ceiling within this award', 'Kinatas-ang dugang nga masakop sa matrikula sa napiling scholarship', 'Pinakadaku nga dugang nga masakop sa matrikula sa napili nga scholarship', 'Nayon a tuition ceiling iti napili nga award')}: {money(match.tuitionAmount)}</p>}
      {match.oneTimeAmount > 0 && <p className="tabular-nums">{local('One-time ceiling, hiwalay sa annual cash', 'One-time ceiling, separate from annual cash', 'Kinatas-ang usa ra ka higayon nga bayad, lahi sa tinuig nga kuwarta', 'Pinakadaku nga isa lang ka beses nga bayad, separado sa tuigan nga kuwarta', 'Maminpinsan a ceiling, naiduma iti tinawen a cash')}: {money(match.oneTimeAmount)}</p>}
      {match.requiresPrimaryProgram && <p>{local('Kailangan ang primary award', 'Requires primary award', 'Kinahanglan ang pangunang scholarship', 'Kinahanglan ang panguna nga scholarship', 'Kasapulan ti kangrunaan nga award')}: {match.requiresPrimaryProgram.toUpperCase()}. {local('Hindi idinadagdag sa ibang scholarship.', 'Not added to other scholarships.', 'Dili idugang sa ubang scholarship.', 'Wala ini ginadugang sa iban nga scholarship.', 'Saan a mainayon iti sabali a scholarship.')}</p>}
      <ol className="list-decimal space-y-1 pl-5">{match.program.steps.map((item) => <li key={item}>{item}</li>)}</ol>
      <p>{match.program.stackingRule}</p><p className="text-xs">{match.program.statutoryBasis}; {match.program.verifiedAsOf}</p>
      <a className="inline-flex min-h-[44px] items-center break-all font-semibold text-blue-900 underline focus-ring" href={match.program.sourceUrl} target="_blank" rel="noreferrer">{local('Opisyal na source at application guidance', 'Official source and application guidance', 'Opisyal nga tinubdan ug giya sa aplikasyon', 'Opisyal nga ginhalinan kag giya sa pag-aplay', 'Opisial a nagtaudan ken giya iti aplikasion')}</a>{match.program.additionalSources?.map((source) => <a key={source.url} className="flex min-h-[44px] items-center font-semibold text-blue-900 underline focus-ring" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>)}
      {!supplemental && <button type="button" className={secondaryButton} aria-pressed={profile.selectedPrimaryProgram === match.id} onClick={() => update('selectedPrimaryProgram', match.id)}>{profile.selectedPrimaryProgram === match.id ? local('Napili para sa print packet', 'Selected for print packet', 'Napili para sa mga papel nga i-imprinta', 'Napili para sa iprinta nga mga papeles', 'Napili para iti print packet') : local('Piliin para sa print packet', 'Choose for print packet', 'Pilia para sa mga papel nga i-imprinta', 'Pilion para sa iprinta nga mga papeles', 'Piliem para iti print packet')}</button>}
    </div>
  </details>;

  const stepHeader = <div className="space-y-4">
    <div>
      <h2 ref={heading} tabIndex={-1} className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 focus:outline-none"><GraduationCap aria-hidden="true" className="mr-2 inline h-5 w-5 text-blue-900" />{local('Hakbang', 'Step', 'Lakang', 'Tikang', 'Addang')} {step}: {local(['Paaralan at Tuition', 'Pamilya at Kwalipikasyon', 'Gabay sa Scholarship'][step - 1], ['School and Tuition', 'Family and Eligibility', 'Scholarship Roadmap'][step - 1], ['Eskwelahan ug Matrikula', 'Pamilya ug Kwalipikasyon', 'Giya sa Scholarship'][step - 1], ['Eskwelahan kag Matrikula', 'Pamilya kag Kwalipikasyon', 'Giya sa Scholarship'][step - 1], ['Eskuwaan ken Tuition', 'Pamilia ken Kualipikasion', 'Giya iti Scholarship'][step - 1])}</h2>
      <p className="mt-1 text-sm text-slate-600 leading-relaxed">{step === 1 ? local('Saan nag-aaral at magkano ang covered tuition at fees?', 'Where are you studying and what are your covered tuition and fees?', 'Asa ka nag-eskwela ug pila ang sakop nga matrikula ug ubang bayronon?', 'Sa diin ka nagaeskwela kag pila ang sakop nga matrikula kag iban nga balayran?', 'Sadino ti pageskuelaam ken mano ti covered a tuition ken bayadan?') : step === 2 ? local('Ano ang kita at kalagayan ng pamilya?', 'What are your family income and circumstances?', 'Unsa ang kita ug kahimtang sa pamilya?', 'Ano ang kita kag kahimtangan sang pamilya?', 'Ania ti sapul ken kasasaad ti pamilia?') : local('Suriin ang posibleng tulong at mga susunod na hakbang.', 'Review possible assistance and your next steps.', 'Susiha ang posibleng tabang ug mga mosunod nga lakang.', 'Usisaa ang posible nga bulig kag ang masunod nga mga tikang.', 'Padasen a kitaen ti posible a tulong ken dagiti sumaruno nga addang.')}</p>
    </div>
  </div>;

  return <section className="space-y-6">
    <WizardStepper currentStep={step} onStepChange={move} steps={[
      { title: local('Paaralan at Tuition', 'School and Tuition', 'Eskwelahan ug Matrikula', 'Eskwelahan kag Matrikula', 'Eskuwaan ken Tuition'), subtitle: local('Saan nag-aaral at magkano?', 'School and covered fees', 'Asa ka nag-eskwela ug pila ang bayronon?', 'Sa diin ka nagaeskwela kag pila ang balayran?', 'Sadino ti pageskuelaam ken mano?') },
      { title: local('Pamilya at Kwalipikasyon', 'Family and Eligibility', 'Pamilya ug Kwalipikasyon', 'Pamilya kag Kwalipikasyon', 'Pamilia ken Kualipikasion'), subtitle: local('Kita at sektor ng pamilya', 'Family income and circumstances', 'Kita ug kahimtang sa pamilya', 'Kita kag kahimtangan sang pamilya', 'Kiteb ken sektor ti pamilia') },
      { title: local('Gabay sa Scholarship', 'Scholarship Roadmap', 'Giya sa Scholarship', 'Giya sa Scholarship', 'Giya iti Scholarship'), subtitle: local('Tatlong hakbang sa tulong', 'Three steps to assistance', 'Tulo ka lakang sa tabang', 'Tatlo ka tikang sa pagkuha sang bulig', 'Tallo a bagi ti tulong') },
    ]} />

    <form autoComplete="off" className={stepAnimating ? 'overflow-x-clip motion-reduce:overflow-x-visible' : undefined} onSubmit={(event) => { event.preventDefault(); if (step < 3) move(step + 1); }}>
      <div key={step} onAnimationEnd={(event) => { if (event.target === event.currentTarget) setStepAnimating(false); }} className={`space-y-6 animate-step-enter ${direction === 'forward' ? 'step-enter-forward' : 'animate-step-enter-back step-enter-backward'}`}>
        {step === 1 && <section className={civicCard}>
          {stepHeader}
          <fieldset className="m-0 min-w-0 border-0 p-0 space-y-4"><legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Antas at paaralan', 'Level and school', 'Ang-ang ug tunghaan', 'Lebel kag eskwelahan', 'Tukad ken eskuwaan')}</legend><div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="edu-level" className={civicLabel}>{local('Antas ng pag-aaral', 'Education level', 'Ang-ang sa pagtungha', 'Lebel sang pag-eskwela', 'Tukad ti panagadal')}</label>
              <select autoComplete="off" id="edu-level" className={inputClass} value={profile.educationLevel} onChange={(event) => { const level = event.target.value as StudentEducationProfile['educationLevel']; onChange({ ...profile, educationLevel: level, yearLevel: level === 'jhs' ? 7 : level === 'shs' ? 11 : 1, selectedPrimaryProgram: '' }); }}>
                <option value="jhs">Junior High School (JHS: {local('Grade 7 hanggang 10', 'Grades 7 to 10', 'Grado 7 hangtod 10', 'Grado 7 tubtob 10', 'Grado 7 agingga 10')})</option>
                <option value="shs">Senior High School (SHS: {local('Grade 11 hanggang 12', 'Grades 11 to 12', 'Grado 11 hangtod 12', 'Grado 11 tubtob 12', 'Grado 11 agingga 12')})</option>
                <option value="college">{local('Kolehiyo / Unang degree', 'College / Undergraduate Degree', 'Kolehiyo / Unang degree', 'Kolehiyo / Una nga degree', 'Kolehio / Umuna a degree')}</option>
                <option value="tvet">TESDA {local('Teknikal-bokasyonal na pagsasanay', 'Tech-Voc / Skills Training', 'Teknikal-bokasyonal nga pagbansay', 'Teknikal-bokasyonal nga pagbansay', 'Teknikal-bokasional a panagsanay')} (TVET)</option>
                <option value="medicine">Doctor of Medicine{local(' (Medisina)', '', ' (Medisina)', ' (Medisina)', ' (Medisina)')}</option>
              </select>
              <p className="mt-1.5 text-xs text-slate-600">Junior High School (JHS, {local('Grade', 'Grades', 'Grado', 'Grado', 'Grado')} 7-10) · Senior High School (SHS, {local('Grade', 'Grades', 'Grado', 'Grado', 'Grado')} 11-12) · Technical-Vocational Education and Training (TVET)</p>
            </div>
            <div className="sm:col-span-2"><EducationSchoolAutocomplete id="edu-school-search" profile={profile} onChange={onChange} language={language} onSelect={() => setShowYearError(false)} /></div>
            <div>
              <label htmlFor="edu-school-type" className={civicLabel}>{local('Uri ng paaralan', 'School type', 'Klase sa eskwelahan', 'Klase sang eskwelahan', 'Kita ti eskuwaan')}</label>
              <select autoComplete="off" id="edu-school-type" className={inputClass} value={profile.schoolType} onChange={(event) => update('schoolType', event.target.value as StudentEducationProfile['schoolType'])}>
                <option value="public">{local('Pampublikong Paaralan', 'Public school', 'Publikong eskwelahan', 'Publiko nga eskwelahan', 'Pampubliko nga eskuelaan')} (DepEd Public School / TESDA Training Center)</option>
                <option value="suc_luc">{local('Pambansa o lokal na unibersidad/kolehiyo', 'State or local university/college', 'Unibersidad o kolehiyo sa nasod o lokal nga gobyerno', 'Unibersidad ukon kolehiyo sang estado ukon lokal nga gobyerno', 'Unibersidad wenno kolehio ti estado wenno lokal a gobierno')} (SUC / LUC, {local('hal.', 'e.g.', 'sama sa', 'pareho sang', 'kas iti')} UP, PUP, PLM)</option>
                <option value="private">{local('Pribadong paaralan, kolehiyo, o Tech-Voc program', 'Private school, college, or Tech-Voc program', 'Pribadong eskwelahan, kolehiyo, o programa sa teknik ug bokasyon', 'Pribado nga eskwelahan, kolehiyo, ukon programa sa teknik kag bokasyon', 'Pribado nga eskuelaan, kolehio, wenno teknikal-bokasional a programa')} (Higher Education Institution / HEI / Technical-Vocational Institution / TVI)</option>
              </select>
              <p className="mt-1.5 text-xs text-slate-600">{local('Piliin ang uri ng paaralang nakasaad sa enrollment record.', 'Choose the school type shown on your enrollment record.', 'Pilia ang klase sa eskwelahan nga nakasulat sa rekord sa pag-enrol.', 'Pilia ang klase sang eskwelahan nga yara sa rekord sang pag-enrol.', 'Pilien ti kita ti pagadalan a naisurat iti enrollment record.')}</p>
            </div>
            <div className="sm:col-span-2"><LocationHierarchyFields idPrefix="edu" value={profile} language={language} onChange={(location, updateMetadata) => onChange({ ...profile, province: location.province, cityMunicipality: location.cityMunicipality, barangay: location.barangay, ...(updateMetadata ? { location: location.locationTier, regionalDailyWage: profile.regionalDailyWageManual ? profile.regionalDailyWage : location.regionalDailyWage } : {}) } as LocatedEducationProfile)} /></div>
            <details className="rounded-xl border border-[#E2DFD6] bg-white p-3"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-900 focus-ring">{local('I-edit ang klasipikasyon ng lugar ng paaralan (Optional)', 'Edit the school location category (Optional)', 'Usba ang klasipikasyon sa dapit sa eskwelahan (Opsyonal)', 'Bag-uhon ang klase sang lugar sang eskwelahan (Opsyonal)', 'Baliwan ti klasipasion ti lokasion ti eskuelaan (Opsyonal)')}</summary><div className="mt-2"><label htmlFor="edu-location" className={civicLabel}>{local('Klasipikasyon ng lugar ng paaralan (School Location Tier)', 'School location classification (School Location Tier)', 'Klasipikasyon sa lokasyon sa eskwelahan', 'Klase sang lugar sang eskwelahan', 'Klasipikasion ti ayan ti eskuwaan')}</label><select autoComplete="off" id="edu-location" className={inputClass} value={profile.location} onChange={(event) => {
              const location = event.target.value as StudentEducationProfile['location'];
              const resolvedWage = getProvince(profile.province ?? '')
                ? resolveLocationMetadata(profile.province ?? '', profile.cityMunicipality).regionalDailyWage
                : profile.regionalDailyWage;
              const regionalDailyWage = profile.regionalDailyWageManual || !resolvedWage ? profile.regionalDailyWage : resolvedWage;
              onChange({ ...profile, location, regionalDailyWage });
            }}><option value="NCR">Metro Manila (National Capital Region / NCR)</option><option value="HUC">{local('Malaking Lungsod sa labas ng National Capital Region (NCR): Highly Urbanized City (HUC), hal. Cebu, Davao, Baguio', 'Highly Urbanized City (HUC) outside the National Capital Region (NCR), e.g. Cebu, Davao, Baguio', 'Dakong dakbayan gawas sa NCR (HUC), sama sa Cebu, Davao, Baguio', 'Daku nga siyudad sa guwa sang NCR (HUC), pareho sang Cebu, Davao, Baguio', 'Dakkel a Siudad iti ruar ti NCR (HUC), e.g. Cebu, Davao, Baguio')}</option><option value="other">{local('Ibang lungsod o bayan (Other City / Municipality)', 'Other city or municipality', 'Uban pang dakbayan o munisipyo', 'Iban nga siyudad ukon banwa', 'Sabali a siudad wenno ili')}</option></select><p className="mt-2 text-xs text-slate-600">{local('Awtomatikong sumusunod sa lokasyon sa itaas. Kumpirmahin ang school classification at lokal na rate.', 'Follows the location above. Confirm the school classification and local wage rate.', 'Awtomatiko kining mosunod sa lugar sa ibabaw. Kumpirmaha ang klase sa eskwelahan ug lokal nga suhol.', 'Awtomatiko ini nga nagasunod sa lugar sa ibabaw. Kumpirmaha ang klase sang eskwelahan kag lokal nga suweldo.', 'Awtomatiko a sumursurot iti lokasion iti ngato. Kumpirmaran ti klasipikasion ti eskuwaan ken lokal a sueldo.')}</p></div></details>
            {numberField('annualTuitionAndFees', 'edu-tuition', local('Covered tuition at fees bawat taon (PHP)', 'Covered annual tuition and fees (PHP)', 'Sakop nga matrikula ug ubang bayronon matag tuig (PHP)', 'Sakop nga matrikula kag iban nga balayran kada tuig (PHP)', 'Covered a tuition ken bayadan tunggal tawen (PHP)'))}
            {numberField('gwa', 'edu-gwa', local('General Weighted Average / Kabuuang Grado (GWA %)', 'General Weighted Average (GWA %)', 'General Weighted Average / Kinatibuk-ang Grado (GWA %)', 'General Weighted Average / Kabilugan nga Grado (GWA %)', 'General Weighted Average / Dagup a Grado (GWA %)'), 100)}
            {numberField('yearLevel', 'edu-year', local('Grade o taon sa pag-aaral', 'Grade / year level', 'Grado o tuig sa pag-eskwela', 'Grado ukon tuig sa pag-eskwela', 'Grado wenno tawen ti panagadal'), profile.educationLevel === 'jhs' ? 10 : profile.educationLevel === 'shs' ? 12 : 8, profile.educationLevel === 'jhs' ? 7 : profile.educationLevel === 'shs' ? 11 : 1)}
          </div><p className="mt-3 text-xs leading-relaxed text-slate-600">{local('Ilagay ang covered fees lamang; PHP0 kung libre na. Hindi kasama ang dorm, pagkain, multa o ibang hindi covered na gastos.', 'Enter covered fees only; PHP0 if already free. Exclude lodging, food, penalties and other uncovered costs.', 'Isulod lang ang sakop nga bayronon. Ibutang ang PHP0 kon libre na. Dili apil ang dormitoryo, pagkaon, multa o ubang gasto nga dili sakop.', 'Isulod lang ang sakop nga balayran. Ibutang ang PHP0 kon libre na. Wala labot ang dormitoryo, pagkaon, multa ukon iban nga wala nasakop.', 'Ikabil laeng dagiti covered a bayadan; PHP0 no libreton. Saan a karaman ti pagnaedan, taraon, multa wenno saan a covered.')}</p><div className="mt-4">{checkbox('schoolParticipates', 'edu-school-participates', local('Kumpirmado ng school na kasali ito sa programa', 'School confirms program participation / recognition', 'Gikumpirma sa eskwelahan nga apil kini sa programa', 'Ginkumpirma sang eskwelahan nga sakop ini sang programa', 'Pinatalgedan ti eskuwaan a makipaset iti programa'))}</div></fieldset>
          {profile.educationLevel === 'jhs' && checkbox('isExistingEsc', 'edu-existing-esc', local('May Education Service Contracting (ESC) tuition subsidy ng DepEd-PEAC mula Grade 7 (para sa nagpapatuloy na estudyante)', 'Existing Education Service Contracting (ESC) tuition subsidy from DepEd-PEAC since Grade 7 (for continuing students)', 'Adunay tabang sa matrikula gikan sa Education Service Contracting (ESC) sa DepEd-PEAC sukad sa Grade 7 (para sa nagpadayong estudyante)', 'May bulig sa matrikula halin sa Education Service Contracting (ESC) sang DepEd-PEAC halin Grade 7 (para sa nagapadayon nga estudyante)', 'Addaan iti ESC tuition subsidy manipud Grade 7'))}
          {((profile.educationLevel === 'jhs' && profile.yearLevel > 7 && profile.isExistingEsc) || (profile.educationLevel === 'shs' && profile.yearLevel === 12 && profile.hasSHSVoucher)) && <div className="rounded-xl border border-[#E2DFD6] bg-white p-4">{numberField('previousAnnualGrant', 'edu-previous-grant', local('Kumpirmadong original annual grant (PHP; 0 kung hindi alam)', 'Confirmed original annual grant (PHP; 0 if unknown)', 'Kumpirmadong orihinal nga tinuig nga tabang (PHP; 0 kon wala mahibaloi)', 'Kumpirmado nga orihinal nga tuigan nga bulig (PHP; 0 kon wala nahibaluan)', 'Pinatalgedan nga orihinal a tinawen a grant (PHP; 0 no saan nga ammo)'))}<p className="mt-2 text-xs text-slate-600">{local('Hindi tataas ang voucher sa paglipat sa mas mahal na lokasyon. Kumpirmahin sa school ang continuing grant.', 'A transfer to a higher-value location does not increase your voucher. Confirm the continuing grant with the school.', 'Dili modako ang voucher kon mobalhin sa mas mahal nga lugar. Kumpirmaha sa eskwelahan ang nagpadayong tabang.', 'Wala nagataas ang voucher kon magsaylo sa mas mahal nga lugar. Kumpirmaha sa eskwelahan ang nagapadayon nga bulig.', 'Saan a ngumato ti voucher no umakar iti nangina a lokasion. Kumpirmaran iti eskuwaan.')}</p></div>}{profile.educationLevel === 'shs' && <div className="border-t border-[#E2DFD6] pt-6"><fieldset className="m-0 min-w-0 border-0 p-0 space-y-4"><legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Voucher sa Senior High School (SHS)', 'Senior High School (SHS) voucher', 'Voucher sa Senior High School (SHS)', 'Voucher para sa Senior High School (SHS)', 'Voucher iti Senior High School (SHS)')}</legend><label htmlFor="edu-voucher-category" className="block text-sm font-bold">{local('Kumpirmadong voucher category', 'Confirmed voucher category', 'Kumpirmadong klase sa voucher', 'Kumpirmado nga klase sang voucher', 'Pinatalgedan a voucher category')}</label><select autoComplete="off" id="edu-voucher-category" className={inputClass} value={profile.voucherCategory} onChange={(event) => update('voucherCategory', event.target.value as StudentEducationProfile['voucherCategory'])}><option value="none">{local('Hindi pa kumpirmado', 'Not yet confirmed', 'Wala pa makumpirma', 'Wala pa makumpirma', 'Saan pay a pinatalgedan')}</option><option value="public_jhs">{local('Nakapagtapos sa pampublikong Junior High, may Education Service Contracting (ESC) grant, o pumasa sa Alternative Learning System (ALS) / Placement Test (PEPT)', 'Completed public Junior High, held an Education Service Contracting (ESC) grant, or passed the Alternative Learning System (ALS) / Placement Test (PEPT)', 'Nakatapos sa publikong Junior High, adunay tabang gikan sa Education Service Contracting (ESC), o nakapasar sa Alternative Learning System (ALS) / Placement Test (PEPT)', 'Nakatapos sa publiko nga Junior High, may bulig halin sa Education Service Contracting (ESC), ukon nakapasar sa Alternative Learning System (ALS) / Placement Test (PEPT)', 'Nakalpas iti pampubliko a Junior High, adda ESC, wenno nakapasa iti Alternative Learning System (ALS) / Placement Test (PEPT)')}</option><option value="esc">{local('Nagtapos sa pribadong Junior High na may Education Service Contracting (ESC) tuition subsidy', 'Completed private Junior High with an Education Service Contracting (ESC) tuition subsidy', 'Nakatapos sa pribadong Junior High nga adunay tabang sa matrikula gikan sa Education Service Contracting (ESC)', 'Nakatapos sa pribado nga Junior High nga may bulig sa matrikula halin sa Education Service Contracting (ESC)', 'Nakalpas iti pribado a Junior High nga addaan ESC subsidy')}</option><option value="approved_private">{local('Naaprubahang aplikante ng voucher sa pribadong Junior High na walang Education Service Contracting (ESC) grant', 'Approved private Junior High voucher applicant without an Education Service Contracting (ESC) grant', 'Giaprobahang aplikante sa voucher sa pribadong Junior High nga walay tabang gikan sa Education Service Contracting (ESC)', 'Naaprubahan nga aplikante sang voucher sa pribado nga Junior High nga wala sing bulig halin sa Education Service Contracting (ESC)', 'Naaprobaran nga aplikante iti pribado a Junior High nga awan ESC-na')}</option></select>{checkbox('hasSHSVoucher', 'edu-existing-shs', local('May voucher sa Grade 11 (kailangan para sa Grade 12)', 'Used a voucher in Grade 11 (required for Grade 12)', 'Nakagamit og voucher sa Grade 11 (kinahanglan para sa Grade 12)', 'Nakagamit sang voucher sa Grade 11 (kinahanglan para sa Grade 12)', 'Addaan voucher iti Grade 11 (kasapulan para Grade 12)'))}</fieldset></div>}
          <LiveReliefBreakdownBox title={tuitionBreakdownTitle} rows={[
            { label: local('Covered tuition at fees', 'Covered tuition and fees', 'Sakop nga matrikula ug ubang bayronon', 'Sakop nga matrikula kag iban nga balayran', 'Covered a tuition ken bayadan'), amount: profile.annualTuitionAndFees },
            { label: local('Less: Automatic Tuition Relief / Voucher', 'Less: Automatic Tuition Relief / Voucher', 'Ibawas: Awtomatikong Tabang sa Matrikula / Voucher', 'Ibuhin: Awtomatiko nga Bulig sa Matrikula / Voucher', 'Kessayan: Awtomatiko a Tuition Relief / Voucher'), amount: result.directTuitionRelief, testId: 'education-relief' },
            { label: local('Net Remaining Tuition', 'Net Remaining Tuition', 'Nabiling Bayronon sa Matrikula', 'Nabilin nga Matrikula nga Bayaran', 'Mabati a Bayadan iti Tuition'), amount: result.netRemainingTuitionBalance, testId: 'education-balance', isResult: true },
          ]} note={local('Covered fees lamang. School at ahensya ang magkukumpirma ng tulong.', 'Covered fees only. Schools and agencies confirm assistance.', 'Sakop nga bayronon lang. Ang eskwelahan ug ahensya ang mokumpirma sa tabang.', 'Sakop nga balayran lang. Ang eskwelahan kag ahensya ang makumpirma sang bulig.', 'Covered fees laeng. Eskuwaan ken ahensia ti mangkumpirma ti tulong.')} />
          <div className="border-t border-[#E2DFD6] pt-6"><fieldset className="m-0 min-w-0 border-0 p-0 space-y-4"><legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Pangunahing kwalipikasyon', 'Basic eligibility', 'Pangunang kwalipikasyon', 'Panguna nga kwalipikasyon', 'Kangrunaan a kualipikasion')}</legend>{checkbox('isFilipino', 'edu-filipino', local('Mamamayang Pilipino', 'Filipino citizen', 'Lungsoranong Pilipino', 'Pilipino nga pumuluyo', 'Umili a Filipino'))}{['college', 'tvet'].includes(profile.educationLevel) && checkbox('firstDegree', 'edu-first-degree', local('Unang college degree o post-secondary Technical-Vocational Education and Training (TVET) certificate (wala pang bachelor degree)', 'First undergraduate degree or post-secondary Technical-Vocational Education and Training (TVET) certificate', 'Unang degree sa kolehiyo o post-secondary Technical-Vocational Education and Training (TVET) nga sertipiko (wala pay bachelor degree)', 'Una nga degree sa kolehiyo ukon post-secondary Technical-Vocational Education and Training (TVET) nga sertipiko (wala pa sing bachelor degree)', 'Umuna a college degree wenno post-secondary TVET certificate'))}</fieldset></div>
          {showYearError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{yearError}</p>}
          <div className="flex flex-wrap justify-between gap-3 border-t border-[#E2DFD6] pt-4"><span /><button type="submit" className={primaryButton}>{local('Susunod', 'Next', 'Sunod', 'Sunod', 'Sumaruno')}<ArrowRight aria-hidden="true" className="h-4 w-4" /></button></div>
        </section>}
        {step === 2 && <section className={civicCard}>
          {stepHeader}
          <fieldset className="m-0 min-w-0 border-0 p-0 space-y-4">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-3">{local('Kita, pamilya, at pag-aaral', 'Income, family, and education', 'Kita, pamilya, ug pag-eskwela', 'Kita, pamilya, kag pag-eskwela', 'Kita, pamilya, ken panagadal')}</legend>
            {collegePathway && <div><EducationCourseAutocomplete id="edu-degree-program" profile={profile} onChange={onChange} language={language} onSelect={() => setShowYearError(false)} /></div>}
            <div className="grid gap-4 sm:grid-cols-2">
              {numberField('annualHouseholdIncome', 'edu-income', local('Kabuuang kita ng pamilya bawat taon (PHP)', 'Combined family income per year (PHP)', 'Kinatibuk-ang kita sa pamilya matag tuig (PHP)', 'Kabilugan nga kita sang pamilya kada tuig (PHP)', 'Dagup a kita ti pamilya tunggal tawen (PHP)'))}
              {numberField('age', 'edu-age', local('Edad ng estudyante', 'Student age', 'Edad sa estudyante', 'Edad sang estudyante', 'Tawen ti estudiente'), 100)}
              {collegePathway && <details className="rounded-xl border border-[#E2DFD6] bg-white p-3"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-900 focus-ring">{local('I-edit ang minimum wage sa lugar (Optional)', 'Edit the local minimum wage (Optional)', 'Usba ang minimum nga suhol sa lugar (Opsyonal)', 'Bag-uhon ang minimum nga suweldo sa lugar (Opsyonal)', 'Baliwan ti lokal a minimum wage (Opsyonal)')}</summary><div className="mt-2">{numberField('regionalDailyWage', 'edu-daily-wage', local('Sahod bawat araw sa lugar mo (PHP; 0 kung hindi alam)', 'Local daily wage (PHP; 0 if unknown)', 'Suhol matag adlaw sa inyong lugar (PHP; 0 kon wala masayod)', 'Suweldo kada adlaw sa inyo lugar (PHP; 0 kon wala nahibaluan)', 'Sueldo tunggal aldaw iti ayanyo (PHP; 0 no saan nga ammo)'))}</div></details>}
              {profile.educationLevel === 'tvet' && numberField('trainingDays', 'edu-training-days', local('Mga araw ng training na aprubado', 'Approved training days', 'Mga adlaw sa pagbansay nga giaprobahan', 'Mga adlaw sang pagbansay nga gin-aprubahan', 'Dagiti aldaw ti training a naaprobaran'), 365)}
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <section aria-labelledby="edu-family-card" className="rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 space-y-3">
                <h3 id="edu-family-card" className="font-bold text-slate-900">{local('1. Tungkol sa Pamilya at Kalagayan', '1. About Your Family and Circumstances', '1. Bahin sa Pamilya ug Kahimtang', '1. Ang Pamilya kag Kahimtangan', '1. Maipapan iti Pamilya ken Kasasaad')}</h3>
                <div className="grid gap-3">
                  {checkbox('is4PsOrListahanan', 'edu-4ps', local('May 4Ps o Listahanan record ang pamilya', 'Family has a 4Ps or Listahanan record', 'Adunay rekord ang pamilya sa 4Ps o Listahanan', 'May rekord ang pamilya sa 4Ps ukon Listahanan', 'Addaan ti pamilya iti rekord ti 4Ps wenno Listahanan'))}
                  {collegePathway && checkbox('noLocalSUC', 'edu-no-suc', local('Pribadong kolehiyo kami at walang pampublikong unibersidad o kolehiyo sa bayan', 'We use a private college and have no public university or college in our town', 'Pribado ang kolehiyo ug walay pampublikong unibersidad o kolehiyo sa lungsod', 'Pribado ang kolehiyo kag wala sing publiko nga unibersidad ukon kolehiyo sa banwa', 'Pribado ti kolehio ken awan ti pampubliko a unibersidad wenno kolehio iti ili'))}
                  {checkbox('isPWD', 'edu-pwd', local('May kapansanan ang estudyante (PWD)', 'Student has a disability (PWD)', 'Adunay kapansanan ang estudyante (PWD)', 'May kapansanan ang estudyante (PWD)', 'Addaan iti disabilidad ti estudiente (PWD)'))}
                  {checkbox('isSoloParentDependent', 'edu-solo-parent', local('Anak o dependent ng solo parent', 'Child or dependent of a solo parent', 'Anak o gisuportahan sa solo parent', 'Anak ukon ginasustentuhan sang solo parent', 'Anak wenno dependent ti solo parent'))}
                  {checkbox('isOWWADependent', 'edu-owwa', local('Dependent ng Overseas Filipino Worker (OFW)', 'Dependent of an Overseas Filipino Worker (OFW)', 'Gisuportahan sa Overseas Filipino Worker (OFW)', 'Ginasustentuhan sang Overseas Filipino Worker (OFW)', 'Dependent ti Overseas Filipino Worker (OFW)'))}
                  {checkbox('isCoconutFarmerDependent', 'edu-coconut', local('Magsasaka ng niyog o dependent na rehistrado sa PCA', 'Coconut farmer or dependent registered with PCA', 'Mag-uuma og lubi o iyang gisuportahan nga nakarehistro sa PCA', 'Manugtanom sang lubi ukon iya ginasustentuhan nga nakarehistro sa PCA', 'Mannalon ti niog wenno dependent a nakarehistro iti PCA'))}
                  {checkbox('isGSISDependent', 'edu-gsis', local('Anak o dependent ng kawani ng gobyerno (GSIS)', 'Child or dependent of a government employee (GSIS)', 'Anak o gisuportahan sa empleyado sa gobyerno (GSIS)', 'Anak ukon ginasustentuhan sang empleyado sang gobyerno (GSIS)', 'Anak wenno dependent ti empleado ti gobyerno (GSIS)'))}
                  {checkbox('hasFamilyCrisis', 'edu-crisis', local('May mabigat na krisis sa pamilya ngayon', 'Family is facing a serious crisis now', 'Naay dakong krisis sa pamilya karon', 'May mabug-at nga krisis ang pamilya subong', 'Addaan iti napigsa a krisis ti pamilya ita'))}
                </div>
                {profile.isOWWADependent && <div className="space-y-3 rounded-xl bg-white p-3">{checkbox('owwaActive', 'edu-owwa-active', local('Aktibo ang membership sa OWWA', 'OWWA membership is active', 'Aktibo ang pagkamiyembro sa OWWA', 'Aktibo ang pagkamiyembro sa OWWA', 'Aktibo ti membership iti OWWA'))}{checkbox('isDeceasedOFWDependent', 'edu-owwa-deceased', local('Pumanaw na miyembro ng OWWA ang magulang na OFW', 'The OFW parent was an OWWA member and has died', 'Miyembro sa OWWA ang ginikanan nga OFW nga namatay na', 'Ang ginikanan nga OFW nga nagtaliwan na miyembro sang OWWA', 'Pimmusay a kameng ti OWWA ti nagannak nga OFW'))}{numberField('ofwMonthlySalaryUSD', 'edu-ofw-salary', local('Buwanang sahod ng OFW (USD; 0 kung hindi alam)', 'OFW monthly salary (USD; 0 if unknown)', 'Bulanan nga suhol sa OFW (USD; 0 kon wala masayod)', 'Bulanon nga suweldo sang OFW (USD; 0 kon wala nahibaluan)', 'Bulanan a sueldo ti OFW (USD; 0 no saan nga ammo)'))}</div>}
                {profile.isGSISDependent && <div>{numberField('gsisSalaryGrade', 'edu-gsis-sg', local('Salary grade ng magulang sa GSIS', 'Parent GSIS salary grade', 'Salary grade sa ginikanan sa GSIS', 'Salary grade sang ginikanan sa GSIS', 'Salary grade ti nagannak iti GSIS'), 33)}</div>}
              </section>
              <section aria-labelledby="edu-course-card" className="rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 space-y-3">
                <h3 id="edu-course-card" className="font-bold text-slate-900">{local('2. Tungkol sa Grado at Kurso', '2. About Your Grade and Course', '2. Bahin sa Grado ug Kurso', '2. Ang Grado kag Kurso', '2. Maipapan iti Grado ken Kurso')}</h3>
                <div className="grid gap-3">
                  {collegePathway && checkbox('isIncomingFreshman', 'edu-incoming', local('Papasok pa lang sa unang taon ng college', 'Starting the first year of college', 'Mosulod pa lang sa unang tuig sa kolehiyo', 'Masulod pa lang sa una nga tuig sa kolehiyo', 'Rugrugian pay laeng ti umuna a tawen ti college'))}
                  {collegePathway && checkbox('isTop10PublicHS', 'edu-top10', local('Nagtapos sa Top 10 ng pampublikong high school', 'Graduated in the top 10 of a public high school', 'Nakahuman sa Top 10 sa pampublikong high school', 'Nakatapos nga lakip sa Top 10 sang publiko nga high school', 'Nakalpas iti Top 10 ti pampubliko a high school'))}
                  {collegePathway && checkbox('priorityCourse', 'edu-priority-course', local('Kursong prayoridad sa agham, teknolohiya, engineering, o math (STEM)', 'Course on the science, technology, engineering, or math (STEM) priority list', 'Prayoridad nga kurso sa siyensiya, teknolohiya, enhinyeriya, o matematika (STEM)', 'Ginaprayoridad nga kurso sa siyensya, teknolohiya, enhinyeriya, ukon matematika (STEM)', 'Kurso a prayoridad iti science, technology, engineering, wenno math (STEM)'))}
                  {collegePathway && checkbox('isSTEMGraduateOrTop5', 'edu-stem-rank', local('STEM strand graduate o kabilang sa Top 5% ng ibang strand', 'STEM strand graduate or in the top 5% of another strand', 'Nakahuman sa STEM strand o apil sa Top 5% sa laing strand', 'Nakatapos sa STEM strand ukon lakip sa Top 5% sang iban nga strand', 'Nakalpas iti STEM strand wenno adda iti Top 5% ti sabali a strand'))}
                  {collegePathway && checkbox('dostQualifiedSchool', 'edu-dost-school', local('Kumpirmado ng DOST na sakop ang school at kurso', 'DOST confirms the school and course qualify', 'Gikumpirma sa DOST nga kwalipikado ang eskwelahan ug kurso', 'Ginkumpirma sang DOST nga sakop ang eskwelahan kag kurso', 'Pinatalgedan ti DOST a kualipikado ti eskuelaan ken kurso'))}
                  {collegePathway && checkbox('willingReturnService', 'edu-return-service', local('Handang pumirma sa kasunduan na magtrabaho rito pagkatapos mag-aral', 'Willing to sign an agreement to work here after studying', 'Andam mopirma sa kasabotan nga motrabaho dinhi human mag-eskwela', 'Handa magpirma sang kasugtanan nga magtrabaho diri pagkatapos mag-eskwela', 'Sagana a pumirma iti tulag a nagtrabaho ditoy kalpasan ti panagadal'))}
                  {checkbox('hasOtherNationalScholarship', 'edu-other-award', local('May natatanggap nang ibang national scholarship', 'Already receiving another national scholarship', 'Nakadawat na og laing nasodnong scholarship', 'Nagabaton na sang iban nga nasyonal nga scholarship', 'Umaw-awat iti sabali a national scholarship'))}
                  {profile.educationLevel === 'tvet' && checkbox('hasNC3OrHigher', 'edu-nc3', local('May TESDA National Certificate III (NC III) o mas mataas', 'Has a TESDA National Certificate III (NC III) or higher', 'Adunay TESDA National Certificate III (NC III) o mas taas', 'May TESDA National Certificate III (NC III) ukon mas mataas', 'Addaan iti TESDA National Certificate III (NC III) wenno nangatngato'))}
                  {collegePathway && checkbox('needsLicensureReimbursement', 'edu-licensure', local('Nagtapos sa TES at may resibo ng board exam', 'TES graduate with a board exam receipt', 'Nakahuman sa TES ug adunay resibo sa board exam', 'Nakatapos sa TES kag may resibo sang board exam', 'Nakalpas iti TES ken addaan resibo ti board exam'))}
                  {collegePathway && checkbox('withinResidencyLimit', 'edu-residency', local('Regular na estudyante at hindi pa lampas sa takdang taon ng kurso', 'Regular student still within the usual program duration', 'Regular nga estudyante ug wala pa molapas sa gitakdang gidugayon sa kurso', 'Regular nga estudyante kag wala pa nakalampuwas sa gintalana nga tion sang kurso', 'Regular nga estudiente ken saan pay a nalablabes iti kadawyan a kaatiddog ti kurso'))}
                </div>
                {collegePathway && profile.isCoconutFarmerDependent && <div className="rounded-xl bg-white p-3">{checkbox('coconutPriorityCourse', 'edu-coconut-course', local('Kursong pang-agrikultura o niyog sa prayoridad ng PCA', 'Agriculture or coconut course on PCA’s priority list', 'Kurso sa agrikultura o paglubi nga prayoridad sa PCA', 'Kurso sa agrikultura ukon paglubi nga ginaprayoridad sang PCA', 'Kurso a pang-agrikultura wenno niog iti listaan ti prayoridad ti PCA'))}</div>}
              </section>
            </div>
          </fieldset>
          <LiveReliefBreakdownBox title={tuitionBreakdownTitle} rows={[{ label: local('Covered tuition at fees', 'Covered tuition and fees', 'Sakop nga matrikula ug ubang bayronon', 'Sakop nga matrikula kag iban nga balayran', 'Covered a tuition ken bayadan'), amount: profile.annualTuitionAndFees }, { label: local('Less: Automatic Tuition Relief / Voucher', 'Less: Automatic Tuition Relief / Voucher', 'Ibawas: Awtomatikong Tabang sa Matrikula / Voucher', 'Ibuhin: Awtomatiko nga Bulig sa Matrikula / Voucher', 'Kessayan: Awtomatiko a Tuition Relief / Voucher'), amount: result.directTuitionRelief, testId: 'education-relief' }, { label: local('Net Remaining Tuition', 'Net Remaining Tuition', 'Nabiling Bayronon sa Matrikula', 'Nabilin nga Matrikula nga Bayaran', 'Mabati a Bayadan iti Tuition'), amount: result.netRemainingTuitionBalance, testId: 'education-balance', isResult: true }]} note={local('Covered fees lamang. School at ahensya ang magkukumpirma ng tulong.', 'Covered fees only. Schools and agencies confirm assistance.', 'Sakop nga bayronon lang. Ang eskwelahan ug ahensya ang mokumpirma sa tabang.', 'Sakop nga balayran lang. Ang eskwelahan kag ahensya ang makumpirma sang bulig.', 'Covered fees laeng. Eskuwaan ken ahensia ti mangkumpirma ti tulong.')} />
          {showYearError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{yearError}</p>}
          <div className="flex flex-wrap justify-between gap-3 border-t border-[#E2DFD6] pt-4"><button type="button" className={secondaryButton} onClick={() => move(1)}><ArrowLeft aria-hidden="true" className="h-4 w-4" />{local('Bumalik', 'Back', 'Balik', 'Balik', 'Agsubli')}</button><button type="submit" className={primaryButton}>{local('Tingnan ang mga programa', 'See possible programs', 'Tan-awa ang mga programa', 'Tan-awa ang mga programa', 'Kitaen dagiti programa')}<ArrowRight aria-hidden="true" className="h-4 w-4" /></button></div>
        </section>}
        {step === 3 && <div className="space-y-6">
          <QuickStartActionCard pillar="education" language={language} organizationName={profile.schoolName} />
          <PlainLanguageGlossaryCard pillar="education" language={language} />
          <section className={civicCard}>
            {stepHeader}
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{local('Handa na ang inyong gabay', 'Your guide is ready', 'Andam na ang imong giya', 'Handa na ang imo giya', 'Sagananton ti giyayo')}</span>
            <p className="text-sm leading-relaxed text-slate-600">{local('Gabay lang ang halaga; ahensya ang magpapasya sa approval at pondo. Nasa device lang ang iyong impormasyon.', 'Estimates only; agencies decide approval and funding. Your information stays on this device.', 'Banabana ra ang kantidad. Ang ahensya ang modesisyon sa pag-apruba ug pondo. Sa imong aparato ra ang impormasyon.', 'Banabana lang ang kantidad. Ang ahensya ang magadesisyon sa pag-apruba kag pondo. Sa aparato mo lang ang imo impormasyon.', 'Tantiya laeng ti gatad; ahensia ti mangikeddeng ti pammalubos ken pondo. Adda laeng iti ramit ti impormasionmo.')}</p>
          <div className="grid gap-3 sm:grid-cols-3" aria-live="polite" aria-atomic="true">{[
            [local('Libre o bawas sa tuition', 'Free or reduced tuition', 'Libre o diskwento sa matrikula', 'Libre ukon bawas sa matrikula', 'Libre wenno bawas iti tuition'), result.directTuitionRelief, 'education-relief'],
            [local('Natitirang babayaran', 'Remaining covered fees', 'Nabilin nga bayronon', 'Nabilin nga balayran', 'Mabati a bayadan'), result.netRemainingTuitionBalance, 'education-balance'],
            [local('Posibleng cash allowance / taon', 'Possible annual cash allowance', 'Posibleng tabang nga kuwarta matag tuig', 'Posible nga bulig nga kuwarta kada tuig', 'Posible a cash allowance / tawen'), result.bestPrimaryAnnualStipend, 'education-primary'],
          ].map(([label, amount, testId]) => <div key={testId} className="rounded-xl border border-[#E2DFD6] bg-white p-4 animate-relief-pillar animate-cascade-item relief-pillar"><p className="text-sm text-slate-600">{label}</p><p data-testid={testId} className="mt-2 break-words text-xl font-bold tabular-nums text-slate-900">{money(Number(amount))}</p></div>)}</div>
          </section>
          <details className="rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900"><summary className="min-h-[44px] cursor-pointer p-4 font-semibold focus-ring">{local('Bakit ito mahalaga? / Batas at Paalala', 'Why this matters / Rules and reminders', 'Nganong importante kini? / Balaod ug Pahimangno', 'Ngaa importante ini? / Mga Lagda kag Pahanumdom', 'Apay a napateg daytoy? / Linteg ken Palagip')}</summary><div className="space-y-2 px-4 pb-4 leading-relaxed">{result.advisories.map((item) => <p key={item}>{item}</p>)}</div></details>
          <div className={civicCard}>
            <label htmlFor="education-roadmap-search" className={civicLabel}>{local('Hanapin ang scholarship o ahensya', 'Find a scholarship or agency', 'Pangitaa ang scholarship o ahensya', 'Pangitaa ang scholarship ukon ahensya', 'Biroken ti scholarship wenno ahensia')}</label>
            <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-slate-500" /><input autoComplete="off" id="education-roadmap-search" type="search" className={`${civicInput} pl-10`} value={roadmapQuery} onChange={event => setRoadmapQuery(event.target.value)} /></div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={local('Roadmap: ahensya', 'Roadmap agencies', 'Mga ahensya sa giya', 'Mga ahensya sa giya', 'Roadmap: ahensia')}>{['all', ...roadmapAgencies].map(agency => <button type="button" key={agency} aria-pressed={roadmapAgency === agency} className={roadmapAgency === agency ? civicSelectedPill : civicPill} onClick={() => setRoadmapAgency(agency)}>{agency === 'all' ? local('Lahat ng scholarship', 'All scholarships', 'Tanan nga scholarship', 'Tanan nga scholarship', 'Amin a scholarship') : agency}</button>)}</div>
            {(roadmapQuery || roadmapAgency !== 'all') && <button type="button" className={civicSecondary} onClick={() => { setRoadmapQuery(''); setRoadmapAgency('all'); }}>{local('I-clear ang roadmap filter', 'Clear roadmap filter', 'Tangtanga ang filter sa giya', 'Kuhaa ang filter sa giya', 'I-clear ti filter ti roadmap')}</button>}
            <p role="status" className="text-sm tabular-nums text-slate-600">{primaryMatches.length + supplementalMatches.length} {local('scholarship match', 'scholarship matches', 'ka scholarship ang nahiangay', 'ka scholarship ang nagakaigo', 'scholarship match')}</p>
            {(roadmapQuery || roadmapAgency !== 'all') && !primaryMatches.length && !supplementalMatches.length && <p className="text-sm">{local('Walang tugma sa roadmap filter. Subukan ang ibang pangalan o i-clear ang filter.', 'No roadmap matches. Try another name or clear the filter.', 'Walay nahiangay sa filter. Sulayi ang laing ngalan o tangtanga ang filter.', 'Wala sing nagakaigo sa filter. Sulayi ang iban nga ngalan ukon kuhaa ang filter.', 'Awan ti nagparis iti filter. Padasen ti sabali a nagan wenno i-clear ti filter.')}</p>}
          </div>
          <h2 className="text-xl font-bold">{local('Tatlong Hakbang: Action Roadmap', 'Three-step Action Roadmap', 'Tulo ka Lakang sa Pagkuha og Tabang', 'Tatlo ka Tikang sa Pagkuha sang Bulig', 'Tallo nga Addang: Action Roadmap')}</h2>
          {result.tuitionProgram && <ActionRoadmapStepCard language={language} step={1} title={local('Libreng Tuition / Voucher sa Paaralan', 'Free Tuition / School Voucher', 'Libreng Matrikula / Voucher sa Eskwelahan', 'Libre nga Matrikula / Voucher sa Eskwelahan', 'Libre a Tuition / Voucher iti Eskuwaan')} amount={result.directTuitionRelief} open>
            <h3 className="text-lg font-bold">{result.tuitionProgram.name}</h3>
            <ol className="list-decimal space-y-2 pl-5">{result.tuitionProgram.steps.map(item => <li key={item}>{item}</li>)}</ol>
            <p>{result.tuitionProgram.stackingRule}</p><p className="text-xs">{result.tuitionProgram.statutoryBasis}; {result.tuitionProgram.verifiedAsOf}</p>
            <a href={result.tuitionProgram.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center text-blue-900 underline focus-ring">{local('Opisyal na source at application guidance', 'Official source and application guidance', 'Opisyal nga tinubdan ug giya sa aplikasyon', 'Opisyal nga ginhalinan kag giya sa pag-aplay', 'Opisial a nagtaudan ken giya iti aplikasion')}</a>
          </ActionRoadmapStepCard>}
          {!result.tuitionProgram && <ActionRoadmapStepCard language={language} step={1} title={local('Libreng Tuition / Voucher sa Paaralan', 'Free Tuition / School Voucher', 'Libreng Matrikula / Voucher sa Eskwelahan', 'Libre nga Matrikula / Voucher sa Eskwelahan', 'Libre a Tuition / Voucher iti Eskuwaan')} open><p>{local('Kumpirmahin sa registrar kung may libreng tuition o voucher na sakop ng iyong school at antas.', 'Ask the registrar whether your school and level have a free tuition or voucher pathway.', 'Pangutan-a ang registrar kon sakop ba sa libreng matrikula o voucher ang imong eskwelahan ug ang-ang.', 'Pamangkuta ang registrar kon ang imo eskwelahan kag lebel sakop sang libre nga matrikula ukon voucher.', 'Kumpirmaran iti registrar no adda libre a tuition wenno voucher nga adda iti eskuwaan.')}</p></ActionRoadmapStepCard>}
          <ActionRoadmapStepCard language={language} step={2} title={local('Cash Allowance at Scholarship', 'Cash Allowance and Scholarships', 'Tabang nga Kuwarta ug mga Scholarship', 'Bulig nga Kuwarta kag mga Scholarship', 'Cash Allowance ken dagiti Scholarship')} open>
            <p className="text-sm text-slate-600">{local('Pumili ng isang primary scholarship. Naka-rank ayon sa annual cash; hiwalay ang tuition at one-time items.', 'Choose one primary scholarship. Ranked by annual cash; tuition and one-time items are separate.', 'Pili og usa ka pangunang scholarship. Gisunod ang listahan sumala sa tinuig nga kuwarta. Lahi ang matrikula ug ang tabang nga usa ra ka higayon.', 'Pili sang isa ka panguna nga scholarship. Ginpasunod ang lista suno sa tuigan nga kuwarta. Separado ang matrikula kag ang bulig nga isa lang ka beses.', 'Agpili iti maysa a kangrunaan a scholarship. Naka-rank sigun iti tinawen a cash; naiduma ti tuition ken one-time items.')}</p>
            {primaryMatches.length ? primaryMatches.map((match, index) => renderMatch(match, index)) : <p className="rounded-xl border border-[#E2DFD6] bg-white p-4 text-sm">{result.primaryPrograms.length > 0 ? local('May eligible na primary scholarship, pero walang tumugma sa kasalukuyang filter. Baguhin o i-clear ang filter para makita ang mga ito.', 'Eligible primary scholarships exist, but none match the current filter. Change or clear the filter to see them.', 'Adunay pangunang scholarship nga mahimo nimong maaplayan, apan walay nahiangay sa kasamtangang filter. Usba o tangtanga ang filter aron makita kini.', 'May panguna nga scholarship nga mahimo mo maaplayan, pero wala sing nagakaigo sa filter subong. Bag-uha ukon kuhaa ang filter para makita ini.', 'Addaan kualipikado a scholarship ngem awan ti nagparis iti filter.') : result.tuitionProgram ? local('Ang pangunahing tulong mo ngayon ay ang Tuition Relief / Voucher sa Unang Hakbang. Tingnan ang LGU at DSWD na dagdag na tulong sa ibaba.', 'Your main benefit now is the Tuition Relief / Voucher in the First Step. Check LGU and DSWD additional support below.', 'Ang imong pangunang tabang karon mao ang tabang sa matrikula o voucher sa Unang Lakang. Tan-awa sa ubos ang dugang nga tabang gikan sa LGU ug DSWD.', 'Ang panguna mo nga bulig subong amo ang bulig sa matrikula ukon voucher sa Una nga Tikang. Tan-awa sa idalom ang dugang nga bulig halin sa LGU kag DSWD.', 'Ti kangrunaan a tulongmo ita ket ti Tuition Relief iti Umuna nga Addang.') : local('Wala pang primary match sa iyong inputs. Tingnan ang lahat ng programa o makipag-usap sa school scholarship desk.', 'No primary match for these inputs. Review all programs or contact the school scholarship desk.', 'Wala pay pangunang scholarship nga nahiangay sa imong gisulod. Tan-awa ang tanang programa o pakig-istorya sa scholarship desk sa eskwelahan.', 'Wala pa sing panguna nga scholarship nga nagakaigo sa imo ginsulod. Tan-awa ang tanan nga programa ukon pakig-istorya sa scholarship desk sang eskwelahan.', 'Awan pay ti primary match. Kitaen amin a programa wenno makisarita iti scholarship desk.')}</p>}
          </ActionRoadmapStepCard>
          <ActionRoadmapStepCard language={language} step={3} title={local('Dagdag na Tulong at Printable Packet', 'Additional Support and Printable Packet', 'Dugang nga Tabang ug mga Papel nga Ma-imprinta', 'Dugang nga Bulig kag mga Papeles nga Maiprinta', 'Nayon a Tulong ken Printable Packet')} open>
            {supplementalMatches.map((match, index) => renderMatch(match, index, true))}
            {result.supplementalPrograms.length === 0 && <p className="text-sm text-slate-600">{local('Walang supplemental match sa kasalukuyang profile. Maaari kang magtanong sa LGU o school desk tungkol sa ibang lokal na tulong.', 'No supplemental match for the current profile. Ask the LGU or school desk about other local assistance.', 'Walay dugang nga programa nga nahiangay sa imong gisulod karon. Mahimo kang mangutana sa LGU o sa eskwelahan bahin sa ubang lokal nga tabang.', 'Wala sing dugang nga programa nga nagakaigo sa imo ginsulod subong. Mahimo ka mamangkot sa LGU ukon sa eskwelahan parte sa iban nga lokal nga bulig.', 'Awan ti supplemental match iti agdama a profile. Mabalin ti agdamag iti LGU wenno school desk maipapan iti lokal a tulong.')}</p>}
            <PrintablePacketCallout language={language} buttonLabel={local('Buksan ang printable scholarship packet', 'Open printable scholarship packet', 'Ablihi ang mga papel sa scholarship nga ma-imprinta', 'Abrihi ang mga papeles sang scholarship nga maiprinta', 'Lukatan ti printable a scholarship packet')} onPrint={onPrint} />
          </ActionRoadmapStepCard>
          <ShareChecklistCard text={buildEducationShareText(projectEducationShareInput(result, profile), language)} language={language} idPrefix="education-share" />
          <details className="rounded-2xl border border-[#E2DFD6] bg-white">
            <summary className="min-h-[44px] cursor-pointer p-4 font-semibold text-slate-900 focus-ring">{local('Pang-monitor ng Grado at Deadlines ng Scholarship (Optional)', 'Track grades and scholarship deadlines (Optional)', 'Pagsubay sa Grado ug mga Deadline sa Scholarship (Opsyonal)', 'Pagsubay sang Grado kag mga Deadline sang Scholarship (Opsyonal)', 'Subaybayan dagiti grado ken deadline ti scholarship (Opsyonal)')}</summary>
            <div className="grid gap-4 border-t border-[#E2DFD6] p-4 lg:grid-cols-2">
              <GWATrackerCard language={language} />
              <ScholarshipCalendarCard language={language} />
            </div>
          </details>
          <details className="rounded-xl border border-[#E2DFD6] bg-white"><summary className="min-h-[44px] cursor-pointer p-4 font-bold focus-ring">{local('Lahat ng sakop na programa at requirements', 'All covered programs and requirements', 'Tanan nga sakop nga programa ug rekisito', 'Tanan nga sakop nga programa kag mga kinahanglanon', 'Amin a sakop a programa ken kasapulan')}</summary><div className="space-y-5 p-4">{educationPrograms.map((program) => <article key={program.id} className="border-t border-[#E2DFD6] pt-4 text-sm leading-relaxed"><h3 className="font-bold">{program.name}</h3><p className="mt-2 tabular-nums">{program.benefits}</p><ul className="my-2 list-disc pl-5">{program.eligibility.map((item) => <li key={item}>{item}</li>)}</ul><a href={program.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center text-blue-900 underline focus-ring">{program.statutoryBasis}</a></article>)}</div></details>
          <LGUScholarshipDirectoryCard profile={profile} language={language} />
          <FirstTimeJobseekerCard
            profile={profile}
            language={language}
            writesBlocked={writesBlocked}
            onOpenPrintWorksheet={onOpenPrintWorksheet}
          />
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <CrossPillarBridgeCard pillar="medical" title={local('May gastusin o bayarin sa ospital ang pamilya?', 'Does your family have hospital expenses or bills?', 'Aduna bay gasto o bayronon sa ospital ang pamilya?', 'May gasto ukon balayran sa ospital ang pamilya?', 'Adda kadi bayadan iti ospital ti pamilia?')}
              description={local('Gamitin ang 5-layer aid stacking para suriin ang PhilHealth, Malasakit Center, at PCSO MAP.', 'Use the five-layer aid sequence to review PhilHealth, Malasakit Center, and PCSO MAP options.', 'Gamita ang lima ka lakang sa paghan-ay sa tabang para masusi ang PhilHealth, Malasakit Center, ug PCSO MAP.', 'Gamita ang lima ka tikang sa paghan-ay sang bulig para mausisa ang PhilHealth, Malasakit Center, kag PCSO MAP.', 'Usaren ti 5-layer aid stacking a mangkita iti PhilHealth, Malasakit Center, ken PCSO MAP.')}
              benefit={local('PhilHealth + Malasakit + PCSO MAP; assessment ng ahensya ang susunod', 'PhilHealth + Malasakit + PCSO MAP; agency assessment applies', 'PhilHealth + Malasakit + PCSO MAP. Pagsusi sa ahensya ang sunod.', 'PhilHealth + Malasakit + PCSO MAP. Ang ahensya ang magausisa sunod.', 'PhilHealth + Malasakit + PCSO MAP; assessment ti ahensia ti sumaruno')}
              href="/?bridge=1" context={sharedContext} language={language} />
            <CrossPillarBridgeCard pillar="worker" title={local('Tulong para sa Nagtatrabahong Magulang o Estudyante', 'Support for a Working Parent or Student', 'Tabang alang sa Nagtrabaho nga Ginikanan o Estudyante', 'Bulig para sa Ginikanan ukon Estudyante nga Nagatrabaho', 'Tulong para iti Agtatrabaho a Nagannak wenno Estudiente')}
              description={local('Magtanong tungkol sa DOLE SPES, SSS Educational Assistance Loan Program (EALP), o OWWA ODSP.', 'Ask about DOLE SPES, the SSS Educational Assistance Loan Program (EALP), or OWWA ODSP.', 'Pangutana bahin sa DOLE SPES, SSS Educational Assistance Loan Program (EALP), o OWWA ODSP.', 'Mamangkot parte sa DOLE SPES, SSS Educational Assistance Loan Program (EALP), ukon OWWA ODSP.', 'Agdamag maipapan iti DOLE SPES, SSS EALP, wenno OWWA ODSP.')}
              benefit={local('May edad, kita, membership, school, at slot requirements', 'Age, income, membership, school, and slot requirements apply', 'Adunay mga kinahanglanon sa edad, kita, pagkamiyembro, eskwelahan, ug bakanteng puwesto', 'May mga kinahanglanon sa edad, kinitaan, pagkamiyembro, eskwelahan, kag bakante nga puwesto', 'Adda edad, kita, membership, ken slot requirements')}
              href="/manggagawa?bridge=1" context={sharedContext} language={language} />
          </div>
        </div>}
      </div>
      {step === 3 && <div className="flex justify-start border-t border-[#E2DFD6] pt-4"><button type="button" className={secondaryButton} onClick={() => move(2)}><ArrowLeft aria-hidden="true" className="h-4 w-4" />{local('Bumalik', 'Back', 'Balik', 'Balik', 'Agsubli')}</button></div>}
    </form>
  </section>;
}
