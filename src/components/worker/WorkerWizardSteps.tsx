import type { ReactNode } from 'react';
import { Search, CheckCircle2 } from 'lucide-react';
import { civicCard, civicLabel, civicInput, civicPrimary, civicSecondary, civicPill, civicSelectedPill } from '@/components/shared/civicStyles';
import { LocationHierarchyFields } from '@/components/shared/LocationHierarchyFields';
import { LiveReliefBreakdownBox, ActionRoadmapStepCard, PrintablePacketCallout } from '@/components/shared/CivicStepCards';
import { PlainLanguageGlossaryCard, QuickStartActionCard } from '@/components/shared/PlainLanguageGuide';
import { CrossPillarBridgeCard } from '@/components/shared/CrossPillarBridgeCard';
import { ShareChecklistCard } from '@/components/shared/ShareChecklistCard';
import { buildWorkerShareText, projectWorkerShareInput } from '@/lib/shareChecklist';
import { OFWCaseTrackerCard } from '@/components/worker/OFWCaseTrackerCard';
import { WorkerJobLossPlaybookCard } from '@/components/worker/WorkerJobLossPlaybookCard';
import type { WorkerWorksheetSelection } from '@/lib/pdfGenerator';
import type { Language } from '@/lib/i18n';
import type { WorkerProfileInput, WorkerScenario } from '@/types/worker';
import { calculateWorkerBenefitsAndLoans } from '@/lib/workerBenefitsCalculator';
import type { OFWCaseRecord } from '@/lib/ofwTracker';
import type { WorkerWorksheetFields } from '@/lib/storage';

const control = civicInput;
const button = civicSecondary;
const peso = (n: number) => new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(n);
export type LocatedWorkerProfile = WorkerProfileInput & { province?: string; cityMunicipality?: string; barangay?: string; hasDisabilityOrDependent?: boolean };


type PensionFormulaUsed = 'formula1' | 'formula2' | 'guaranteed_min' | 'lump_sum' | 'gsis_bmp';

interface WorkerWizardStepsProps {
  step: number;
  profile: LocatedWorkerProfile;
  onChange: (profile: LocatedWorkerProfile) => void;
  language: Language;
  local: (taglish: string, en: string, cebuano: string, hil: string, ilocano: string) => string;
  ageLabel: string;
  ageHint: string;
  pensionText: Record<string, string>;
  sectorLabels: Record<WorkerProfileInput['sector'], Record<Language, string>>;
  localizedPensionExplanation: (formulaUsed: PensionFormulaUsed, language: Language) => string;
  update: <K extends keyof WorkerProfileInput>(key: K, value: WorkerProfileInput[K]) => void;
  resetSalaryCredits: () => void;
  resetPagibigTAV: () => void;
  ofwCase: OFWCaseRecord | null;
  updateOFWCase: (record: OFWCaseRecord) => void;
  ofwCaseStorageError: boolean;
  roadmapQuery: string;
  setRoadmapQuery: (query: string) => void;
  roadmapAgency: string;
  setRoadmapAgency: (agency: string) => void;
  stepHeader: ReactNode;
  worksheet: WorkerWorksheetFields;
  onWorksheetChange: (fields: WorkerWorksheetFields) => void;
  onOpenPrintWorksheet?: (selection?: WorkerWorksheetSelection) => void;
}

