import type { HospitalType, MedicalCase, PatientProfile } from '../types/assistance.ts';
import type { EducationMatch, EducationProgram, StudentEducationProfile } from '../types/education.ts';
import type { WorkerCalculationResult, WorkerProfileInput } from '../types/worker.ts';
import type { Language, LocalizedMap } from './i18n.ts';
import { MALASAKIT_CENTERS_DIRECTORY } from './data/malasakitCenters.ts';
import { educationPrograms } from './data/educationPrograms.ts';
import { workerDirectory, workerPrograms } from './data/workerPrograms.ts';

export const CANONICAL_SHARE_URL = 'https://tulongph.vercel.app';

export interface MedicalShareInput {
  hospitalType: HospitalType;
  matchedCatalogHospitalName?: string;
  matchedCatalogHotline?: string;
  hasSeniorOrPwd: boolean;
}

export interface EducationShareProgramItem {
  id: string;
  name: string;
  agency: string;
  annualCashAmount: number | null;
  tuitionAmount: number;
}

export interface EducationShareInput {
  educationLevel: StudentEducationProfile['educationLevel'];
  schoolType: StudentEducationProfile['schoolType'];
  annualTuitionAndFees: number;
  directTuitionRelief: number;
  netRemainingTuitionBalance: number;
  matchedPrograms: EducationShareProgramItem[];
  documents: string[];
}

export interface WorkerShareProgramItem {
  id: string;
  name: string;
  agency: string;
}

export interface WorkerShareInput {
  sector: WorkerProfileInput['sector'];
  scenario: WorkerProfileInput['scenario'];
  matchedPrograms: WorkerShareProgramItem[];
  estimatedBenefitTotal: number;
  checklist: string[];
  hotlines: { name: string; hotline: string }[];
}

const VALID_HOSPITAL_TYPES = new Set<HospitalType>(['public_doh', 'public_lgu', 'private']);
const VALID_EDUCATION_LEVELS = new Set<StudentEducationProfile['educationLevel']>(['jhs', 'shs', 'college', 'tvet', 'medicine']);
const VALID_SCHOOL_TYPES = new Set<StudentEducationProfile['schoolType']>(['public', 'suc_luc', 'private']);
const VALID_WORKER_SECTORS = new Set<WorkerProfileInput['sector']>(['private', 'government', 'self_employed', 'ofw', 'displaced']);
const VALID_WORKER_SCENARIOS = new Set<WorkerProfileInput['scenario']>([
  'loans',
  'maternity',
  'sickness',
  'unemployment',
  'wages',
  'livelihood',
  'funeral',
  'pension_savings',
]);

const EDUCATION_PROGRAM_MAP = new Map(educationPrograms.map(program => [program.id, program]));
const WORKER_PROGRAM_MAP = new Map(workerPrograms.map(program => [program.id, program]));

const ALLOWLISTED_WORKER_HOTLINES: Record<string, { name: string; hotline: string }> = Object.fromEntries(
  workerDirectory.map(entry => [entry.hotline, { name: entry.name, hotline: entry.hotline }])
);

function normalizeCatalogText(value: string): string {
  return value.trim().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/\s+/g, ' ').toLowerCase();
}

const EXACT_MALASAKIT_MAP = new Map(
  MALASAKIT_CENTERS_DIRECTORY.map(center => [normalizeCatalogText(center.hospitalName), center])
);

function clampFiniteNonNegative(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100) / 100;
}

function formatPeso(amount: number): string {
  const safe = clampFiniteNonNegative(amount);
  return `PHP ${safe.toLocaleString('en-PH', { maximumFractionDigits: 2 })}`;
}

function stripEmDashes(text: string): string {
  return text.replace(/\u2014/g, '-');
}

const FREE_REMINDER: LocalizedMap<string> = {
  taglish: 'Paalala: Libre ang tulong ng gobyerno. Huwag gumamit ng fixer at kumpirmahin sa opisyal na ahensya.',
  cebuano: 'Pahinumdom: Libre ang tabang sa gobyerno. Ayaw paggamit og fixer ug kumpirmaha sa opisyal nga ahensya.',
  ilocano: 'Palagip: Libre ti tulong ti gobyerno. Saan nga agaramat iti fixer ken kumpirmaran iti opisial nga ahensia.',
  en: 'Reminder: Government assistance is free. Avoid fixers and confirm final requirements with the official agency.',
};

export function projectMedicalShareInput(
  patient: Pick<PatientProfile, 'isSeniorCitizen' | 'isPWD'>,
  medicalCase: Pick<MedicalCase, 'hospitalType' | 'hospitalName'>
): MedicalShareInput {
  const hospitalType: HospitalType = VALID_HOSPITAL_TYPES.has(medicalCase.hospitalType)
    ? medicalCase.hospitalType
    : 'public_doh';
  const normalizedHospital = typeof medicalCase.hospitalName === 'string'
    ? normalizeCatalogText(medicalCase.hospitalName)
    : '';
  const exactCenter = normalizedHospital ? EXACT_MALASAKIT_MAP.get(normalizedHospital) : undefined;
  return {
    hospitalType,
    matchedCatalogHospitalName: exactCenter?.hospitalName,
    matchedCatalogHotline: exactCenter?.contactNumber,
    hasSeniorOrPwd: Boolean(patient.isSeniorCitizen || patient.isPWD),
  };
}

export function buildMedicalShareText(input: MedicalShareInput, language: Language = 'taglish'): string {
  const local = (tl: string, en: string, ceb: string, ilo: string) =>
    language === 'en' ? en : language === 'cebuano' ? ceb : language === 'ilocano' ? ilo : tl;

  const isPublic = input.hospitalType === 'public_doh' || input.hospitalType === 'public_lgu';
  const hospitalLabel = input.hospitalType === 'public_doh'
    ? local('Public Hospital (DOH)', 'Public Hospital (DOH)', 'Pampublikong Ospital (DOH)', 'Pampubliko nga Ospital (DOH)')
    : input.hospitalType === 'public_lgu'
    ? local('Public Hospital (LGU)', 'Public Hospital (LGU)', 'Pampublikong Ospital (LGU)', 'Pampubliko nga Ospital (LGU)')
    : local('Private Hospital', 'Private Hospital', 'Pribadong Ospital', 'Pribado nga Ospital');

  const steps: string[] = [
    'PhilHealth (Case Rate / Hospital Billing)',
  ];
  if (input.hasSeniorOrPwd) {
    steps.push('Senior Citizen / PWD Discount');
  }
  if (isPublic) {
    steps.push('Malasakit Center (MAIP)');
  }
  steps.push('PCSO MAP');
  steps.push('DOH Medical Assistance');
  steps.push('DSWD AICS');
  steps.push('Hospital Social Service (MSWD)');

  const docs = [
    'Valid ID',
    'Medical Abstract',
    'Final Billing / Statement of Account',
    'Barangay Certificate of Indigency',
    'PhilHealth MDR',
  ];

  const lines: string[] = [
    local(
      'TulongPH - Gabay sa Tulong Medikal',
      'TulongPH - Medical Assistance Checklist',
      'TulongPH - Giya sa Tabang Medikal',
      'TulongPH - Giya iti Tulong Medikal'
    ),
    `${local('Uri ng Ospital', 'Hospital Type', 'Klase sa Ospital', 'Kita ti Ospital')}: ${hospitalLabel}`,
  ];

  if (input.matchedCatalogHospitalName) {
    lines.push(`${local('Malasakit Desk (Catalog)', 'Malasakit Desk (Catalog)', 'Malasakit Desk (Catalog)', 'Malasakit Desk (Catalog)')}: ${input.matchedCatalogHospitalName}`);
    if (input.matchedCatalogHotline) {
      lines.push(`${local('Hotline ng Desk', 'Desk Hotline', 'Hotline sa Desk', 'Hotline ti Desk')}: ${input.matchedCatalogHotline}`);
    }
  }

  lines.push('');
  lines.push(`${local('Pagkakasunod-sunod ng Ahensya', 'Agency Sequence', 'Han-ay sa Ahensya', 'Pannakaurnos ti Ahensia')}:`);
  steps.forEach((step, idx) => lines.push(`${idx + 1}. ${step}`));

  lines.push('');
  lines.push(`${local('Karaniwang Dokumento', 'Standard Documents', 'Kasagarang Dokumento', 'Kadawyan a Dokumento')}:`);
  docs.forEach((doc, idx) => lines.push(`${idx + 1}. ${doc}`));

  lines.push('');
  lines.push(`${local('Opisyal na Hotlines', 'Official Hotlines', 'Opisyal nga Hotlines', 'Opisial a Hotlines')}:`);
  lines.push('- PhilHealth: (02) 8662-2588');
  lines.push('- DSWD: (02) 8931-8101');
  lines.push('- DOH: 1555');

  lines.push('');
  lines.push(FREE_REMINDER[language] ?? FREE_REMINDER.taglish);
  lines.push(CANONICAL_SHARE_URL);

  return stripEmDashes(lines.join('\n'));
}