export function WorkerWizardSteps({
  step, profile, onChange, language, local, ageLabel, ageHint, pensionText,
  sectorLabels, localizedPensionExplanation, update, resetSalaryCredits,
  resetPagibigTAV, ofwCase, updateOFWCase, ofwCaseStorageError, roadmapQuery,
  setRoadmapQuery, roadmapAgency, setRoadmapAgency, stepHeader, worksheet, onWorksheetChange, onOpenPrintWorksheet,
}: WorkerWizardStepsProps) {
  const scenarioTitles: Record<WorkerScenario, string> = {
    loans: local('Emergency cash / calamity loan', 'Emergency cash / calamity loan', 'Dinaliang kuwarta / utang para sa kalamidad', 'Madali nga kuwarta / hulam para sa kalamidad', 'Emerhensia a kuarta / loan para iti kalamidad'),
    maternity: local('Maternity at salary differential', 'Maternity and salary differential', 'Pagpanganak ug dugang nga sweldo', 'Pagpanganak kag dugang nga suweldo', 'Panaganak ken nayon a sueldo'),
    sickness: local("Sakit o aksidente sa trabaho (Employees' Compensation / EC claim)", "Work-related sickness or accident (Employees' Compensation / EC claim)", "Sakit o aksidente tungod sa trabaho (Employees' Compensation / EC)", "Sakit ukon aksidente tungod sa trabaho (Employees' Compensation / EC)", "Sakit wenno aksidente a gapu iti trabaho (Employees' Compensation / EC)"),
    unemployment: local('Natanggal / nagsara ang kompanya', 'Involuntary separation / company closure', 'Natangtang sa trabaho / nagsira ang kompanya', 'Natanggal sa trabaho / nagsira ang kompanya', 'Natanggal iti trabaho / nagsardeng ti kompania'),
    wages: local('Hindi nabayarang sahod / final pay', 'Unpaid wages / final pay', 'Wala mabayring sweldo / kataposang bayad', 'Wala mabayaran nga suweldo / katapusan nga bayad', 'Di nabayadan a sueldo / maudi a bayad'),
    livelihood: local('Puhunan at livelihood grant', 'Capital and livelihood grant', 'Puhunan ug tabang sa panginabuhian', 'Puhunan kag bulig sa pangabuhian', 'Puhunan ken tulong iti pagbiagan'),
    funeral: local('Funeral at survivor claims', 'Funeral and survivor claims', 'Tabang sa paglubong ug claim sa nahibiling pamilya', 'Bulig sa lubong kag claim sang nabilin nga pamilya', 'Tulong iti ponpon ken claim ti nabati a pamilia'),
    pension_savings: pensionText.title,
  };
  const result = calculateWorkerBenefitsAndLoans(profile);
  const payrollSchedule = profile.payrollSchedule === 'five_day_week' || profile.payrollSchedule === 'monthly_paid'
    ? profile.payrollSchedule : 'six_day_week';
  const sharedContext = {
    province: profile.province,
    cityMunicipality: profile.cityMunicipality,
    barangay: profile.barangay,
    regionalDailyWage: profile.regionalDailyWage,
    ...(profile.sector === 'ofw' ? { isOFW: true } : {}),
    sourcePillar: 'worker' as const,
  };
  const query = roadmapQuery.trim().toLowerCase();
  const roadmapAgencies = [...new Set(result.matchedPrograms.map(program => program.agency))];
  const matchedPrograms = result.matchedPrograms.filter(program => (roadmapAgency === 'all' || program.agency === roadmapAgency) && `${program.name} ${program.agency}`.toLowerCase().includes(query));
  const visibleLoans = profile.scenario === 'loans' ? result.loans.filter(loan => (!query || loan.name.toLowerCase().includes(query)) && (roadmapAgency === 'all' || loan.name.toLowerCase().includes(roadmapAgency.split(' ')[0].toLowerCase()))) : [];
  function numeric(key: keyof WorkerProfileInput, label: string, hint?: string, max?: number) {
    const current = Number(profile[key]);
    const displayValue = current === 0 ? '' : current;
    return <div key={key}>
      <label htmlFor={`worker-${key}`} className={civicLabel}>{label}</label>
      <input id={`worker-${key}`} type="number" inputMode="decimal" min="0" max={max} step="any" placeholder="0" autoComplete="off"
        className={`${control} text-base sm:text-sm`} value={displayValue} onChange={e => {
          const raw = e.target.value;
          const parsed = raw === '' ? 0 : Number(raw);
          update(key, (Number.isFinite(parsed) ? Math.max(0, parsed) : 0) as never);
        }} />
      {hint && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
    </div>;
  }
  function wageNumeric(key: keyof WorkerProfileInput, label: string, hint: string, max?: number, step = 'any') {
    const current = Number(profile[key] ?? 0);
    const displayValue = current === 0 ? '' : current;
    return <div key={key}>
      <label htmlFor={`worker-${key}`} className={civicLabel}>{label}</label>
      <input id={`worker-${key}`} type="number" inputMode="decimal" min="0" max={max} step={step} placeholder="0" autoComplete="off"
        className={`${control} text-base sm:text-sm`} value={displayValue} onChange={event => {
          const raw = event.target.value;
          const entered = raw === '' ? 0 : Number(raw);
          const bounded = Number.isFinite(entered) ? Math.max(0, max === undefined ? entered : Math.min(max, entered)) : 0;
          update(key, bounded as never);
        }} />
      <p className="mt-1 text-xs text-slate-600">{hint}</p>
    </div>;
  }
  function pensionNumeric(id: string, label: string, value: number, min: number, max: number | undefined,
    step: string, setValue: (value: number) => void, hint?: string) {
    const displayValue = value === 0 ? '' : value;
    return <div key={id}>
      <label htmlFor={id} className={civicLabel}>{label}</label>
      <input id={id} type="number" inputMode="decimal" min={min} max={max} step={step} placeholder="0" autoComplete="off" className={`${control} text-base sm:text-sm`} value={displayValue}
        onChange={event => {
          const raw = event.target.value;
          const entered = raw === '' ? 0 : Number(raw);
          setValue(Number.isFinite(entered) ? Math.max(0, max === undefined ? entered : Math.min(max, entered)) : 0);
        }} />
      {hint && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
    </div>;
  }
  function check(key: keyof WorkerProfileInput, label: string) {
    return <label key={key} htmlFor={`worker-${key}`} className={`flex items-center gap-3 min-h-[44px] rounded-xl border p-3 text-sm ${profile[key] ? 'border-blue-600 bg-blue-50/50 text-blue-900' : 'border-[#E2DFD6] bg-white'}`}>
      <input id={`worker-${key}`} type="checkbox" autoComplete="off" checked={Boolean(profile[key])}
        onChange={e => update(key, e.target.checked as never)} className="h-5 w-5 shrink-0 accent-blue-900 focus-ring" />{label}
    </label>;
  }
  const government = profile.sector === 'government';
  const resultLabels = {
    governmentLeave: local('Bayad sa leave ng kawani ng gobyerno', 'Government paid leave equivalent', 'Katumbas nga bayad sa leave sa kawani sa gobyerno', 'Katumbas nga bayad sa leave sang empleyado sang gobyerno', 'Katupag a bayad ti leave ti empleado ti gobyerno'),
    maternity: local('Benepisyo sa maternity ng SSS', 'SSS maternity', 'Benepisyo sa SSS sa pagpanganak', 'Benepisyo sang SSS sa pagpanganak', 'Benepisio ti SSS iti panaganak'),
    differential: local('Dagdag na maternity pay mula sa employer', 'Employer salary differential', 'Dugang nga sweldo sa maternity leave gikan sa employer', 'Dugang nga suweldo sa maternity leave halin sa employer', 'Nayon a sueldo iti maternity leave manipud iti employer'),
    sssClaim: local('Regular na claim sa SSS', 'Regular SSS claim', 'Regular nga claim sa SSS', 'Regular nga claim sa SSS', 'Regular a claim iti SSS'),
    ecClaim: local('Hiwalay na claim sa Employees’ Compensation (EC)', 'Separate Employees’ Compensation (EC) claim', 'Lahing claim sa Employees’ Compensation (EC)', 'Separado nga claim sa Employees’ Compensation (EC)', 'Naisina a claim iti Employees’ Compensation (EC)'),
    ecMedical: local('Aprubadong bayad-pabalik ng Employees’ Compensation (EC) sa gastusing medikal', 'Approved Employees’ Compensation (EC) medical reimbursement', 'Giaprobahang bayad pabalik sa medikal nga gasto gikan sa Employees’ Compensation (EC)', 'Gin-aprubahan nga bayad pabalik sa medikal nga gasto halin sa Employees’ Compensation (EC)', 'Naaprobaran a panagsubli ti medikal a gastos manipud iti Employees’ Compensation (EC)'),
    totalClaims: local('Kabuuan ng magkahiwalay na claim', 'Total separate claims', 'Kinatibuk-an sa managlahing claim', 'Kabilugan sang separado nga mga claim', 'Dagup dagiti naisina a claim'),
    funeral: local('Regular na tulong sa libing', 'Regular funeral', 'Regular nga tabang sa paglubong', 'Regular nga bulig sa lubong', 'Regular a tulong iti ponpon'),
    ecFuneral: local('Hiwalay na tulong sa libing mula sa Employees’ Compensation (EC)', 'Separate Employees’ Compensation (EC) funeral benefit', 'Lahing tabang sa paglubong gikan sa Employees’ Compensation (EC)', 'Separado nga bulig sa lubong halin sa Employees’ Compensation (EC)', 'Naisina a tulong iti ponpon manipud iti Employees’ Compensation (EC)'),
    proceeds: local('Tinatayang matatanggap', 'Estimated proceeds', 'Gibanabanang madawat nga kantidad', 'Ginabanabana nga mabaton nga kantidad', 'Naipagarup a maawat a gatad'),
    tupad: local('Tinatayang sahod sa TUPAD', 'TUPAD work-pay illustration', 'Gibanabanang sweldo sa TUPAD', 'Ginabanabana nga suweldo sa TUPAD', 'Naipagarup a sueldo iti TUPAD'),
    bpbh: local('Posibleng tulong mula sa OWWA BPBH', 'OWWA BPBH candidate grant', 'Posibleng tabang gikan sa OWWA BPBH', 'Posible nga bulig halin sa OWWA BPBH', 'Posible a tulong manipud iti OWWA BPBH'),
    unemployment: local('Benepisyo ng SSS sa nawalan ng trabaho', 'SSS unemployment', 'Benepisyo sa SSS sa nawad-an og trabaho', 'Benepisyo sang SSS sa nadulaan sang trabaho', 'Benepisio ti SSS iti napukawan iti trabaho'),
    perDay: local('araw', 'day', 'adlaw', 'adlaw', 'aldaw'),
    month: local('Buwan', 'Month', 'Bulan', 'Bulan', 'Bulan'),
  };
  const previewRows = profile.scenario === 'maternity'
    ? government
      ? [{ label: resultLabels.governmentLeave, amount: result.maternity.governmentPaidLeave, isResult: true }]
      : [{ label: resultLabels.maternity, amount: result.maternity.sssBenefit }, { label: resultLabels.differential, amount: result.maternity.employerSalaryDifferential }]
    : profile.scenario === 'sickness'
        ? [{ label: resultLabels.sssClaim, amount: result.sickness.sssBenefit }, { label: resultLabels.ecClaim, amount: result.sickness.ecBenefit }, { label: resultLabels.ecMedical, amount: result.sickness.ecMedicalReimbursement }, { label: resultLabels.totalClaims, amount: result.sickness.combinedBenefit, isResult: true }]
    : profile.scenario === 'funeral'
      ? [{ label: resultLabels.funeral, amount: result.funeral.regularBenefit }, { label: resultLabels.ecFuneral, amount: result.funeral.ecBenefit }, { label: resultLabels.totalClaims, amount: result.funeral.combinedBenefit, isResult: true }]
    : profile.scenario === 'loans'
      ? result.loans.map(loan => ({ label: `${loan.name}: ${resultLabels.proceeds}`, amount: loan.netProceeds }))
      : [{ label: resultLabels.tupad, amount: result.livelihood.tupadEstimate }, { label: resultLabels.bpbh, amount: result.livelihood.bpbhGrant }, ...(profile.scenario === 'unemployment' ? [{ label: resultLabels.unemployment, amount: result.unemploymentBenefit }] : [])];
  function wageClaimsTable() {
    return <div className="min-w-0 overflow-hidden rounded-lg border border-[#E2DFD6] bg-white">
      <table className="w-full table-fixed text-xs tabular-nums">
        <caption className="sr-only">{local('Tinatayang itemized SEnA wage claim at legal na batayan', 'Estimated itemized SEnA wage claims and legal bases', 'Gibanabanang mga bahin sa SEnA claim ug basihanan sa balaod', 'Ginabanabana nga mga bahin sang SEnA claim kag basehan sa layi', 'Naipagarup a bukod-bukod a SEnA claim ken basaran iti linteg')}</caption>
        <colgroup><col className="w-2/3" /><col className="w-1/3" /></colgroup>
        <thead><tr className="border-b border-[#E2DFD6] text-left"><th scope="col" className="p-2">{local('Claim at batayan', 'Claim and basis', 'Claim ug basihanan', 'Claim kag basehan', 'Claim ken basaran')}</th><th scope="col" className="p-2 text-right">{local('Halaga', 'Amount', 'Kantidad', 'Kantidad', 'Gatad')}</th></tr></thead>
        <tbody>{result.wageClaims.breakdownItems.map(item => <tr key={item.label} className="border-b border-[#E2DFD6] last:border-0">
          <th scope="row" className="break-words p-2 text-left font-semibold">{item.label}<span className="mt-1 block font-normal text-slate-600">{item.basis}</span></th>
          <td className="break-words p-2 text-right">{peso(item.amount)}</td>
        </tr>)}</tbody>
        <tfoot><tr className="bg-[#FAF9F5] font-bold"><th scope="row" className="break-words p-2 text-left">{local('Kabuuang tantiya sa SEnA claim', 'Total estimated SEnA claim', 'Kinatibuk-ang banabana sa SEnA claim', 'Kabilugan nga banabana sang SEnA claim', 'Dagup a pagarup ti SEnA claim')}</th><td className="break-words p-2 text-right">{peso(result.wageClaims.totalClaim)}</td></tr></tfoot>
      </table>
    </div>;
  }
  return <>
        {step === 1 && <>
          <fieldset className="m-0 min-w-0 border-0 p-0 space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-700">{pensionText.choose}</legend>
            <div className="grid min-w-0 gap-2 sm:grid-cols-2" role="radiogroup" aria-label={pensionText.choose}>
              {(Object.keys(scenarioTitles) as WorkerScenario[]).map(scenario => <label key={scenario} className={`flex min-h-[44px] min-w-0 items-center gap-3 rounded-xl border p-3 text-sm ${profile.scenario === scenario ? 'border-blue-600 bg-blue-50/50 text-blue-900' : 'border-[#E2DFD6] bg-white'}`}>
                <input type="radio" name="worker-scenario" value={scenario} autoComplete="off" checked={profile.scenario === scenario} onChange={() => update('scenario', scenario)} className="h-5 w-5 shrink-0 accent-blue-900 focus-ring" />
                <span className="break-words">{scenarioTitles[scenario]}</span>
              </label>)}
            </div>
          </fieldset>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label htmlFor="worker-sector" className={civicLabel}>{local('Sektor', 'Worker sector', 'Sektor sa mamumuo', 'Sektor sang mamumugon', 'Sektor ti mangmangged')}</label>
              <select id="worker-sector" autoComplete="off" className={control} value={profile.sector} onChange={event => {
                const sector = event.target.value as WorkerProfileInput['sector'];
                onChange({ ...profile, sector, ...(sector === 'government' ? { pensionType: 'retirement' as const } : {}) });
              }}>
                {(['private', 'government', 'self_employed', 'ofw', 'displaced'] as const).map(sector =>
                  <option key={sector} value={sector}>{sectorLabels[sector][language]}</option>)}
              </select></div>
            {profile.scenario !== 'pension_savings' && numeric('monthlySalary', local('Buwanang regular na sahod (PHP)', 'Regular monthly pay (PHP)', 'Regular nga binulan nga sweldo (PHP)', 'Regular nga bulanon nga suweldo (PHP)', 'Regular a bulan a sueldo (PHP)'))}
            {numeric('age', ageLabel, ageHint, 100)}
            {profile.scenario !== 'pension_savings' && !['wages', 'livelihood'].includes(profile.scenario) && numeric('contributionMonths', government ? local('Ilang buwan ang hulog sa GSIS?', 'Months contributed to GSIS', 'Pila ka bulan ang hulog sa GSIS?', 'Pila ka bulan ang hulog sa GSIS?', 'Mano a bulan dagiti kontribusion iti GSIS?') : local('Ilang buwan ang hulog sa SSS?', 'Months contributed to SSS', 'Pila ka bulan ang hulog sa SSS?', 'Pila ka bulan ang hulog sa SSS?', 'Mano a bulan dagiti kontribusion iti SSS?'))}
            {profile.scenario === 'loans' && numeric('pagibigContributionMonths', local('Ilang buwan ang hulog sa Pag-IBIG?', 'Months contributed to Pag-IBIG', 'Pila ka bulan ang hulog sa Pag-IBIG?', 'Pila ka bulan ang hulog sa Pag-IBIG?', 'Mano a bulan dagiti kontribusion iti Pag-IBIG?'), local('Kailangan ng hindi bababa sa 24 buwan para sa ilang Pag-IBIG cash loan.', 'Some Pag-IBIG cash loans require at least 24 monthly contributions.', 'Kinahanglan ang labing menos 24 ka bulan para sa pipila ka Pag-IBIG cash loan.', 'Ang pila ka Pag-IBIG cash loan nagakinahanglan sang indi magnubo sa 24 ka bulan nga hulog.', 'Kasapulan ti saan a nababbaba ngem 24 a bulan para iti sumagmamano a Pag-IBIG cash loan.'))}
          </div>
          {profile.scenario !== 'pension_savings' && <LocationHierarchyFields idPrefix="worker" value={profile} language={language} showWageReference={true} onChange={(location, updateMetadata) => onChange({ ...profile, province: location.province, cityMunicipality: location.cityMunicipality, barangay: location.barangay, ...(updateMetadata ? { regionalDailyWage: profile.regionalDailyWageManual ? profile.regionalDailyWage : location.regionalDailyWage } : {}) } as LocatedWorkerProfile)} />}
          {profile.scenario !== 'pension_savings' && <label htmlFor="worker-disability-context" className={`flex min-h-[44px] items-center gap-3 rounded-xl border p-3 text-sm ${profile.hasDisabilityOrDependent ? 'border-blue-600 bg-blue-50/50 text-blue-900' : 'border-[#E2DFD6] bg-white text-slate-800'}`}>
            <input id="worker-disability-context" type="checkbox" autoComplete="off" checked={Boolean(profile.hasDisabilityOrDependent)}
              onChange={event => onChange({ ...profile, hasDisabilityOrDependent: event.target.checked })}
              className="h-5 w-5 shrink-0 accent-blue-900 focus-ring" />
            <span>{local('May miyembro ng pamilya na PWD o dependent (pang-konteksto lang ito, hindi patunay ng eligibility).', 'A family member is a person with disability (PWD) or dependent. This is context only and does not prove eligibility.', 'Adunay miyembro sa pamilya nga PWD o gisuportahan. Impormasyon ra kini ug dili pamatuod nga kwalipikado ka.', 'May miyembro sang pamilya nga PWD ukon ginasustentuhan. Impormasyon lang ini kag wala nagapamatuod nga kwalipikado ka.', 'Adda kameng ti pamilya a PWD wenno dependent. Impormasion laeng daytoy, saan a pammaneknek ti eligibility.')}</span>
          </label>}
          {((!government && profile.scenario !== 'pension_savings') || profile.scenario === 'loans') && <details className="rounded-xl border border-[#E2DFD6] bg-white p-3">
            <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-900 focus-ring">{local('I-edit ang eksaktong SSS / Pag-IBIG record (Optional)', 'Edit exact SSS / Pag-IBIG records (Optional)', 'Usba ang eksaktong rekord sa SSS / Pag-IBIG (Opsyonal)', 'Bag-uhon ang eksakto nga mga rekord sa SSS / Pag-IBIG (Opsyonal)', 'Baliwan ti eksakto a rekord ti SSS / Pag-IBIG (Opsyonal)')}</summary>
            <div className="mt-3 space-y-4">
              {!government && <fieldset className="m-0 min-w-0 border-0 border-t border-[#E2DFD6] p-0 pt-4 space-y-4">
                <legend className="px-1 text-sm font-bold text-slate-900">{local('Batayang sahod sa SSS', 'SSS salary bracket', 'Basihanan nga sweldo sa SSS', 'Basihan nga suweldo sa SSS', 'Salary bracket ti SSS')}</legend>
                <p className="text-sm text-slate-600">{local('Tinatantiya ito mula sa buwanang sahod. I-edit lang kung iba ang nasa My.SSS record mo.', 'This is estimated from monthly pay. Edit it only if your My.SSS record differs.', 'Gibanabana kini gikan sa binulang sweldo. Usba lang kon lahi ang naa sa imong rekord sa My.SSS.', 'Ginabanabana ini halin sa bulanon nga suweldo. Bag-uha lang kon lain ang yara sa imo rekord sa My.SSS.', 'Pagarupen daytoy manipud iti bulan a sueldo. Baliwan laeng no naiduma iti rekord ti My.SSS.')}</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {numeric('averageMonthlySalaryCredit', local('SSS salary bracket para sa loan (PHP)', 'SSS salary bracket for loans (PHP)', 'Basihanan nga sweldo sa SSS para sa utang (PHP)', 'Basihan nga suweldo sa SSS para sa hulam (PHP)', 'Salary bracket ti SSS para iti loan (PHP)'), local('Ginagamit ito sa ilang SSS loan.', 'Used for some SSS loans.', 'Gigamit kini sa pipila ka utang sa SSS.', 'Ginagamit ini sa pila ka hulam sa SSS.', 'Usaren daytoy iti sumagmamano a SSS loan.'), 20000)}
                  {numeric('highestSixMonthlySalaryCredit', local('SSS salary bracket para sa maternity o sakit (PHP)', 'SSS salary bracket for maternity or sickness (PHP)', 'Basihanan nga sweldo sa SSS para sa pagpanganak o sakit (PHP)', 'Basihan nga suweldo sa SSS para sa pagpanganak ukon masakit (PHP)', 'Salary bracket ti SSS para iti maternity wenno sakit (PHP)'), local('Base sa pinakamataas na 6 sa 12 buwang pasok sa claim.', 'Based on the highest 6 of 12 months that count for the claim.', 'Base sa 6 ka kinatas-an sa 12 ka bulan nga sakop sa claim.', 'Base sa 6 ka pinakamataas sa 12 ka bulan nga sakop sang claim.', 'Naibatay kadagiti kangatoan a 6 iti 12 a bulan a maibilang iti claim.'), 20000)}
                </div>
                <button type="button" className={`${button} text-sm`} onClick={resetSalaryCredits}>{local('Ibalik ang tantiya ng SSS mula sa sahod', 'Estimate SSS brackets from monthly pay', 'Ibalik ang banabana sa basihanan sa SSS gikan sa sweldo', 'Ibalik ang banabana sang basihan sa SSS halin sa suweldo', 'Pagarupen manen dagiti bracket ti SSS manipud iti sueldo')}</button>
              </fieldset>}
              {profile.scenario === 'loans' && <fieldset className="m-0 min-w-0 border-0 border-t border-[#E2DFD6] p-0 pt-4 space-y-3">
                <legend className="px-1 text-sm font-bold text-slate-900">{local('Kabuuang ipon sa Pag-IBIG (TAV)', 'Total Pag-IBIG savings (TAV)', 'Kinatibuk-ang tinigom sa Pag-IBIG (TAV)', 'Kabilugan nga tinipon sa Pag-IBIG (TAV)', 'Dagup a naidulin iti Pag-IBIG (TAV)')}</legend>
                {numeric('pagibigTAV', local('Tinatayang kabuuang ipon (PHP)', 'Estimated total savings (PHP)', 'Gibanabanang kinatibuk-ang tinigom (PHP)', 'Ginabanabana nga kabilugan nga tinipon (PHP)', 'Naipagarup a dagup a naidulin (PHP)'), local('Ilagay ang totoong halaga sa Virtual Pag-IBIG kung alam mo.', 'Enter the actual amount from Virtual Pag-IBIG if known.', 'Ibutang ang tinuod nga kantidad sa Virtual Pag-IBIG kon nahibaloan.', 'Ibutang ang aktuwal nga kantidad sa Virtual Pag-IBIG kon nahibaluan mo.', 'Ilagam ti pudno a gatad manipud Virtual Pag-IBIG no ammo.'))}
                <button type="button" className={`${button} text-sm`} onClick={resetPagibigTAV}>{local('Tantiyahin mula sa buwan ng hulog (× ₱400/buwan)', 'Estimate from contribution months (× ₱400/month)', 'Ibanabana gikan sa bulan sa hulog (× ₱400/bulan)', 'Banabana halin sa mga bulan sang hulog (× ₱400/bulan)', 'Pagarupen manipud iti bulan ti kontribusion (× ₱400/bulan)')}</button>
                <details className="text-sm text-slate-600"><summary className="min-h-[44px] cursor-pointer py-2 font-semibold focus-ring">{local('Paano kinukuha ang tantiya?', 'How is this estimate calculated?', 'Giunsa pagkalkula ang banabana?', 'Paano ginakuha ang banabana?', 'Kasano a maikalkula daytoy a pagarup?')}</summary>
                  <p className="mt-2">{local('Tinatantiya ang SSS bracket kada ₱500, hanggang ₱20,000. Ang Pag-IBIG estimate ay hulog na buwan times ₱400, hindi kasama ang dibidendo. Kumpirmahin sa My.SSS at Virtual Pag-IBIG.', 'SSS brackets round to ₱500 up to ₱20,000. The Pag-IBIG estimate multiplies contribution months by ₱400 and excludes dividends. Confirm with My.SSS and Virtual Pag-IBIG.', 'I-round sa ₱500 ang basihanan sa sweldo sa SSS hangtod ₱20,000. Para sa Pag-IBIG, i-multiply ang mga bulan sa hulog sa ₱400. Dili apil ang dibidendo. Kumpirmaha sa My.SSS ug Virtual Pag-IBIG.', 'Ginalapit sa ₱500 ang basihan sang suweldo sa SSS tubtob ₱20,000. Para sa Pag-IBIG, padamuon ang mga bulan sang hulog sa ₱400. Wala labot ang dibidendo. Kumpirmaha sa My.SSS kag Virtual Pag-IBIG.', 'I-round ti SSS bracket iti ₱500 agingga ₱20,000. Ti pagarup ti Pag-IBIG ket bilang ti bulan ti kontribusion times ₱400, saan pay a karaman dagiti dividend. Kumpirmaran iti My.SSS ken Virtual Pag-IBIG.')}</p>
                </details>
                {check('pagibigRecentContribution', local('May hulog sa Pag-IBIG sa nakaraang 6 na buwan', 'Pag-IBIG contribution in the last 6 months', 'Adunay hulog sa Pag-IBIG sa miaging 6 ka bulan', 'May hulog sa Pag-IBIG sa nagligad nga 6 ka bulan', 'Adda kontribusion iti Pag-IBIG iti napalabas a 6 a bulan'))}
              </fieldset>}
            </div>
          </details>}
        </>}
        {step === 2 && <>
          {profile.scenario === 'pension_savings' && <section aria-labelledby="worker-pension-inputs" className="min-w-0 space-y-4 rounded-xl border border-[#E2DFD6] bg-white p-4">
            <h3 id="worker-pension-inputs" className="text-base font-bold text-slate-900">{pensionText.title}</h3>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="worker-pensionType" className={civicLabel}>{pensionText.pensionType}</label>
                <select id="worker-pensionType" autoComplete="off" className={control} value={profile.pensionType ?? 'retirement'} onChange={event => update('pensionType', event.target.value as WorkerProfileInput['pensionType'])}>
                  <option value="retirement">{government ? 'GSIS ' : 'SSS '}{pensionText.retirement}</option>
                  {!government && <>
                    <option value="disability_ptd">SSS {pensionText.ptd}</option>
                    <option value="disability_ppd">SSS {pensionText.ppd}</option>
                  </>}
                </select>
              </div>
              {pensionNumeric('worker-contribution-years', pensionText.years, Math.floor(profile.contributionMonths / 12), 0, 100, '1', value => update('contributionMonths', value * 12 + profile.contributionMonths % 12))}
              {pensionNumeric('worker-contribution-remainder', pensionText.months, profile.contributionMonths % 12, 0, 11, '1', value => update('contributionMonths', Math.floor(profile.contributionMonths / 12) * 12 + value))}
              {government
                ? pensionNumeric('worker-monthlySalary', pensionText.amc, profile.monthlySalary, 0, undefined, 'any', value => update('monthlySalary', value), pensionText.amcHint)
                : pensionNumeric('worker-averageMonthlySalaryCredit', pensionText.amsc, profile.averageMonthlySalaryCredit, 0, 20_000, 'any', value => update('averageMonthlySalaryCredit', value), pensionText.amscHint)}
              {!government && profile.pensionType === 'disability_ppd' && pensionNumeric('worker-disabilityDurationMonths', pensionText.duration, profile.disabilityDurationMonths ?? 0, 1, 120, '1', value => update('disabilityDurationMonths', value), pensionText.ptdHint)}
            </div>
            {government && <p className="text-xs text-slate-600">{pensionText.gsisScopeNotice}</p>}
            <div className="border-t border-[#E2DFD6] pt-4">
              <h4 className="mb-3 text-sm font-bold text-slate-900">{pensionText.mp2Title}</h4>
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div><label htmlFor="worker-mp2ContributionMode" className={civicLabel}>{pensionText.mode}</label>
                  <select id="worker-mp2ContributionMode" autoComplete="off" className={control} value={profile.mp2ContributionMode ?? 'monthly'} onChange={event => update('mp2ContributionMode', event.target.value as WorkerProfileInput['mp2ContributionMode'])}>
                    <option value="monthly">{pensionText.monthlyMode}</option><option value="lump_sum">{pensionText.lumpMode}</option>
                  </select>
                </div>
                {profile.mp2ContributionMode === 'lump_sum'
                  ? pensionNumeric('worker-mp2OneTimeDeposit', pensionText.oneTimeAmount, profile.mp2OneTimeDeposit ?? 0, 500, undefined, '100', value => update('mp2OneTimeDeposit', value))
                  : pensionNumeric('worker-mp2MonthlyContribution', pensionText.monthlyAmount, profile.mp2MonthlyContribution ?? 500, 500, undefined, '100', value => update('mp2MonthlyContribution', value))}
                {pensionNumeric('worker-mp2DividendRatePercent', pensionText.rate, profile.mp2DividendRatePercent ?? 7, 0, 100, '0.1', value => update('mp2DividendRatePercent', value))}
                <div><label htmlFor="worker-mp2PayoutType" className={civicLabel}>{pensionText.payout}</label>
                  <select id="worker-mp2PayoutType" autoComplete="off" className={control} value={profile.mp2PayoutType ?? 'compounded'} onChange={event => update('mp2PayoutType', event.target.value as WorkerProfileInput['mp2PayoutType'])}>
                    <option value="compounded">{pensionText.compounded}</option><option value="annual">{pensionText.annual}</option>
                  </select>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600">{pensionText.hint}</p>
            </div>
          </section>}
          {profile.scenario === 'loans' && <>
            <div className="grid sm:grid-cols-2 gap-4">
              {numeric('recentContributionMonths', government ? local('Posted GSIS premiums sa huling 6 months', 'GSIS premiums in last 6 months', 'Narekord nga hulog sa GSIS sa miaging 6 ka bulan', 'Narekord nga hulog sa GSIS sa nagligad nga 6 ka bulan', 'Nairekord a premium ti GSIS iti napalabas a 6 a bulan') : local('SSS contributions sa huling 12 months', 'SSS contributions in last 12 months', 'Mga hulog sa SSS sa miaging 12 ka bulan', 'Mga hulog sa SSS sa nagligad nga 12 ka bulan', 'Dagiti kontribusion iti SSS iti napalabas a 12 a bulan'))}
              {numeric('pagibigOutstandingLoan', local('Pag-IBIG existing short-term balance (PHP)', 'Pag-IBIG existing short-term balance (PHP)', 'Nabiling bayronon sa hamubong utang sa Pag-IBIG (PHP)', 'Nabilin nga balayran sa malip-ot nga hulam sa Pag-IBIG (PHP)', 'Nabati a bayadan iti ababa a loan ti Pag-IBIG (PHP)'))}
              {numeric(government ? 'gsisOutstandingLoan' : 'sssOutstandingLoan', government ? local('Applicable prior loan balance / offset (PHP)', 'Applicable prior loan balance / offset (PHP)', 'Nabiling bayronon sa miaging utang nga ikaltas (PHP)', 'Nabilin nga balayran sa una nga hulam nga ibuhin (PHP)', 'Nabati a loan a maikaltas (PHP)') : local('SSS Salary Loan balance / offset (PHP)', 'SSS Salary Loan balance / offset (PHP)', 'Nabiling bayronon o kaltas sa SSS Salary Loan (PHP)', 'Nabilin nga balayran ukon kaltas sa SSS Salary Loan (PHP)', 'Nabati a bayadan wenno kaltas iti SSS Salary Loan (PHP)'))}
              {!government && numeric('sssCalamityOutstandingLoan', local('SSS Calamity Loan balance / offset (PHP)', 'SSS Calamity Loan balance / offset (PHP)', 'Nabiling bayronon o kaltas sa SSS Calamity Loan (PHP)', 'Nabilin nga balayran ukon kaltas sa SSS Calamity Loan (PHP)', 'Nabati a bayadan wenno kaltas iti SSS Calamity Loan (PHP)'))}
            </div>
            <details className="rounded-xl border border-[#E2DFD6] bg-white p-3">
              <summary className="min-h-[44px] cursor-pointer py-2 font-semibold text-slate-900 focus-ring">{local('I-edit ang eksaktong kaltas sa loan disclosure (Optional)', 'Edit exact deductions on the loan disclosure (Optional)', 'Usba ang eksaktong mga kaltas sa kasulatan sa utang (Opsyonal)', 'Bag-uhon ang eksakto nga mga kaltas sa kasulatan sang hulam (Opsyonal)', 'Baliwan dagiti eksakto a kaltas iti loan disclosure (Opsyonal)')}</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {numeric('loanProratedDays', local('Araw ng paunang interes sa loan disclosure', 'Advance interest days on the loan disclosure', 'Mga adlaw sa unang kaltas sa interes sa kasulatan sa utang', 'Mga adlaw sang pauna nga interes sa kasulatan sang hulam', 'Dagiti aldaw ti advance interest iti loan disclosure'), local('Nakadepende ito sa aktuwal na petsa ng paglabas ng loan. Ilagay ang 0 kung hindi pa alam.', 'This depends on the actual loan release date. Enter 0 if unknown.', 'Nagdepende kini sa tinuod nga petsa sa pagpagawas sa loan. Ibutang ang 0 kon wala pa mahibaloi.', 'Nagadepende ini sa aktuwal nga petsa sang pagpagua sang hulam. Ibutang ang 0 kon wala pa nahibaluan.', 'Daytoy ket nakadepende iti pudno a petsa ti panag-release ti loan. Isurat ti 0 no saan pay nga ammo.'), 62)}
                {government && <div><label htmlFor="worker-gsisAdvanceInsuranceMonths" className={civicLabel}>{local('Ilang buwan ang paunang kaltas sa GSIS loan insurance?', 'Months of advance GSIS loan insurance', 'Pila ka bulan ang unang kaltas para sa seguro sa utang sa GSIS?', 'Pila ka bulan ang una nga kaltas para sa seguro sang hulam sa GSIS?', 'Mano a bulan ti pauna a kaltas iti GSIS loan insurance?')}</label>
                  <select id="worker-gsisAdvanceInsuranceMonths" autoComplete="off" className={control} value={profile.gsisAdvanceInsuranceMonths ?? 1} onChange={e => update('gsisAdvanceInsuranceMonths', Number(e.target.value))}>
                    <option value="1">1 {local('buwan: loan bago o sa ika-23', 'month: loan on or before the 23rd', 'bulan: gipagawas ang utang sa ika-23 o sa wala pa niini', 'bulan: ginpagua ang hulam antes ukon sa ika-23', 'bulan: loan iti wenno sakbay ti ika-23')}</option>
                    <option value="2">2 {local('buwan: loan pagkatapos ng ika-23', 'months: loan after the 23rd', 'bulan: gipagawas ang utang human sa ika-23', 'bulan: ginpagua ang hulam pagkatapos sang ika-23', 'bulan: loan kalpasan ti ika-23')}</option>
                  </select>
                </div>}
              </div>
            </details>
            {check('employerRemittancesCurrent', local('Updated ang hulog at walang membership disqualification', 'Remittances and coverage are current. There is no final benefit or disqualification.', 'Updated ang mga hulog ug sakop sa pagkamiyembro. Walay kataposang benepisyo o diskwalipikasyon.', 'Nabayran sa tion ang mga hulog kag aktibo ang pagkamiyembro. Wala sing katapusan nga benepisyo ukon diskwalipikasyon.', 'Updated dagiti kontribusion ken saklaw. Awan ti pinal a benepisio wenno diskwalipikasion.'))}
            {check('hasPastDueLoan', local('May past-due loan', 'Has a past-due loan', 'Adunay utang nga lapas na sa takdang bayad', 'May hulam nga lapaw na sa tion sang pagbayad', 'Adda loan a nalabsan ti petsa ti bayad'))}
            {check('calamityDeclared', local('Nasa declared calamity area at bukas ang application', 'In a declared calamity area and the agency is accepting applications', 'Naa sa lugar nga gideklarang apektado sa kalamidad ug nagdawat pa og aplikasyon ang ahensya', 'Yara sa lugar nga gindeklarar nga apektado sang kalamidad kag nagabaton pa sang aplikasyon ang ahensya', 'Adda iti lugar a naideklara a naapektaran ti kalamidad ken agaw-awat pay ti ahensia iti aplikasion'))}
            {!government && check('hadRecentCondonation', local('Renewal matapos ang penalty condonation sa huling 5 years', 'Renewal after a penalty waiver in the last 5 years', 'Pag-renew human gipasaylo ang multa sa miaging 5 ka tuig', 'Pag-renew pagkatapos ginpatawad ang multa sa nagligad nga 5 ka tuig', 'Panag-renew kalpasan ti pannakapakawan ti multa iti napalabas a 5 a tawen'))}
            {government && <div className="grid sm:grid-cols-2 gap-4">
              {numeric('gsisNetTakeHomePay', local('Net take-home pay bago bagong loan (PHP)', 'Net take-home pay before the new loan (PHP)', 'Madawat nga sweldo human sa kaltas sa dili pa ang bag-ong utang (PHP)', 'Madawat nga suweldo pagkatapos sang kaltas antes ang bag-o nga hulam (PHP)', 'Maiuwi a sueldo kalpasan ti kaltas sakbay ti baro a loan (PHP)'))}
              {numeric('gsisLoanTermYears', local('Ilang taon babayaran ang GSIS Multi-Purpose Loan (MPL Flex)?', 'GSIS Multi-Purpose Loan (MPL Flex) term (years)', 'Pila ka tuig bayran ang GSIS Multi-Purpose Loan (MPL Flex)?', 'Pila ka tuig bayaran ang GSIS Multi-Purpose Loan (MPL Flex)?', 'Mano a tawen a bayadan ti GSIS Multi-Purpose Loan (MPL Flex)?'), local('Automatic limit batay sa tenure / employment status.', 'The limit follows your length of service and employment status.', 'Awtomatikong mosunod ang limitasyon sa gidugayon sa serbisyo ug kahimtang sa trabaho.', 'Awtomatiko nga nagasunod ang limitasyon sa kalawigon sang serbisyo kag kahimtangan sa trabaho.', 'Awtomatiko a sumurot ti limitasion iti kaatiddog ti serbisyo ken kasasaad ti trabaho.'), 15)}
              {numeric('gsisEmergencyOutstanding', local('Emergency loan renewal offset (PHP)', 'Emergency loan renewal offset (PHP)', 'Kaltas kon i-renew ang emergency loan (PHP)', 'Kaltas kon i-renew ang emergency loan (PHP)', 'Kaltas iti panag-renew ti emergency loan (PHP)'))}
              <div>{check('gsisPermanent', local('Permanent regular member', 'Permanent regular member', 'Permanente nga regular nga miyembro', 'Permanente nga regular nga miyembro', 'Permanente a regular a kameng'))}{check('gsisEmergencyRenewal', local('Pinapayagan ang PHP 40,000 emergency renewal sa kasalukuyang announcement', 'The current announcement allows a PHP 40,000 emergency renewal', 'Gitugotan sa kasamtangang pahibalo ang pag-renew sa PHP 40,000 nga emergency loan', 'Ginapasugtan sang subong nga pahibalo ang pag-renew sang PHP 40,000 nga emergency loan', 'Palubosan ti agdama a pakaammo ti panag-renew ti PHP 40,000 nga emergency loan'))}</div>
            </div>}
          </>}
          {['maternity', 'sickness'].includes(profile.scenario) && <>
            {!government && numeric('qualifyingBenefitContributions', local('Ilang buwan may SSS hulog bago ang 6-buwang panahon ng claim?', 'How many months had SSS contributions before the 6-month claim period?', 'Pila ka bulan adunay hulog sa SSS sa wala pa ang 6 ka bulan nga panahon sa claim?', 'Pila ka bulan ang may hulog sa SSS antes sang 6 ka bulan nga panahon sang claim?', 'Mano a bulan ti addaan kontribusion ti SSS sakbay ti 6 a bulan a panawen ti claim?'), local('Dapat may hindi bababa sa 3 buwan ng hulog sa 12 buwan bago magsimula ang panahong ito.', 'At least 3 contribution months are needed in the 12 months before this period.', 'Kinahanglan ang labing menos 3 ka bulan nga hulog sulod sa 12 ka bulan sa wala pa kini nga panahon.', 'Kinahanglan ang indi magnubo sa 3 ka bulan nga hulog sa sulod sang 12 ka bulan antes sini nga tion.', 'Kasapulan ti saan a nababbaba ngem 3 a bulan a kontribusion iti 12 a bulan sakbay daytoy a panawen.'))}
            {profile.scenario === 'maternity' && <>
              <label htmlFor="worker-maternityType" className="block font-bold">{local('Uri ng maternity leave', 'Maternity leave category', 'Matang sa maternity leave', 'Klase sang maternity leave', 'Kita ti maternity leave')}</label>
              <select id="worker-maternityType" autoComplete="off" value={profile.maternityType} onChange={e => update('maternityType', e.target.value as WorkerProfileInput['maternityType'])} className={control}>
                <option value="live_birth">{local('Panganganak ng buhay na sanggol: 105 araw', 'Live birth: 105 days', 'Natawo nga buhi ang bata: 105 ka adlaw', 'Natawo nga buhi ang bata: 105 ka adlaw', 'Nayanak a sibibiag: 105 nga aldaw')}</option><option value="solo_parent">{local('Kwalipikadong solo parent: 120 araw', 'Qualified solo parent: 120 days', 'Kwalipikadong solo parent: 120 ka adlaw', 'Kwalipikado nga solo parent: 120 ka adlaw', 'Kualipikado a solo parent: 120 nga aldaw')}</option><option value="miscarriage">{local('Nakunan, Stillbirth, o Emergency Termination of Pregnancy (Miscarriage / ETP): 60 days', 'Miscarriage, stillbirth, or Emergency Termination of Pregnancy (ETP): 60 days', 'Nakuhanan, namatay ang bata sa sabakan, o Emergency Termination of Pregnancy (ETP): 60 ka adlaw', 'Nakuhanan, natawo nga wala sing kabuhi, ukon Emergency Termination of Pregnancy (ETP): 60 ka adlaw', 'Napukaw ti masikog, nayanak a di nagbiag, wenno Emergency Termination of Pregnancy (ETP): 60 nga aldaw')}</option>
              </select>
              {check('employerDifferentialExempt', local('May DOLE-approved exemption ang employer sa dagdag na maternity pay', 'Employer has a valid DOLE-approved maternity salary differential exemption', 'Adunay balidong permiso gikan sa DOLE ang employer nga dili mobayad sa dugang nga sweldo sa maternity leave', 'May balido nga permiso halin sa DOLE ang employer nga indi magbayad sang dugang nga suweldo sa maternity leave', 'Adda balido a pammalubos ti DOLE iti employer a saan a mangbayad ti nayon a sueldo iti maternity leave'))}
            </>}
            {profile.scenario === 'sickness' && <>
              {numeric('sicknessDays', local('Ilang araw ng sick leave ang inaprubahan?', 'How many sick leave days were approved?', 'Pila ka adlaw nga sick leave ang giaprobahan?', 'Pila ka adlaw nga sick leave ang gin-aprubahan?', 'Mano nga aldaw ti sick leave ti naaprobaran?'), local('Tantiya hanggang 120 araw. Hihingi ng hiwalay na pagsusuri para sa extension hanggang 240.', 'Estimate up to 120 days. An extension up to 240 needs a separate agency review.', 'Banabana hangtod 120 ka adlaw. Kinahanglan og lahi nga pagsusi alang sa extension hangtod 240.', 'Banabana tubtob 120 ka adlaw. Kinahanglan sang lain nga pag-usisa para mapalawig ini tubtob 240.', 'Pagarup agingga 120 nga aldaw. Kasapulan ti naisina a panangamiris para iti extension agingga 240.'), 120)}
              {check('sickLeaveExhausted', local('Naubos na ang bayad na sick leave', 'Paid sick leave has run out', 'Nahurot na ang bayad nga sick leave', 'Naubos na ang may bayad nga sick leave', 'Naibusenen ti bayad a sick leave'))}
              {check('isWorkRelated', local('Dahil sa trabaho ang sakit o aksidente at may EC coverage', 'Illness or injury was work-related and has EC coverage', 'Tungod sa trabaho ang sakit o kadaot ug sakop sa EC', 'Tungod sa trabaho ang sakit ukon aksidente kag sakop sang EC', 'Gapu iti trabaho ti sakit wenno aksidente ken addaan EC coverage'))}
              {check('hasPermanentDisability', local('Aprubado ng ahensiya ang permanenteng kapansanan para sa caregiver allowance', 'Agency approved permanent disability for a caregiver allowance', 'Giaprobahan sa ahensya ang permanenteng kapansanan para sa alawans sa tig-atiman', 'Gin-aprubahan sang ahensya ang permanente nga kapansanan para sa alawans sang nagaatipan', 'Naaprobaran ti ahensia ti permanente a kapansanan para iti caregiver allowance'))}
              {numeric('approvedECMedicalReimbursement', local('Aprubadong bayad-pabalik sa gastusing medikal mula sa EC (PHP)', 'Approved EC medical expense reimbursement (PHP)', 'Giaprobahang bayad pabalik sa medikal nga gasto gikan sa EC (PHP)', 'Gin-aprubahan nga bayad pabalik sang EC para sa medikal nga gasto (PHP)', 'Naaprobaran a panagsubli ti gastos iti agas manipud EC (PHP)'), local('Ilagay ang 0 kung wala pang aprubadong halaga. Hindi ito ang kabuuang bill sa ospital.', 'Enter 0 if no amount has been approved. This is not the total hospital bill.', 'Ibutang ang 0 kon wala pay giaprobahang kantidad. Dili kini ang tibuok bayronon sa ospital.', 'Ibutang ang 0 kon wala pa sing gin-aprubahan nga kantidad. Indi ini amo ang kabilugan nga balayran sa ospital.', 'Isurat ti 0 no awan pay ti naaprobaran a gatad. Saan daytoy a kabuklan a bill ti ospital.'))}
            </>}
          </>}
          {profile.scenario === 'unemployment' && <>
              {numeric('unemploymentAverageMonthlySalaryCredit', local('Karaniwang salary bracket ng SSS para sa nawalang trabaho (PHP)', 'Average SSS salary bracket for job loss (PHP)', 'Aberids nga basihanan sa sweldo sa SSS para sa nawad-an og trabaho (PHP)', 'Aberids nga basihan nga suweldo sa SSS para sa nadulaan sang trabaho (PHP)', 'Average a salary bracket ti SSS para iti napukaw a trabaho (PHP)'), local('Kunin ang average sa 12 buwang hulog bago ang 6-buwang panahon ng claim. Hindi ito ang pinakahuling bracket para sa loan.', 'Use the average of 12 contribution months before the 6-month claim period, not the latest loan bracket.', 'Gamita ang aberids sa 12 ka bulan nga hulog sa wala pa ang 6 ka bulan nga panahon sa claim. Lahi kini sa pinakabag-ong basihanan sa utang.', 'Gamita ang aberids sang 12 ka bulan nga hulog antes sang 6 ka bulan nga panahon sang claim. Lain ini sa pinakabag-o nga basihan para sa hulam.', 'Usaren ti average dagiti 12 a bulan a kontribusion sakbay ti 6 a bulan a panawen ti claim, saan a ti maudi a bracket ti loan.'), 20000)}
            {numeric('unemploymentRecentContributions', local('SSS contributions sa huling 18 months', 'SSS contributions in last 18 months', 'Mga hulog sa SSS sa miaging 18 ka bulan', 'Mga hulog sa SSS sa nagligad nga 18 ka bulan', 'Dagiti kontribusion iti SSS iti napalabas a 18 a bulan'), local('Minimum 12 sa 18 months bago separation.', 'At least 12 of the last 18 months before separation.', 'Labing menos 12 sa 18 ka bulan sa wala pa natapos ang trabaho.', 'Indi magnubo sa 12 sa 18 ka bulan antes natapos ang trabaho.', 'Di nababbaba iti 12 iti 18 a bulan sakbay a nagpatingga ti trabaho.'))}
            {check('involuntarilySeparated', local('Natanggal o nagsara ang kumpanya; hindi resignation o just-cause dismissal', 'Involuntary separation, not resignation / just-cause dismissal', 'Natangtang sa trabaho o nagsira ang kompanya. Wala moboluntaryong undang ug wala tangtanga tungod sa makataronganong hinungdan.', 'Natanggal sa trabaho ukon nagsira ang kompanya. Wala nag-resign sing boluntaryo kag wala gin-dismiss tungod sa makatarunganon nga rason.', 'Natanggal wenno nagsardeng ti kompania. Saan a bukod a nagresign wenno natanggal gapu iti maikalintegan a rason.'))}
            {check('unemploymentClaimWithinThreeYears', local('Nakakuha ng unemployment benefit sa nakaraang 3 years', 'Received unemployment benefit in previous 3 years', 'Nakadawat og benepisyo sa pagkawala sa trabaho sa miaging 3 ka tuig', 'Nakabaton sang benepisyo sa pagkawala sang trabaho sa nagligad nga 3 ka tuig', 'Nakaawat iti benepisio ti pannakapukaw ti trabaho iti napalabas a 3 a tawen'))}
          </>}
          {profile.scenario === 'funeral' && <>
            {numeric('funeralAverageMonthlySalaryCredit', local('Salary bracket ng SSS para sa funeral claim (PHP)', 'SSS salary bracket for a funeral claim (PHP)', 'Basihanan sa sweldo sa SSS para sa tabang sa paglubong (PHP)', 'Basihan nga suweldo sa SSS para sa bulig sa lubong (PHP)', 'Salary bracket ti SSS para iti funeral claim (PHP)'), local('Ihambing ang average ng huling 60 buwan at ng buong hulog bago ang 6-buwang panahon ng claim.', 'Compare the average for the last 60 months with the lifetime average before the 6-month claim period.', 'Itandi ang aberids sa miaging 60 ka bulan ug ang aberids sa tanang hulog sa wala pa ang 6 ka bulan nga panahon sa claim.', 'Ipaanggid ang aberids sa nagligad nga 60 ka bulan kag ang aberids sang tanan nga hulog antes sang 6 ka bulan nga panahon sang claim.', 'Ikompara ti average dagiti 60 a bulan ken ti intero a kontribusion sakbay ti 6 a bulan a panawen ti claim.'), 20000)}
            <div><label htmlFor="worker-contingencyDate" className="block font-bold mb-1.5">{local('Petsa ng pangyayari o funeral claim', 'Date of the event or funeral claim', 'Petsa sa nahitabo o sa claim sa paglubong', 'Petsa sang natabo ukon sang claim sa lubong', 'Petsa ti pasamak wenno funeral claim')}</label>
              <input id="worker-contingencyDate" type="date" autoComplete="off" value={profile.contingencyDate} onChange={e => update('contingencyDate', e.target.value)} className={control} /></div>
            {check('isWorkRelated', local('Work-related ang pagkamatay at may SSS Employees’ Compensation (EC) coverage', 'Work-related death with SSS Employees’ Compensation (EC) coverage', 'Tungod sa trabaho ang pagkamatay ug sakop sa SSS Employees’ Compensation (EC)', 'Tungod sa trabaho ang pagkamatay kag sakop sang SSS Employees’ Compensation (EC)', 'Gapu iti trabaho ti ipapatay ken masaklaw ti SSS Employees’ Compensation (EC)'))}
          </>}
          {profile.sector === 'ofw' && ['sickness', 'funeral'].includes(profile.scenario) && <>
            {check('ofwSeaBased', local('Sea-based OFW / seafarer na may SSS Employees’ Compensation (EC) coverage', 'Sea-based Overseas Filipino Worker (OFW) / seafarer with SSS Employees’ Compensation (EC) coverage', 'Overseas Filipino Worker (OFW) nga nagtrabaho sa barko ug sakop sa SSS Employees’ Compensation (EC)', 'Overseas Filipino Worker (OFW) nga nagatrabaho sa barko kag sakop sang SSS Employees’ Compensation (EC)', 'Overseas Filipino Worker (OFW) nga agtrabaho iti barko ken masaklaw ti SSS Employees’ Compensation (EC)'))}
            <p className="text-sm text-slate-600">{local('May sapilitang SSS Employees’ Compensation (EC) coverage ang sea-based Overseas Filipino Workers (OFWs). Kumpirmahin ng land-based workers ang coverage sa SSS at magtanong sa Overseas Workers Welfare Administration (OWWA), AKSYON Center ng Department of Migrant Workers (DMW), o insurer ng foreign employer tungkol sa hiwalay na tulong.', 'Sea-based Overseas Filipino Workers (OFWs) have compulsory SSS Employees’ Compensation (EC) coverage. Land-based workers should confirm coverage with SSS and ask the Overseas Workers Welfare Administration (OWWA), Department of Migrant Workers (DMW) AKSYON Center, or foreign employer insurer about separate support.', 'Kinahanglang sakop sa SSS Employees’ Compensation (EC) ang mga Overseas Filipino Worker (OFW) nga nagtrabaho sa barko. Para sa nagtrabaho sa yuta, ipakumpirma sa SSS ang sakop ug pangutana sa Overseas Workers Welfare Administration (OWWA), AKSYON Center sa Department of Migrant Workers (DMW), o tigseguro sa langyaw nga employer bahin sa lahi nga tabang.', 'Kinahanglan nga sakop sang SSS Employees’ Compensation (EC) ang mga Overseas Filipino Worker (OFW) nga nagatrabaho sa barko. Ang mga nagatrabaho sa duta dapat magpakumpirma sa SSS sang ila sakop kag mamangkot sa Overseas Workers Welfare Administration (OWWA), AKSYON Center sang Department of Migrant Workers (DMW), ukon tagaseguro sang langyaw nga employer parte sa separado nga bulig.', 'Masapul a masaklaw ti SSS Employees’ Compensation (EC) dagiti Overseas Filipino Workers (OFW) nga agtrabaho iti barko. Dagiti agtrabaho iti daga ket pasingkedanda ti saklaw iti SSS, ket damagenda iti Overseas Workers Welfare Administration (OWWA), AKSYON Center ti Department of Migrant Workers (DMW), wenno insurer ti langyaw nga employer maipapan iti naisina a tulong.')}</p>
          </>}
          {['livelihood', 'unemployment'].includes(profile.scenario) && <div className="grid sm:grid-cols-2 gap-4">
            {numeric('regionalDailyWage', local('Approved na minimum wage bawat araw (PHP)', 'Approved regional daily minimum wage (PHP)', 'Giaprobahang minimum nga sweldo matag adlaw sa rehiyon (PHP)', 'Gin-aprubahan nga minimum nga suweldo kada adlaw sa rehiyon (PHP)', 'Naaprobaran a minimum a sueldo iti tunggal aldaw iti rehion (PHP)'), local('Kunin sa kasalukuyang regional wage order / PESO.', 'Get the amount from the current regional wage order or PESO.', 'Kuhaa ang kantidad sa kasamtangang regional wage order o sa PESO.', 'Kuhaa ang kantidad sa subong nga regional wage order ukon sa PESO.', 'Alaem ti gatad iti agdama a regional wage order wenno iti PESO.'))}
            {numeric('tupadDays', local('Ilang araw ang approved na TUPAD?', 'Approved TUPAD days', 'Pila ka adlaw sa TUPAD ang giaprobahan?', 'Pila ka adlaw sa TUPAD ang gin-aprubahan?', 'Mano nga aldaw ti TUPAD a naaprobaran?'), local('10 to 30 days; walang automatic placement.', '10 to 30 days. Placement is not automatic.', '10 hangtod 30 ka adlaw. Walay awtomatikong paghatag og trabaho.', '10 tubtob 30 ka adlaw. Wala sing awtomatiko nga paghatag sang trabaho.', '10 agingga 30 nga aldaw. Saan nga awtomatiko ti pannakaikkan iti trabaho.'), 30)}
            {profile.sector === 'ofw' && <>
              <div><label htmlFor="worker-owwaMembership" className="block font-bold mb-1.5">{local('Membership sa OWWA sa pagbalik', 'OWWA membership on return', 'Pagkamiyembro sa OWWA pagbalik', 'Pagkamiyembro sa OWWA pagbalik', 'Panagkameng iti OWWA iti panagsubli')}</label>
                <select id="worker-owwaMembership" autoComplete="off" value={profile.owwaMembership} onChange={e => update('owwaMembership', e.target.value as WorkerProfileInput['owwaMembership'])} className={control}>
                  <option value="none">{local('Walang qualifying membership', 'No qualifying membership', 'Walay kwalipikadong pagkamiyembro', 'Wala sing kwalipikado nga pagkamiyembro', 'Awan ti kualipikado a panagkameng')}</option><option value="active">{local('Aktibo', 'Active', 'Aktibo', 'Aktibo', 'Aktibo')}</option><option value="inactive_once">{local('Hindi aktibo, 1 hulog', 'Inactive, 1 contribution', 'Dili aktibo, 1 ka hulog', 'Indi aktibo, 1 ka hulog', 'Saan nga aktibo, 1 a kontribusion')}</option><option value="inactive_multiple">{local('Hindi aktibo, higit sa 1 hulog', 'Inactive, more than 1 contribution', 'Dili aktibo, labaw sa 1 ka hulog', 'Indi aktibo, sobra sa 1 ka hulog', 'Saan nga aktibo, nasurok a 1 a kontribusion')}</option>
                </select></div>{check('returnedWithinThreeYears', local('Distressed / displaced returnee sa huling 3 years', 'Distressed or displaced returning worker in the past 3 years', 'Mamumuo nga mibalik tungod sa kalisod o pagkawala sa trabaho sa miaging 3 ka tuig', 'Mamumugon nga nagbalik tungod sa kabudlayan ukon pagkawala sang trabaho sa nagligad nga 3 ka tuig', 'Mangmangged a nagsubli gapu iti rigat wenno pannakapukaw ti trabaho iti napalabas a 3 a tawen'))}
            </>}
          </div>}
          {profile.scenario === 'wages' && <p className="text-slate-700">{local('Ihanda ang employment dates, employer address, payslips at itemized unpaid wages. Libre ang Single Entry Approach (SEnA) ng DOLE; tumawag sa ', 'Prepare employment dates, employer address, payslips and itemized unpaid wages. The DOLE Single Entry Approach (SEnA) is free; call ', 'Andama ang mga petsa sa pagtrabaho, adres sa employer, mga payslip ug lista sa sweldo nga wala mabayri. Libre ang Single Entry Approach (SEnA) sa DOLE. Tawag sa ', 'Ihanda ang mga petsa sang pagtrabaho, adres sang employer, mga payslip kag lista sang wala mabayaran nga suweldo. Libre ang Single Entry Approach (SEnA) sang DOLE. Tawag sa ', 'Isagana dagiti petsa ti panagtrabaho, adres ti employer, payslip ken listaan ti di nabayadan a sueldo. Libre ti Single Entry Approach (SEnA) ti DOLE. Umawag iti ')}<span className="tabular-nums">1349</span>{local('. Nasa printable packet ang worksheet.', '. The worksheet is in the printable packet.', '. Naa ang worksheet sa mga papel nga ma-imprinta.', '. Yara ang worksheet sa mga papeles nga maiprinta.', '. Adda ti worksheet kadagiti dokumento a maiprinta.')}</p>}
          {profile.scenario === 'wages' && <>
            <div className="grid min-w-0 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="worker-payrollSchedule" className={civicLabel}>{local('Iskedyul ng payroll / divisor', 'Payroll schedule / divisor', 'Iskedyul sa sweldo / tigbahin', 'Iskedyul sang suweldo / tigbahin', 'Iskediul ti sueldo / pangbingay')}</label>
                <select id="worker-payrollSchedule" autoComplete="off" className={control} value={payrollSchedule}
                  onChange={event => update('payrollSchedule', event.target.value as WorkerProfileInput['payrollSchedule'])}>
                  <option value="six_day_week">{local('6-araw na linggo: 26 araw/buwan (factor 313)', '6-day week: 26 days/month (factor 313)', '6 ka adlaw matag semana: 26 ka adlaw/bulan (factor 313)', '6 ka adlaw kada semana: 26 ka adlaw/bulan (factor 313)', '6 nga aldaw iti kada lawas: 26 nga aldaw/bulan (factor 313)')}</option>
                  <option value="five_day_week">{local('5-araw na linggo: 21.75 araw/buwan (factor 261)', '5-day week: 21.75 days/month (factor 261)', '5 ka adlaw matag semana: 21.75 ka adlaw/bulan (factor 261)', '5 ka adlaw kada semana: 21.75 ka adlaw/bulan (factor 261)', '5 nga aldaw iti kada lawas: 21.75 nga aldaw/bulan (factor 261)')}</option>
                  <option value="monthly_paid">{local('Monthly-paid: 30.42 araw/buwan (factor 365)', 'Monthly-paid: 30.42 days/month (factor 365)', 'Binulang bayad: 30.42 ka adlaw/bulan (factor 365)', 'Bulanon nga bayad: 30.42 ka adlaw/bulan (factor 365)', 'Binulan a sueldo: 30.42 nga aldaw/bulan (factor 365)')}</option>
                </select>
                <p className="mt-1 text-xs text-slate-600">{local('Ginagamit para magpalit sa pagitan ng buwanan at arawang sahod sa tantiyang ito.', 'Used to convert between monthly and daily pay for this estimate.', 'Gamita sa pagkuwenta sa adlaw-adlaw nga sweldo gikan sa binulang sweldo o baliktad.', 'Ginagamit sa pagkuwenta sang inadlaw nga suweldo halin sa bulanon nga suweldo ukon baliskad.', 'Usaren iti panagkuwenta ti inaldaw a sueldo manipud binulan a sueldo wenno kasumbangir.')}</p>
              </div>
              {numeric('regionalDailyWage', local('Arawang sahod para sa tantiya (PHP)', 'Daily wage used for this estimate (PHP)', 'Adlaw-adlaw nga sweldo para sa banabana (PHP)', 'Inadlaw nga suweldo para sa banabana (PHP)', 'Inaldaw a sueldo para iti pagarup (PHP)'), local('Para sa daily-paid worker, ilagay ang aktwal na arawang basic wage; maaaring naka-fill ang regional minimum wage.', 'For daily-paid workers, enter the actual daily basic wage; the regional minimum may be prefilled.', 'Kon adlaw-adlaw ang imong bayad, isulod ang aktuwal nga batakang sweldo matag adlaw. Mahimong nakasulod na ang minimum nga sweldo sa rehiyon.', 'Kon inadlaw ang imo bayad, isulod ang aktuwal nga basehan nga suweldo kada adlaw. Mahimo nga nasulod na ang minimum nga suweldo sa rehiyon.', 'No inaldaw ti bayadmo, isurat ti pudno a kangrunaan a sueldo iti tunggal aldaw. Mabalin a naikabilen ti minimum a sueldo ti rehion.'))}
              {wageNumeric('unpaidDays', local('Araw na hindi nabayaran (Unpaid days worked)', 'Unpaid days worked', 'Mga adlaw sa trabaho nga wala mabayri', 'Mga adlaw nga gintrabaho nga wala mabayaran', 'Dagiti aldaw a nagtrabaho a di nabayadan'), local('Ilagay ang bilang ng araw na nagtrabaho ngunit hindi nabayaran ang regular na sahod.', 'Enter regular workdays with unpaid basic wages.', 'Isulod ang gidaghanon sa regular nga adlaw sa trabaho nga wala mabayri.', 'Isulod ang kadamuon sang regular nga adlaw nga nagtrabaho ka nga wala mabayaran.', 'Isurat ti bilang dagiti regular nga aldaw a nagtrabaho ka a di nabayadan.'))}
              {wageNumeric('monthsWorkedInCurrentYear', local('Buwan na naipasok ngayong taon para sa 13th Month Pay', 'Months worked this year for 13th month pay', 'Mga bulan nga nagtrabaho karong tuiga para sa ika-13 nga bulan nga sweldo', 'Mga bulan nga gintrabaho sini nga tuig para sa ika-13 nga bulan nga suweldo', 'Dagiti bulan a nagtrabaho ita a tawen para iti ika-13 a bulan a sueldo'), local('0 hanggang 12 buwan sa kasalukuyang taon sa ilalim ng PD 851.', '0 to 12 months in the current calendar year under PD 851.', '0 hangtod 12 ka bulan karong tuiga ubos sa PD 851.', '0 tubtob 12 ka bulan sini nga tuig suno sa PD 851.', '0 agingga 12 a bulan iti agdama a tawen sigun iti PD 851.'), 12, '1')}
              {wageNumeric('unusedServiceIncentiveLeaveDays', local('Hindi nagamit na Service Incentive Leave (SIL) days', 'Unused Service Incentive Leave (SIL) days', 'Mga adlaw sa Service Incentive Leave (SIL) nga wala magamit', 'Mga adlaw sang Service Incentive Leave (SIL) nga wala magamit', 'Dagiti aldaw ti Service Incentive Leave (SIL) a di nausar'), local('0 hanggang 5 araw sa ilalim ng Art. 95; nakadepende ang eligibility sa coverage at haba ng serbisyo.', '0 to 5 unused days under Labor Code Art. 95; eligibility depends on coverage and service.', '0 hangtod 5 ka adlaw nga wala magamit ubos sa Art. 95 sa Labor Code. Ang kwalipikasyon nagdepende sa sakop ug gidugayon sa serbisyo.', '0 tubtob 5 ka adlaw nga wala magamit suno sa Art. 95 sang Labor Code. Ang kwalipikasyon nagadepende sa sakop kag kalawigon sang serbisyo.', '0 agingga 5 nga aldaw a di nausar sigun iti Art. 95 ti Labor Code. Agdepende ti kualipikasion iti saklaw ken kaatiddog ti serbisyo.'), 5, '1')}
              <div>
                <label htmlFor="worker-separationCause" className={civicLabel}>{local('Bakit natapos ang trabaho?', 'Why did the job end?', 'Ngano nahuman ang trabaho?', 'Ngaa natapos ang trabaho?', 'Apay a nagpatingga ti trabaho?')}</label>
                <select id="worker-separationCause" autoComplete="off" className={control} value={profile.separationCause ?? 'none'} onChange={event => update('separationCause', event.target.value as WorkerProfileInput['separationCause'])}>
                  <option value="none">{local('Walang claim / Kusang nag-resign', 'No claim / I resigned', 'Walay claim / Boluntaryong miundang', 'Wala sing claim / Boluntaryo nga nag-untat', 'Awan ti claim / Nagresign a bukod')}</option>
                  <option value="redundancy">{local('Inalis ang posisyon o pinalitan ng makina (1 buwang sahod bawat taon)', 'Position removed or replaced by equipment (1 month pay per year)', 'Giwagtang ang posisyon o gipulihan og makina (1 ka bulan nga sweldo matag tuig)', 'Ginkuha ang posisyon ukon gin-ilisan sang makina (1 ka bulan nga suweldo kada tuig)', 'Naikkat ti posision wenno nasukat ti makina (1 bulan a sueldo tunggal tawen)')}</option>
                  <option value="retrenchment_closure">{local('Nagbawas ng tao dahil sa pagkalugi, pagsasara, o sakit na saklaw ng batas (kalahating buwang sahod bawat taon)', 'Staff cut due to losses, closure, or a qualifying illness (half a month pay per year)', 'Gipamenosan ang mga mamumuo tungod sa kapildihan, pagsira, o sakit nga sakop sa balaod (tunga ka bulan nga sweldo matag tuig)', 'Nagbuhin sang empleyado tungod sa kapierdehan, pagsira, ukon sakit nga sakop sang layi (tunga ka bulan nga suweldo kada tuig)', 'Pinaspasan dagiti trabahante gapu iti pannakalugi, panagsara, wenno sakit a saklaw ti linteg (kagudua a bulan a sueldo tunggal tawen)')}</option>
                </select>
                <p className="mt-1 text-xs text-slate-600">{local('Tantiya lamang ito. Nakadepende ang separation pay sa dahilan ng pagtigil ng trabaho at payroll records; magtanong sa DOLE.', 'Estimate only. Separation pay depends on why the job ended and payroll records; confirm with DOLE.', 'Banabana lamang kini. Ang separation pay nagdepende sa hinungdan sa pagtapos sa trabaho ug sa mga rekord sa sweldo. Pangutana sa DOLE.', 'Banabana lang ini. Ang separation pay nagadepende sa rason sang pagtapos sang trabaho kag rekord sang suweldo. Mamangkot sa DOLE.', 'Pagarup laeng. Ti separation pay ket naibatay iti rason ti panagpatingga ti trabaho ken payroll records; damagen iti DOLE.')}</p>
              </div>
              {profile.separationCause && profile.separationCause !== 'none' && wageNumeric('yearsOfService', local('Haba ng serbisyo (Years of service)', 'Years of service', 'Mga tuig sa serbisyo', 'Mga tuig sang serbisyo', 'Tawen ti serbisyo'), local('Ilagay ang taon at bahagi nito; binibilang na isang taon ang hindi bababa sa 6 na buwan.', 'Enter completed years and any fraction; at least 6 months is counted as one year.', 'Isulod ang gidaghanon sa tibuok tuig ug ang bahin sa tuig kon aduna. Ang labing menos 6 ka bulan ihapong usa ka tuig.', 'Isulod ang kabilugan nga tuig kag bahin sang tuig kon may ara. Ang indi magnubo sa 6 ka bulan ginaisip nga isa ka tuig.', 'Isurat dagiti kompleto a tawen ken paset ti tawen no adda. Maibilang a maysa a tawen ti di nababbaba iti 6 a bulan.'))}
              {wageNumeric('unpaidOvertimeHours', local('Unpaid Overtime (oras)', 'Unpaid overtime (hours)', 'Wala mabayring overtime (oras)', 'Wala mabayaran nga overtime (oras)', 'Di nabayadan nga overtime (oras)'), local('Opsyonal. Tinataya sa 125% ng hourly rate para sa overtime sa regular na araw.', 'Optional. Estimated at 125% of hourly rate for regular-day overtime.', 'Opsyonal. Gibanabana sa 125% sa sweldo matag oras ang overtime sa regular nga adlaw.', 'Opsyonal. Ginabanabana sa 125% sang suweldo kada oras ang overtime sa regular nga adlaw.', 'Opsyonal. Pagarupen iti 125% ti sueldo iti oras para iti overtime iti regular nga aldaw.'))}
              {wageNumeric('unpaidHolidayDays', local('Unpaid Regular Holiday (araw)', 'Unpaid regular holiday (days)', 'Wala mabayring regular nga holiday (adlaw)', 'Wala mabayaran nga regular nga holiday (adlaw)', 'Di nabayadan a regular a holiday (aldaw)'), local('Opsyonal. Tinataya sa 100% ng daily wage para sa hindi nabayarang regular holiday.', 'Optional. Estimated at 100% of daily wage for unpaid regular-holiday pay.', 'Opsyonal. Gibanabana sa 100% sa adlaw-adlaw nga sweldo ang wala mabayri nga regular nga holiday.', 'Opsyonal. Ginabanabana sa 100% sang inadlaw nga suweldo ang wala mabayaran nga regular nga holiday.', 'Opsyonal. Pagarupen iti 100% ti inaldaw a sueldo para iti di nabayadan a regular a holiday.'))}
            </div>
            <div aria-live="polite" aria-atomic="true" className="min-w-0 space-y-3 rounded-xl border border-[#E2DFD6] bg-[#FAF9F5] p-4">
              <h3 className="font-bold">{local('Live na tantiya ng SEnA claim', 'Live SEnA claim estimate', 'Banabana karon sa SEnA claim', 'Banabana subong sang SEnA claim', 'Agdama a pagarup ti SEnA claim')}</h3>
              {wageClaimsTable()}
              <p className="text-xs text-slate-600">{local('Tantiya lamang. Ang aktwal na 13th-month pay ay base sa basic salary na kinita sa taon; nakaaapekto ang coverage, iskedyul, kaltas at records sa pinal na claim.', 'Estimate only. Actual 13th-month pay uses basic salary earned in the year; coverage, work schedule, deductions and records affect final claims.', 'Banabana lamang. Ang aktuwal nga ika-13 nga bulan nga sweldo gibase sa batakang sweldo nga nakuha sa tuig. Ang sakop, iskedyul, mga kaltas ug mga rekord makaapekto sa kataposang claim.', 'Banabana lang ini. Ang aktuwal nga ika-13 nga bulan nga suweldo suno sa basehan nga suweldo nga kinitaan sa sulod sang tuig. Ang sakop, iskedyul, mga kaltas kag rekord makaapekto sa katapusan nga claim.', 'Pagarup laeng. Ti pudno nga ika-13 a bulan a sueldo ket naibatay iti kangrunaan a sueldo a nasapul iti tawen. Maapektaran ti maudi a claim ti saklaw, iskediul, kaltas ken rekord.')}</p>
            </div>
          </>}
          {profile.scenario !== 'wages' && <LiveReliefBreakdownBox title={local('Live na benefit / loan preview', 'Live benefit / loan preview', 'Pasiunang banabana sa benepisyo o utang', 'Pasiuna nga banabana sang benepisyo ukon hulam', 'Umuna a pagarup ti benepisio wenno loan')} rows={previewRows} note={profile.scenario === 'loans' && result.loans.length === 0 ? (local('Walang loan illustration sa record ngayon. Kumpirmahin ang hulog at remittances.', 'No loan illustration for the current record. Confirm contributions and remittances.', 'Walay banabanang utang para sa kasamtangang rekord. Kumpirmaha ang mga hulog ug pagpadala sa bayad.', 'Wala sing banabana sang hulam para sa subong nga rekord. Kumpirmaha ang mga hulog kag pagpadala sang bayad.', 'Awan ti pagarup ti loan iti agdama a rekord. Pasingkedam dagiti kontribusion ken remittance.')) : (local('Tantiya lamang. Hiwalay ang mga loan at grant; ahensya ang magkukumpirma ng records at approval.', 'Estimates only. Separate loans and grants are not added into one entitlement; agencies verify records and approval.', 'Mga banabana lamang. Lahi-lahi ang mga utang ug hatag. Ang mga ahensya ang mokumpirma sa mga rekord ug pag-apruba.', 'Mga banabana lang ini. Separado ang mga hulam kag hatag. Ang mga ahensya ang makumpirma sang mga rekord kag pag-apruba.', 'Pagarup laeng dagitoy. Agsina dagiti loan ken grant. Dagiti ahensia ti mangpasingked kadagiti rekord ken aprobasion.'))} />}
        </>}
        {step === 3 && <>
          <QuickStartActionCard pillar="worker" language={language} scenario={profile.scenario} sector={profile.sector} />
          <PlainLanguageGlossaryCard pillar="worker" language={language} />
          {ofwCase && <OFWCaseTrackerCard record={ofwCase} onChange={updateOFWCase} language={language} />}
          {ofwCaseStorageError && (profile.sector === 'ofw' || ofwCase) && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-slate-800">{local('Hindi na-load o na-save ang OFW case sa browser na ito. Suriin ang local storage bago umalis sa page.', 'The OFW case could not be loaded or saved in this browser. Check local storage before leaving this page.', 'Wala maablihi o matipigi ang kaso sa OFW niini nga browser. Susiha ang lokal nga tipiganan sa dili pa mobiya sa panid.', 'Wala maabrihan ukon matipigan ang kaso sang OFW sa sini nga browser. Usisaa ang lokal nga tipiganan antes maghalin sa panid.', 'Saan a nalukat wenno naidulin ti kaso ti OFW iti daytoy a browser. Sukimatem ti lokal a pagidulinan sakbay a pumanaw iti panid.')}</p>}
          <section className={civicCard}>
            {stepHeader}
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{local('Handa na ang inyong gabay', 'Your guide is ready', 'Andam na ang imong giya', 'Handa na ang imo giya', 'Nakasagana ti giyam')}</span>
            <p className="text-sm leading-relaxed text-slate-600">{local('Tantiya lamang; ahensya ang magkukumpirma ng records at approval. Hiwalay ang loans, grants at monthly allowance.', 'Estimates only; agencies confirm records, eligibility and approval. Loans, grants and monthly allowances remain separate.', 'Mga banabana lamang. Ang ahensya ang mokumpirma sa rekord, kwalipikasyon ug pag-apruba. Lahi-lahi ang utang, hatag ug binulang alawans.', 'Mga banabana lang ini. Ang ahensya ang makumpirma sang mga rekord, kwalipikasyon kag pag-apruba. Separado ang hulam, hatag kag bulanon nga alawans.', 'Pagarup laeng dagitoy. Ti ahensia ti mangpasingked kadagiti rekord, kualipikasion ken aprobasion. Agsina dagiti loan, grant ken binulan nga allowance.')}</p>
            <p className="text-sm font-semibold">{scenarioTitles[profile.scenario] ?? ''}</p>
            <p className="text-sm tabular-nums">{result.matchedPrograms.length} {local('programang maaaring itanong', 'programs to ask about', 'ka programa nga mahimong pangutan-on', 'ka programa nga mahimo pamangkuton', 'a programa a mabalin a damagen')}</p>
          </section>
          <WorkerJobLossPlaybookCard profile={profile} worksheet={worksheet} result={result} language={language} onOpenDemandLetter={() => onOpenPrintWorksheet?.('demand_letter')} />
          {profile.scenario === 'pension_savings' && result.pension && result.mp2 && <section role="region" aria-labelledby="worker-pension-result" className={`${civicCard} min-w-0 space-y-4`}>
            <h3 id="worker-pension-result" className="text-lg font-bold text-slate-900">{pensionText.result}</h3>
            <p role="status" aria-atomic="true" className="sr-only">{pensionText.monthlyPension}: {peso(result.pension.totalMonthlyPension)}. {pensionText.maturity}: {peso(result.mp2.totalValueAtMaturity)}.</p>
            {government && !result.pension.eligible && <div role="alert" className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
              <span className="inline-flex rounded-full border border-amber-500 bg-white px-3 py-1.5 font-bold">{pensionText.gsisIneligibleTitle}</span>
              <p className="mt-2 font-semibold">{pensionText.gsisIneligibleMessage}</p>
            </div>}
            <p className="text-sm text-slate-600">{pensionText.pensionNote}</p>
            <details className="rounded-lg border border-[#E2DFD6] p-3 text-xs text-slate-600">
              <summary className="min-h-[44px] cursor-pointer py-3 font-semibold focus-ring">{pensionText.calculationBasis}</summary>
              <p>{localizedPensionExplanation(result.pension.formulaUsed, language)}</p>
            </details>
            <dl className="grid min-w-0 gap-x-4 gap-y-2 rounded-xl border border-[#E2DFD6] bg-[#FAF9F5] p-4 sm:grid-cols-2">
              <dt className="text-sm font-semibold">{pensionText.base}</dt><dd className="text-sm font-bold tabular-nums sm:text-right">{peso(result.pension.baseMonthlyPension)}</dd>
              <dt className="text-sm font-semibold">{pensionText.additional}</dt><dd className="text-sm tabular-nums sm:text-right">{peso(result.pension.additionalBenefit)}</dd>
              {result.pension.supplementalAllowance > 0 && <><dt className="text-sm font-semibold">{pensionText.supplemental}</dt><dd className="text-sm tabular-nums sm:text-right">{peso(result.pension.supplementalAllowance)}</dd></>}
              <dt className="text-sm font-bold">{pensionText.monthlyPension}</dt><dd className="text-base font-extrabold tabular-nums text-blue-900 sm:text-right">{peso(result.pension.totalMonthlyPension)}</dd>
              {result.pension.thirteenthMonthPension > 0 && <><dt className="text-sm font-semibold">{pensionText.thirteenth}</dt><dd className="text-sm tabular-nums sm:text-right">{peso(result.pension.thirteenthMonthPension)}</dd></>}
              {result.pension.lumpSumEstimate > 0 && <><dt className="text-sm font-semibold">{pensionText.lumpEstimate}</dt><dd className="text-sm font-bold tabular-nums sm:text-right">{peso(result.pension.lumpSumEstimate)}</dd></>}
            </dl>
            {!government && <div className="min-w-0 rounded-xl border border-[#E2DFD6] p-4">
              <h4 className="mb-2 text-sm font-bold">{pensionText.formulaComparison}</h4>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm tabular-nums">
                <dt>{pensionText.formula1}</dt><dd className="text-right">{peso(result.pension.formulaComparison.formula1)}</dd>
                <dt>{pensionText.formula2}</dt><dd className="text-right">{peso(result.pension.formulaComparison.formula2)}</dd>
                <dt>{pensionText.minimum}</dt><dd className="text-right">{peso(result.pension.formulaComparison.guaranteedMin)}</dd>
              </dl>
            </div>}
            {government && <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <article className="rounded-xl border border-[#E2DFD6] p-4">
                <h4 className="text-sm font-bold">{pensionText.gsisFiveYear}</h4>
                <p className="mt-2 text-lg font-extrabold tabular-nums text-blue-900">{peso(result.pension.gsisFiveYearLumpSum)}</p>
                <p className="text-xs text-slate-600">{pensionText.gsisFiveYearTiming}</p>
              </article>
              <article className="rounded-xl border border-[#E2DFD6] p-4">
                <h4 className="text-sm font-bold">{pensionText.gsisCash}</h4>
                <p className="mt-2 text-lg font-extrabold tabular-nums text-blue-900">{peso(result.pension.gsisCashPayment)}</p>
                <p className="text-xs text-slate-600">{pensionText.gsisCashTiming}</p>
              </article>
            </div>}
            <div className="min-w-0 space-y-3">
              <div>
                <h4 className="text-base font-bold">{pensionText.mp2Title}</h4>
                <p className="text-sm font-semibold">{pensionText.payout}: {result.mp2.payoutType === 'annual' ? pensionText.annual : pensionText.compounded}</p>
                <p className="text-sm text-slate-600">{pensionText.hint}</p>
                <p className="text-xs text-slate-600">{pensionText.mp2Method}</p>
              </div>
              <div tabIndex={0} role="region" aria-label={pensionText.maturity} className="min-w-0 overflow-x-auto rounded-lg border border-[#E2DFD6] focus-ring">
                <table className="w-full min-w-[640px] text-xs tabular-nums">
                  <caption className="sr-only">{pensionText.maturity}</caption>
                  <thead className="bg-[#FAF9F5] text-left"><tr>
                    <th scope="col" className="p-2">{pensionText.tableYear}</th><th scope="col" className="p-2 text-right">{pensionText.starting}</th>
                    <th scope="col" className="p-2 text-right">{pensionText.contributions}</th><th scope="col" className="p-2 text-right">{pensionText.dividend}</th>
                    <th scope="col" className="p-2 text-right">{pensionText.ending}</th><th scope="col" className="p-2 text-right">{pensionText.annualPayout}</th>
                  </tr></thead>
                  <tbody>{result.mp2.yearlyBreakdown.map(row => <tr key={row.year} className="border-t border-[#E2DFD6]">
                    <th scope="row" className="p-2 text-left">{row.year}</th><td className="p-2 text-right">{peso(row.startingBalance)}</td>
                    <td className="p-2 text-right">{peso(row.contributions)}</td><td className="p-2 text-right">{peso(row.dividendEarned)}</td>
                    <td className="p-2 text-right">{peso(row.endingBalance)}</td><td className="p-2 text-right">{peso(row.annualPayout)}</td>
                  </tr>)}</tbody>
                </table>
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm tabular-nums">
                <dt className="font-semibold">{pensionText.principal}</dt><dd className="text-right">{peso(result.mp2.totalPrincipal)}</dd>
                <dt className="font-semibold">{pensionText.totalDividends}</dt><dd className="text-right">{peso(result.mp2.totalDividends)}</dd>
                <dt className="font-bold">{pensionText.maturity}</dt><dd className="text-right font-bold">{peso(result.mp2.totalValueAtMaturity)}</dd>
              </dl>
            </div>
            <p className="text-xs text-slate-600">{pensionText.estimateOnly}</p>
          </section>}
          <div className={civicCard}>
            <label htmlFor="worker-roadmap-search" className={civicLabel}>{local('Hanapin ang loan o programa', 'Find a loan or program', 'Pangitaa ang utang o programa', 'Pangitaa ang hulam ukon programa', 'Birukem ti loan wenno programa')}</label>
            <div className="relative"><Search aria-hidden="true" className="pointer-events-none absolute left-3 top-3 h-5 w-5 text-slate-500" /><input autoComplete="off" id="worker-roadmap-search" type="search" className={`${civicInput} pl-10`} value={roadmapQuery} onChange={event => setRoadmapQuery(event.target.value)} /></div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={local('Roadmap: ahensya', 'Roadmap agencies', 'Mga ahensya sa giya', 'Mga ahensya sa giya', 'Dagiti ahensia iti giya')}>{['all', ...roadmapAgencies].map(agency => <button key={agency} type="button" aria-pressed={roadmapAgency === agency} className={roadmapAgency === agency ? civicSelectedPill : civicPill} onClick={() => setRoadmapAgency(agency)}>{agency === 'all' ? (local('Lahat ng programa', 'All programs', 'Tanang programa', 'Tanan nga programa', 'Amin a programa')) : agency}</button>)}</div>
            {(roadmapQuery || roadmapAgency !== 'all') && <button type="button" className={civicSecondary} onClick={() => { setRoadmapQuery(''); setRoadmapAgency('all'); }}>{local('I-clear ang roadmap filter', 'Clear roadmap filter', 'Tangtanga ang filter sa giya', 'Kuhaa ang filter sa giya', 'Ikkatem ti filter iti giya')}</button>}
            <p role="status" className="text-sm tabular-nums text-slate-600">{matchedPrograms.length} {local('programang tumutugma', 'program matches', 'ka programa ang nahiangay', 'ka programa ang nagakaigo', 'a programa ti maiyannatop')}</p>
            {(roadmapQuery || roadmapAgency !== 'all') && !matchedPrograms.length && !visibleLoans.length && <p className="text-sm">{local('Walang tugma sa roadmap filter. Subukan ang ibang pangalan o i-clear ang filter.', 'No roadmap matches. Try another name or clear the filter.', 'Walay nahiangay sa filter. Sulayi ang laing ngalan o tangtanga ang filter.', 'Wala sing nagakaigo sa filter. Sulayi ang iban nga ngalan ukon kuhaa ang filter.', 'Awan ti maiyannatop iti filter. Padasem ti sabali a nagan wenno ikkatem ti filter.')}</p>}
          </div>
          <ActionRoadmapStepCard language={language} step={1} title={local('Suriin ang Benefit / Loan Estimate', 'Review Your Benefit / Loan Estimate', 'Susiha ang Banabana sa Benepisyo o Utang', 'Usisaa ang Banabana sang Benepisyo ukon Hulam', 'Kitaem ti Pagarup ti Benepisio wenno Loan')} open>
          <div aria-live="polite" aria-atomic="true" className="bg-[#FAF9F5] border border-[#E2DFD6] rounded-xl p-4 tabular-nums space-y-2">
            {profile.scenario === 'maternity' && <>
              <p>{local('Mga araw ng leave', 'Leave days', 'Mga adlaw sa leave', 'Mga adlaw sang leave', 'Dagiti aldaw ti leave')}: <strong>{result.maternity.days}</strong></p>
              <p>{resultLabels.maternity}: <strong data-testid="worker-maternity-total">{peso(result.maternity.sssBenefit)}</strong></p>
              <p>{resultLabels.differential}: <strong>{peso(result.maternity.employerSalaryDifferential)}</strong></p>
              {government && <p>{resultLabels.governmentLeave}: {peso(result.maternity.governmentPaidLeave)}. {local('Kukumpirmahin ng payroll ng ahensya ang buong bayad.', 'Agency payroll confirms full pay.', 'Kumpirmahon sa payroll sa ahensya ang tibuok bayad.', 'Ang payroll sang ahensya ang makumpirma sang bug-os nga bayad.', 'Pasingkedan ti payroll ti ahensia ti naan-anay a bayad.')}</p>}
            </>}
            {profile.scenario === 'sickness' && <>
              <p>{resultLabels.sssClaim}: <strong>{peso(result.sickness.sssBenefit)}</strong> ({peso(result.sickness.sssDaily)} / {resultLabels.perDay})</p>
              <p>{local('Pansamantalang kabuuang kapansanan (TTD) sa Employees’ Compensation (EC)', 'Employees’ Compensation (EC) temporary total disability (TTD)', 'Temporaryong kinatibuk-ang kapansanan (TTD) sa Employees’ Compensation (EC)', 'Temporaryo nga bug-os nga kapansanan (TTD) sa Employees’ Compensation (EC)', 'Temporaryo a naan-anay a kapansanan (TTD) iti Employees’ Compensation (EC)')}: <strong>{peso(result.sickness.ecBenefit)}</strong> ({peso(result.sickness.ecDaily)} / {resultLabels.perDay})</p>
              <p>{resultLabels.ecMedical}: {peso(result.sickness.ecMedicalReimbursement)}</p>
              <p>{resultLabels.totalClaims}: <strong data-testid="worker-sickness-total">{peso(result.sickness.combinedBenefit)}</strong></p>
              <p>{local('Allowance ng tagapag-alaga sa permanenteng kapansanan', 'Permanent disability carer allowance', 'Alawans sa tig-atiman sa permanenteng kapansanan', 'Alawans sang nagaatipan sa permanente nga kapansanan', 'Allowance ti mangaywan iti permanente a kapansanan')}: {peso(result.sickness.ecCarerMonthly)} / {local('buwan (hiwalay sa kabuuang isang bayad)', 'month (separate from one-time total)', 'bulan (lahi sa kinatibuk-ang usa ra ka bayad)', 'bulan (separado sa kabilugan nga isa ka bayad)', 'bulan (naisina iti dagup a maysa a bayad)')}</p>
            </>}
            {profile.scenario === 'unemployment' && <p>{resultLabels.unemployment}: <strong data-testid="worker-unemployment-total">{peso(result.unemploymentBenefit)}</strong></p>}
            {profile.scenario === 'funeral' && <><p>{resultLabels.funeral}: {peso(result.funeral.regularBenefit)}</p><p>{resultLabels.ecFuneral}: {peso(result.funeral.ecBenefit)}</p><p>{local('Kabuuan', 'Total', 'Kinatibuk-an', 'Kabilugan', 'Dagup')}: <strong>{peso(result.funeral.combinedBenefit)}</strong></p><p className="text-sm">{local('Kailangan ng hiwalay na pagsusuri ng ahensya para sa survivor pension. Hindi ito kasama sa kabuuang tulong sa libing.', 'Survivor pension requires a separate agency assessment. It is excluded from the funeral total.', 'Kinahanglan og lahing pagsusi sa ahensya para sa pensyon sa nahibiling pamilya. Dili kini apil sa kinatibuk-ang tabang sa paglubong.', 'Kinahanglan sang separado nga pag-usisa sang ahensya para sa pensyon sang nabilin nga pamilya. Wala ini labot sa kabilugan nga bulig sa lubong.', 'Kasapulan ti naisina a panangamiris ti ahensia iti pension ti nabati a pamilia. Saan daytoy a karaman iti dagup a tulong iti ponpon.')}</p></>}
            {['livelihood', 'unemployment'].includes(profile.scenario) && <><p>{resultLabels.tupad}: {peso(result.livelihood.tupadEstimate)}</p><p>{resultLabels.bpbh}: {peso(result.livelihood.bpbhGrant)}</p><p className="text-sm">{local('Walang awtomatikong grant o trabaho. Kailangan ng aprubadong panukala para sa gamit o materyales ng DILP.', 'Grants and job placement are not automatic. DILP tools and materials require an approved proposal.', 'Walay awtomatikong hatag o trabaho. Kinahanglan ang giaprobahang plano para sa mga gamit o materyales sa DILP.', 'Wala sing awtomatiko nga hatag ukon trabaho. Kinahanglan ang gin-aprubahan nga plano para sa mga gamit ukon materyales sang DILP.', 'Saan nga awtomatiko ti grant wenno trabaho. Kasapulan ti naaprobaran a plano para kadagiti ramit wenno materiales ti DILP.')}</p></>}
            {profile.scenario === 'wages' && <div className="min-w-0 space-y-3">
              <p>{local(`Tinatayang SEnA claim: ${peso(result.wageClaims.totalClaim)}. Suriin ang bawat item at ikumpara sa iyong records.`, `Estimated SEnA claim: ${peso(result.wageClaims.totalClaim)}. Review each item and confirm it against your records.`, `Gibanabanang SEnA claim: ${peso(result.wageClaims.totalClaim)}. Susiha ang matag bahin ug itandi sa imong mga rekord.`, `Ginabanabana nga SEnA claim: ${peso(result.wageClaims.totalClaim)}. Usisaa ang kada bahin kag ipaanggid sa imo mga rekord.`, `Naipagarup a SEnA claim: ${peso(result.wageClaims.totalClaim)}. Kitaem ti tunggal banag ken ikomparam kadagiti rekordmo.`)}</p>
              {wageClaimsTable()}
              <p className="text-xs text-slate-600">{local('Panghanda lang ang mga halaga. Hindi ito pinal na pasya ng ahensya. Ipa-check sa DOLE ang separation pay at sa employer ang 13th-month at leave pay.', 'Preparation estimates only, not an agency decision. Ask DOLE to check separation pay and your employer to confirm 13th-month and leave pay.', 'Mga banabana kini para sa pagpangandam. Ang ahensya ang modesisyon. Ipasusi sa DOLE ang separation pay ug ipakumpirma sa employer ang ika-13 nga bulan nga sweldo ug bayad sa leave.', 'Mga banabana ini para sa pagpanghanda. Ang ahensya ang magadesisyon. Ipausisa sa DOLE ang separation pay kag pakumpirma sa employer ang ika-13 nga bulan nga suweldo kag bayad sa leave.', 'Pagarup laeng dagitoy a gatad para iti panagsagana, saan a pinal a pangngeddeng ti ahensia. Damagen iti DOLE ti separation pay ken iti employer ti 13th-month ken leave pay.')}</p>
              <button type="button" className={civicPrimary} onClick={() => {
                onWorksheetChange({ ...worksheet, worksheetUnpaidDetails: result.wageClaims.formattedSummary });
                onOpenPrintWorksheet?.('sena');
              }}>{local('Ilipat ang Kuwenta sa SEnA Worksheet', 'Transfer estimate to SEnA Worksheet', 'Ibalhin ang Kuwenta sa SEnA Worksheet', 'Isaylo ang Kuwenta sa SEnA Worksheet', 'Iyalis ti Kuwenta iti SEnA Worksheet')}</button>
            </div>}
            {profile.scenario === 'loans' && <p>{result.loans.length} {local('posibleng loan na tinantiya. Hiwalay ang bawat loan.', 'potential loan estimates. Each loan is assessed separately.', 'ka posibleng utang nga gibanabana. Lahi-lahi ang pagsusi sa matag utang.', 'ka posible nga hulam nga ginabanabana. Separado ang pag-usisa sang kada hulam.', 'a mabalin a loan a napagarup. Agsina ti panangamiris iti tunggal loan.')}</p>}
          </div>
          {profile.scenario === 'loans' && <div className="space-y-4">
            {result.loans.length === 0 && <p>{local('Walang loan illustration sa kasalukuyang record. Suriin ang contributions, recent payments, MSC, remittances at net pay.', 'There is no loan estimate for the current record. Check contributions, recent payments, MSC, remittances and take-home pay.', 'Walay banabanang utang para sa kasamtangang rekord. Susiha ang mga hulog, bag-ong bayad, MSC, gipadalang bayad ug madawat nga sweldo human sa kaltas.', 'Wala sing banabana sang hulam para sa subong nga rekord. Usisaa ang mga hulog, bag-o nga bayad, MSC, ginpadala nga bayad kag madawat nga suweldo pagkatapos sang kaltas.', 'Awan ti pagarup ti loan iti agdama a rekord. Kitaem dagiti kontribusion, kabbaro a bayad, MSC, remittance ken maiuwi a sueldo.')}</p>}
            {visibleLoans.map(l => <article key={l.id} className="border border-[#E2DFD6] rounded-xl p-4 animate-cascade-item relief-pillar">
              <h3 className="font-bold text-lg">{l.name}</h3>
              <dl className="grid grid-cols-2 gap-2 text-sm tabular-nums mt-3">
                <dt>{local('Kabuuang halaga ng utang', 'Gross principal', 'Kinatibuk-ang kantidad sa utang', 'Kabilugan nga kantidad sang hulam', 'Dagup a gatad ti loan')}</dt><dd className="text-right">{peso(l.grossPrincipal)}</dd>
                <dt>{local('Bayad sa serbisyo', 'Service fee', 'Bayad sa serbisyo', 'Bayad sa serbisyo', 'Bayad ti serbisyo')}</dt><dd className="text-right">{peso(l.serviceFee)}</dd>
                <dt>{local('Paunang interes', 'Advance interest', 'Unang kaltas sa interes', 'Una nga kaltas sa interes', 'Pauna nga interes')}</dt><dd className="text-right">{peso(l.advanceInterest)}</dd>
                <dt>{local('Seguro / mga kaltas', 'Insurance / offsets', 'Seguro / mga kaltas', 'Seguro / mga kaltas', 'Seguro / dagiti kaltas')}</dt><dd className="text-right">{peso(l.insurance + l.offset)}</dd>
                <dt>{resultLabels.proceeds}</dt><dd className="text-right font-bold">{peso(l.netProceeds)}</dd>
                <dt>{local('Nakasulat na taunang porsiyento', 'Stated annual rate', 'Nakasulat nga tinuig nga porsiyento', 'Nakasulat nga tuigan nga porsiyento', 'Naisurat a tawen a porsiento')}</dt><dd className="text-right">{(l.annualRate * 100).toFixed(2)}%</dd>
                <dt>{local('Tinatayang buwanang bayad', 'Monthly illustration', 'Gibanabanang binulang bayad', 'Ginabanabana nga bulanon nga bayad', 'Naipagarup a binulan a bayad')}</dt><dd className="text-right font-bold">{peso(l.monthlyAmortization)}</dd>
                <dt>{local('Panahon ng pagbabayad / palugit', 'Repayments / grace', 'Panahon sa pagbayad / palugit', 'Tion sang pagbayad / palugit', 'Panawen ti panagbayad / palugit')}</dt><dd className="text-right">{l.termMonths} / {l.graceMonths} {local('buwan', 'months', 'ka bulan', 'ka bulan', 'a bulan')}</dd>
              </dl>
              <p className="text-xs mt-3 text-slate-600">{l.note}</p>
              <details className="mt-3"><summary className="min-h-[44px] py-3 cursor-pointer font-bold focus-ring">{local('Tingnan ang repayment schedule', 'View the repayment schedule', 'Tan-awa ang iskedyul sa pagbayad', 'Tan-awa ang iskedyul sang pagbayad', 'Kitaem ti iskediul ti panagbayad')}</summary>
                <div className="max-h-80 overflow-y-auto"><table className="w-full text-xs tabular-nums"><caption className="text-left pb-2">{local('Niro-round ang tantiya. Inaayos ang sentimo sa huling bayad.', 'Rounded estimate. The final payment adjusts for cents.', 'Gi-round ang banabana. Ipahiangay ang kulang o sobrang sentimo sa kataposang bayad.', 'Ginpalapit ang banabana. Ginatadlong ang sentimo sa katapusan nga bayad.', 'Na-round ti pagarup. Maitunos dagiti sentimo iti maudi a bayad.')}</caption><thead><tr><th>{resultLabels.month}</th><th>{local('Bayad', 'Payment', 'Bayad', 'Bayad', 'Bayad')}</th><th>{local('Interes', 'Interest', 'Interes', 'Interes', 'Interes')}</th><th>{local('Balanse', 'Balance', 'Balanse', 'Balanse', 'Balanse')}</th></tr></thead><tbody>
                  {l.schedule.map(row => <tr key={row.month}><td className="py-2">{row.month}</td><td className="text-right">{row.payment.toFixed(2)}</td><td className="text-right">{row.interest.toFixed(2)}</td><td className="text-right">{row.balance.toFixed(2)}</td></tr>)}
                </tbody></table></div>
              </details>
            </article>)}
          </div>}
          </ActionRoadmapStepCard>
          <ActionRoadmapStepCard language={language} step={2} title={local('Ihanda ang Records at Mag-file ng Claim', 'Prepare Records and File Your Claim', 'Andama ang mga Rekord ug Isumite ang Claim', 'Ihanda ang mga Rekord kag Isumite ang Claim', 'Isagana dagiti Rekord ken Isumitir ti Claim')} open>
          <p className="text-sm text-slate-600">{local('Tantiya lang ito; kailangan ang verified record at approval ng ahensiya.', 'Estimates only; agency approval and verified records are required.', 'Mga banabana lamang. Kinahanglan ang kumpirmadong mga rekord ug pag-apruba sa ahensya.', 'Mga banabana lang ini. Kinahanglan ang kumpirmado nga mga rekord kag ang pag-apruba sang ahensya.', 'Pagarup laeng dagitoy. Kasapulan dagiti napasingkedan a rekord ken ti aprobasion ti ahensia.')}</p>
          <details className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm">
            <summary className="min-h-[44px] py-3 cursor-pointer font-bold focus-ring">{local('Bakit ito mahalaga? / Batas at Paalala', 'Why this matters / Rules and reminders', 'Nganong importante kini? / Mga Lagda ug Pahimangno', 'Ngaa importante ini? / Mga Lagda kag Pahanumdom', 'Apay a napateg daytoy? / Dagiti Pagannurotan ken Palagip')}</summary>
            <div className="space-y-2 mt-2">{profile.scenario === 'maternity' && <p>{local('Hinahati sa 30 araw ang buwanang sahod para tantiyahin ang buong bayad. Maaaring makaapekto ang payroll ng employer at legal na kaltas sa dagdag na sahod. DOLE o SSS ang susuri sa mga kasong walang remittance.', 'The full-pay estimate divides monthly wages by 30 days. Employer payroll and lawful deductions may affect the differential. Non-remittance cases require DOLE or SSS assessment.', 'Bahina sa 30 ka adlaw ang binulang sweldo aron mabanabana ang tibuok bayad. Makaapekto ang payroll sa employer ug legal nga mga kaltas sa dugang nga sweldo. Ang DOLE o SSS ang mosusi sa kaso nga walay gipadalang hulog.', 'Bahina sa 30 ka adlaw ang bulanon nga suweldo para mabanabana ang bug-os nga bayad. Makaapekto ang payroll sang employer kag legal nga mga kaltas sa dugang nga suweldo. Ang DOLE ukon SSS ang magausisa sa kaso nga wala sing ginpadala nga hulog.', 'Bingayen iti 30 nga aldaw ti binulan a sueldo tapno mapagarup ti naan-anay a bayad. Mabalin nga apektaran ti payroll ti employer ken legal a kaltas ti nayon a sueldo. Ti DOLE wenno SSS ti mangamiris iti kaso nga awan ti remittance.')}</p>}{result.advisories.map(a => <p key={a}>{a}</p>)}</div>
          </details>
          <div className="space-y-3">{matchedPrograms.map((p, index) => <details open={index === 0} key={p.id} className="border-b border-[#E2DFD6]">
            <summary className="min-h-[44px] py-3 font-bold cursor-pointer focus-ring">{p.name}: {local('checklist at susunod na hakbang', 'checklist and next steps', 'listahan ug mosunod nga mga lakang', 'listahan kag masunod nga mga tikang', 'listaan ken dagiti sumaruno nga addang')}</summary>
            <div className="pb-4 space-y-2 text-sm"><p>{p.benefit}</p><p>{p.eligibility}</p><p>{p.basis}</p><ul className="list-disc pl-5">{p.checklist.map(c => <li key={c}>{c}</li>)}</ul><a href={p.source} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-[44px] text-blue-900 underline break-all">{local('Opisyal na source at application guidance', 'Official source and application guidance', 'Opisyal nga tinubdan ug giya sa aplikasyon', 'Opisyal nga ginhalinan kag giya sa pag-aplay', 'Opisial a nagtaudan ken giya iti aplikasion')}</a></div>
          </details>)}</div>
          </ActionRoadmapStepCard>
          <ActionRoadmapStepCard language={language} step={3} title={local('Dalhin ang Printable Worker Packet', 'Bring Your Printable Worker Packet', 'Dad-a ang mga Papel sa Mamumuo nga Ma-imprinta', 'Dal-a ang mga Papeles sang Mamumugon nga Maiprinta', 'Itugot dagiti Dokumento ti Mangmangged a Maiprinta')} open>
          <PrintablePacketCallout language={language} buttonLabel={local('Buksan ang Printable Worker Packet', 'Open Printable Worker Packet', 'Ablihi ang mga Papel sa Mamumuo nga Ma-imprinta', 'Abrihi ang mga Papeles sang Mamumugon nga Maiprinta', 'Lukatam dagiti Dokumento ti Mangmangged a Maiprinta')} onPrint={() => onOpenPrintWorksheet?.()} />
          </ActionRoadmapStepCard>
          <ShareChecklistCard text={buildWorkerShareText(projectWorkerShareInput(result, profile), language)} language={language} idPrefix="worker-share" />
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            <CrossPillarBridgeCard pillar="medical" title={local('Guarantee Letter sa ospital habang naghihintay ng SSS o EC claim', 'Hospital Guarantee Letter while your SSS or EC claim is pending', 'Guarantee Letter sa ospital samtang naghulat sa claim sa SSS o EC', 'Guarantee Letter sa ospital samtang ginahulat ang claim sa SSS ukon EC', 'Guarantee Letter iti ospital bayat ti panaguray iti claim ti SSS wenno EC')}
              description={local('Suriin ang Malasakit Centers at PCSO MAP para sa posibleng tulong sa ospital. Itanong sa Medical Social Service ang kasalukuyang requirements.', 'Review Malasakit Centers and PCSO MAP for possible hospital assistance. Ask the hospital social service desk about current requirements.', 'Susiha ang Malasakit Centers ug PCSO MAP para sa posibleng tabang sa ospital. Pangutan-a ang Medical Social Service sa ospital sa kasamtangang mga kinahanglanon.', 'Usisaa ang Malasakit Centers kag PCSO MAP para sa posible nga bulig sa ospital. Pamangkuta ang Medical Social Service sang ospital parte sa mga kinahanglanon subong.', 'Kitaem dagiti Malasakit Centers ken PCSO MAP para iti posible a tulong iti ospital. Damagem iti Medical Social Service ti ospital dagiti agdama a kasapulan.')}
              benefit={local('Hiwalay ang assessment ng tulong sa ospital at worker claims', 'Hospital assistance is assessed separately from worker claims', 'Lahi ang pagsusi sa tabang sa ospital ug sa claim sa mamumuo', 'Separado ang pag-usisa sang bulig sa ospital kag sang claim sang mamumugon', 'Agsina ti panangamiris ti tulong iti ospital ken claim ti mangmangged')}
              href="/?bridge=1" context={sharedContext} language={language} />
            <CrossPillarBridgeCard pillar="education" title={local('Tulong-edukasyon para sa mga anak na nag-aaral', 'Education support for children in school', 'Tabang sa edukasyon para sa mga anak nga nag-eskwela', 'Bulig sa edukasyon para sa mga bata nga nagaeskwela', 'Tulong iti edukasion para kadagiti annak nga ageskuela')}
              description={local('Tingnan ang CHED / UniFAST TES, Free Higher Education, o OWWA EDSP ayon sa requirements at available slots.', 'Explore CHED / UniFAST TES, Free Higher Education, or OWWA EDSP, subject to program rules and available slots.', 'Tan-awa ang CHED / UniFAST TES, Free Higher Education, o OWWA EDSP sumala sa mga lagda sa programa ug bakanteng puwesto.', 'Tan-awa ang CHED / UniFAST TES, Free Higher Education, ukon OWWA EDSP suno sa mga lagda sang programa kag bakante nga puwesto.', 'Kitaem ti CHED / UniFAST TES, Free Higher Education, wenno OWWA EDSP sigun kadagiti pagannurotan ti programa ken bakante a puwesto.')}
              benefit={local('Tulong-tuition o scholarship; may eligibility at funding requirements', 'Tuition support or scholarship; eligibility and funding apply', 'Tabang sa matrikula o scholarship sumala sa kwalipikasyon ug pondo', 'Bulig sa matrikula ukon scholarship suno sa kwalipikasyon kag pondo', 'Tulong iti matrikula wenno scholarship sigun iti kualipikasion ken pondo')}
              href="/edukasyon?bridge=1" context={sharedContext} language={language} />
          </div>
        </>}
  </>;
}