export function projectEducationShareInput(
  evaluation: {
    directTuitionRelief: number;
    netRemainingTuitionBalance: number;
    tuitionProgram?: Pick<EducationProgram, 'id'> | null;
    primaryPrograms: Pick<EducationMatch, 'program' | 'annualCashAmount' | 'tuitionAmount'>[];
    supplementalPrograms: Pick<EducationMatch, 'program' | 'annualCashAmount' | 'tuitionAmount'>[];
  },
  profile: Pick<StudentEducationProfile, 'educationLevel' | 'schoolType' | 'annualTuitionAndFees'>
): EducationShareInput {
  const educationLevel = VALID_EDUCATION_LEVELS.has(profile.educationLevel) ? profile.educationLevel : 'college';
  const schoolType = VALID_SCHOOL_TYPES.has(profile.schoolType) ? profile.schoolType : 'public';

  const matchedPrograms: EducationShareProgramItem[] = [];
  const docSet = new Set<string>();

  if (evaluation.tuitionProgram) {
    const canonical = EDUCATION_PROGRAM_MAP.get(evaluation.tuitionProgram.id);
    if (canonical) {
      matchedPrograms.push({
        id: canonical.id,
        name: canonical.name,
        agency: canonical.agency,
        annualCashAmount: 0,
        tuitionAmount: clampFiniteNonNegative(evaluation.directTuitionRelief),
      });
      canonical.documents.forEach(doc => docSet.add(doc));
    }
  }

  for (const match of [...(evaluation.primaryPrograms ?? []), ...(evaluation.supplementalPrograms ?? [])]) {
    const canonical = EDUCATION_PROGRAM_MAP.get(match.program.id);
    if (!canonical) continue;
    if (matchedPrograms.some(item => item.id === canonical.id)) continue;
    matchedPrograms.push({
      id: canonical.id,
      name: canonical.name,
      agency: canonical.agency,
      annualCashAmount: match.annualCashAmount === null ? null : clampFiniteNonNegative(match.annualCashAmount),
      tuitionAmount: clampFiniteNonNegative(match.tuitionAmount),
    });
    canonical.documents.forEach(doc => docSet.add(doc));
  }

  return {
    educationLevel,
    schoolType,
    annualTuitionAndFees: clampFiniteNonNegative(profile.annualTuitionAndFees),
    directTuitionRelief: clampFiniteNonNegative(evaluation.directTuitionRelief),
    netRemainingTuitionBalance: clampFiniteNonNegative(evaluation.netRemainingTuitionBalance),
    matchedPrograms: matchedPrograms.slice(0, 6),
    documents: [...docSet].slice(0, 8),
  };
}

export function buildEducationShareText(input: EducationShareInput, language: Language = 'taglish'): string {
  const local = (tl: string, en: string, ceb: string, ilo: string) =>
    language === 'en' ? en : language === 'cebuano' ? ceb : language === 'ilocano' ? ilo : tl;

  const lines: string[] = [
    local(
      'TulongPH - Gabay sa Edukasyon at Scholarship',
      'TulongPH - Education and Scholarship Checklist',
      'TulongPH - Giya sa Edukasyon ug Scholarship',
      'TulongPH - Giya iti Edukasion ken Scholarship'
    ),
    `${local('Covered Tuition', 'Covered Tuition', 'Covered Tuition', 'Covered Tuition')}: ${formatPeso(input.annualTuitionAndFees)}`,
    `${local('Tantiya ng Tuition Relief', 'Estimated Tuition Relief', 'Banabana sa Tuition Relief', 'Pagarup a Tuition Relief')}: ${formatPeso(input.directTuitionRelief)}`,
    `${local('Natitirang Tuition', 'Remaining Tuition', 'Nabilin nga Tuition', 'Mabati a Tuition')}: ${formatPeso(input.netRemainingTuitionBalance)}`,
  ];

  if (input.matchedPrograms.length > 0) {
    lines.push('');
    lines.push(`${local('Mga Posibleng Programa', 'Matched Programs', 'Posibleng Programa', 'Posible a Programa')}:`);
    input.matchedPrograms.forEach((program, idx) => {
      const cashNote = program.annualCashAmount && program.annualCashAmount > 0
        ? ` (${formatPeso(program.annualCashAmount)}/yr)`
        : '';
      lines.push(`${idx + 1}. ${program.name} (${program.agency})${cashNote}`);
    });
  }

  if (input.documents.length > 0) {
    lines.push('');
    lines.push(`${local('Karaniwang Dokumento', 'Standard Documents', 'Kasagarang Dokumento', 'Kadawyan a Dokumento')}:`);
    input.documents.forEach((doc, idx) => lines.push(`${idx + 1}. ${doc}`));
  }

  lines.push('');
  lines.push(`${local('Opisyal na Ahensya', 'Official Agencies', 'Opisyal nga Ahensya', 'Opisial nga Ahensia')}:`);
  lines.push('- CHED / UniFAST: unifast.gov.ph');
  lines.push('- DOST-SEI: sei.dost.gov.ph');
  lines.push('- TESDA: tesda.gov.ph');

  lines.push('');
  lines.push(FREE_REMINDER[language] ?? FREE_REMINDER.taglish);
  lines.push(CANONICAL_SHARE_URL);

  return stripEmDashes(lines.join('\n'));
}

export function projectWorkerShareInput(
  calculation: Pick<
    WorkerCalculationResult,
    'matchedPrograms' | 'loans' | 'maternity' | 'sickness' | 'unemploymentBenefit' | 'funeral' | 'livelihood' | 'wageClaims' | 'pension' | 'mp2'
  >,
  profile: Pick<WorkerProfileInput, 'sector' | 'scenario'>
): WorkerShareInput {
  const sector = VALID_WORKER_SECTORS.has(profile.sector) ? profile.sector : 'private';
  const scenario = VALID_WORKER_SCENARIOS.has(profile.scenario) ? profile.scenario : 'loans';

  const matchedPrograms: WorkerShareProgramItem[] = [];
  const checklistSet = new Set<string>();

  for (const program of calculation.matchedPrograms ?? []) {
    const canonical = WORKER_PROGRAM_MAP.get(program.id);
    if (!canonical) continue;
    if (matchedPrograms.some(item => item.id === canonical.id)) continue;
    matchedPrograms.push({
      id: canonical.id,
      name: canonical.name,
      agency: canonical.agency,
    });
    canonical.checklist.forEach(item => checklistSet.add(item));
  }

  let estimatedBenefitTotal = 0;
  if (scenario === 'wages') {
    estimatedBenefitTotal = clampFiniteNonNegative(calculation.wageClaims?.totalClaim ?? 0);
  } else if (scenario === 'pension_savings') {
    estimatedBenefitTotal = clampFiniteNonNegative(
      (calculation.pension?.totalMonthlyPension ?? 0)
      || (calculation.pension?.lumpSumEstimate ?? 0)
      || (calculation.mp2?.totalValueAtMaturity ?? 0)
    );
  } else if (scenario === 'loans') {
    const firstLoan = (calculation.loans ?? []).find(loan => loan.grossPrincipal > 0 || loan.netProceeds > 0);
    estimatedBenefitTotal = clampFiniteNonNegative(firstLoan?.netProceeds ?? firstLoan?.grossPrincipal ?? 0);
  } else if (scenario === 'maternity') {
    estimatedBenefitTotal = clampFiniteNonNegative(
      (calculation.maternity?.sssBenefit ?? 0) + (calculation.maternity?.employerSalaryDifferential ?? 0) + (calculation.maternity?.governmentPaidLeave ?? 0)
    );
  } else if (scenario === 'sickness') {
    estimatedBenefitTotal = clampFiniteNonNegative(calculation.sickness?.combinedBenefit ?? 0);
  } else if (scenario === 'unemployment') {
    estimatedBenefitTotal = clampFiniteNonNegative(calculation.unemploymentBenefit ?? 0);
  } else if (scenario === 'funeral') {
    estimatedBenefitTotal = clampFiniteNonNegative(calculation.funeral?.combinedBenefit ?? 0);
  } else if (scenario === 'livelihood') {
    estimatedBenefitTotal = clampFiniteNonNegative(
      (calculation.livelihood?.tupadEstimate ?? 0) + (calculation.livelihood?.bpbhGrant ?? 0)
    );
  }

  const hotlines = Object.values(ALLOWLISTED_WORKER_HOTLINES);

  return {
    sector,
    scenario,
    matchedPrograms: matchedPrograms.slice(0, 6),
    estimatedBenefitTotal,
    checklist: [...checklistSet].slice(0, 8),
    hotlines,
  };
}

export function buildWorkerShareText(input: WorkerShareInput, language: Language = 'taglish'): string {
  const local = (tl: string, en: string, ceb: string, ilo: string) =>
    language === 'en' ? en : language === 'cebuano' ? ceb : language === 'ilocano' ? ilo : tl;

  const lines: string[] = [
    local(
      'TulongPH - Gabay sa Manggagawa at Benepisyo',
      'TulongPH - Worker Benefits Checklist',
      'TulongPH - Giya sa Manggagawa ug Benepisyo',
      'TulongPH - Giya iti Mangmangged ken Benepisio'
    ),
    `${local('Tantiya ng Benepisyo / Claim', 'Estimated Benefit / Claim', 'Banabana sa Benepisyo / Claim', 'Pagarup a Benepisio / Claim')}: ${formatPeso(input.estimatedBenefitTotal)}`,
  ];

  if (input.matchedPrograms.length > 0) {
    lines.push('');
    lines.push(`${local('Mga Posibleng Programa', 'Matched Programs', 'Posibleng Programa', 'Posible a Programa')}:`);
    input.matchedPrograms.forEach((program, idx) => {
      lines.push(`${idx + 1}. ${program.name} (${program.agency})`);
    });
  }

  if (input.checklist.length > 0) {
    lines.push('');
    lines.push(`${local('Karaniwang Dokumento', 'Standard Documents', 'Kasagarang Dokumento', 'Kadawyan a Dokumento')}:`);
    input.checklist.forEach((item, idx) => lines.push(`${idx + 1}. ${item}`));
  }

  lines.push('');
  lines.push(`${local('Opisyal na Hotlines', 'Official Hotlines', 'Opisyal nga Hotlines', 'Opisial a Hotlines')}:`);
  input.hotlines.forEach(entry => lines.push(`- ${entry.name}: ${entry.hotline}`));

  lines.push('');
  lines.push(FREE_REMINDER[language] ?? FREE_REMINDER.taglish);
  lines.push(CANONICAL_SHARE_URL);

  return stripEmDashes(lines.join('\n'));
}
