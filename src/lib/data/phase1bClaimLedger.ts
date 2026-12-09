import { CANCER_ASSISTANCE_FUND, CAF_REQUIRED_DOCUMENTS, DOH_CAF_ACCESS_SITES } from './cancerAssistanceFund.ts';
import { lguScholarshipPrograms, scholarshipListingStatus } from './lguScholarships.ts';
import { HOSPITAL_MATERNITY_CODE_GUIDE, PHILHEALTH_CASE_RATES, PHILHEALTH_Z_BENEFITS } from './philhealthRates.ts';

export type ClaimDisposition = 'verified_unchanged' | 'verified_correction' | 'historical' | 'unresolved';

export interface ClaimLedgerRow {
  id: string;
  scope: 'philhealth_case_rate' | 'philhealth_z' | 'philhealth_program' | 'caf_site' | 'caf_claim' | 'scholarship';
  baseline: string;
  issuer: string;
  sourceUrl: string;
  documentRef: string;
  section: string;
  checkedOn: string;
  effectiveDate: string;
  disposition: ClaimDisposition;
  currentGuidance: string;
}

const CHECKED_ON = '2026-12-09';
const NOT_READ = 'not read';
const CIRCULAR_INDEX_2024 = 'https://www.philhealth.gov.ph/circulars/2024/';
const ANNEX_A_URL = `${CIRCULAR_INDEX_2024}0037/AnnexA-ListofMedicalCaseRates.pdf`;
const BENEFITS_URL = 'https://www.philhealth.gov.ph/benefits/';
const MATERNITY_FAQ = 'https://www.philhealth.gov.ph/circulars/2026/TS-PC-2026-0005-English.pdf';
const HEMODIALYSIS_FAQ = 'https://www.philhealth.gov.ph/circulars/2024/TS_PC2024-0023.pdf';

const CASE_RATE_BASELINES: Record<string, string> = {
  pneumonia_severe: 'J18.9-S PHP 90,100',
  pneumonia_moderate: 'J18.9-M PHP 32,000',
  dengue_severe: 'A91 PHP 40,000',
  dengue_warning_signs: 'A90 PHP 16,000',
  stroke_hemorrhagic: 'I61.9 PHP 76,000',
  stroke_ischemic: 'I63.9 PHP 38,000',
  cesarean_section: 'Generic CS-01 PHP 30,000',
  normal_delivery: 'Generic NSD-01 PHP 9,750',
  hemodialysis_session: 'HEMO-01 PHP 6,350 per session, also stated as 156 sessions a year',
  peritoneal_dialysis: 'PD-01 PHP 14,000',
  chemotherapy_cycle: 'CHEMO-01 PHP 10,000',
  appendectomy: '47.0 PHP 24,000',
  cholecystectomy_lap: '51.23 PHP 45,000',
  cholecystectomy_open: '51.22 PHP 31,000',
  heart_attack_severe: 'I21.0-S PHP 96,000',
  heart_attack_standard: 'I21.9 PHP 40,000',
  acute_gastroenteritis: 'A09 PHP 11,800',
  chronic_kidney_disease: 'N18.9 PHP 35,000',
  asthma_exacerbation: 'J45.9 PHP 13,000',
  cataract_extraction: '13.41 PHP 16,000',
  fracture_implants: '79.3 PHP 45,000',
  hernia_repair: '53.0 PHP 21,000',
  diabetes_ketoacidosis: 'E11.1 PHP 18,000',
  sepsis_septic_shock: 'A41.9 PHP 60,000',
  newborn_care_package: 'NCP-01 PHP 2,900',
  hypertension_urgency: 'I10 PHP 12,000',
  congestive_heart_failure: 'I50.9 PHP 28,000',
  copd_exacerbation: 'J44.1 PHP 25,500',
  uti_severe: 'N39.0 PHP 10,500',
  typhoid_fever: 'A01.0 PHP 14,000',
  leptospirosis: 'A27.9 PHP 18,000',
  pulmonary_tuberculosis: 'A15.0 PHP 21,000',
  major_burn: 'T20-T32 PHP 55,000',
  meningitis_encephalitis: 'G00.9 PHP 42,000',
  mastectomy: '85.4 PHP 38,000',
  colectomy: '45.7 PHP 50,000',
  av_fistula_creation: '39.27 PHP 26,000',
  tonsillectomy: '28.2 PHP 18,000',
};

const SCHOLARSHIP_BASELINES: Record<string, string> = {
  'qc-scholarship-program': 'Varies by category. The 2026 QC Excel guide lists up to PHP 110,000 in tuition support and PHP 50,000 stipend per academic year.',
  'la-union-lueasp': 'Grant depends on the selected category and current provincial call. Confirm the amount with PYESDO.',
  'isabela-bro-ed': 'The provincial office lists tuition support of up to PHP 3,000 per semester at ISU and partner colleges, with up to PHP 3,000 in miscellaneous-fee support for agriculture-related courses. Other categories vary.',
  'bulacan-tulong-pang-edukasyon': 'A February 2026 payout report lists PHP 3,000 for students at state universities, colleges, and public senior high schools, and PHP 3,500 for private institutions. Confirm the amount in the next call.',
  'laguna-iskolar-ng-laguna': 'The provincial report confirms scholarship allowances but does not state the current amount. Confirm the category and award with the program office.',
  'palawan-akbay-sa-mag-aaral': 'Amount varies by scholarship category and was not stated in the current public reference. Confirm with the province.',
  'albay-provincial-educational-assistance': 'The 2026 Provincial Citizen Charter does not state a standard amount. Ask the Provincial Education Department about the current assistance category.',
  'iloilo-isip': 'The provincial 2024 report lists a PHP 3,500 monthly stipend, PHP 3,000 learning-resource assistance per semester, and a PHP 5,000 thesis or research allowance for graduating scholars. Verify current rates.',
  'cebu-cp-gifts': 'The 2026 program launch lists PHP 10,000 for each deserving college student and 5,900 slots for the season.',
  'northern-samar-nursing-scholarship': 'The provincial ordinance lists coverage for tuition, school fees, clinical requirements, lodging, books, uniforms, transportation, and other approved expenses. Confirm current limits with the province.',
  'zamboanga-agriculture-scholarship': 'The city reported PHP 40,000 per academic year, or PHP 20,000 per semester, in its May 2026 distribution report.',
  'cagayan-de-oro-city-scholarship': 'The 2025-2026 call described full tuition, matriculation and other fees, plus a monthly stipend. Confirm current award limits with the City Scholarships Office.',
  'davao-city-step': 'The 2025-2026 recipient report lists PHP 50,000, PHP 40,000, or PHP 15,000 per semester, depending on category. Verify current rates.',
  'south-cotabato-kpsgiap': 'The May 2026 provincial update lists up to PHP 45,000 per semester for regular scholars, limited to documented school expenses.',
  'agusan-del-norte-agnoriskolar': 'Varies by Provincial Special Education, Indigenous Peoples, Medical Scholarship, and other categories. The province has not published a standard amount in the linked notice.',
  'benguet-college-scholarship': 'The province confirms scholarship appropriations but the inspected sources do not state a current standard grant amount.',
  'lanao-del-sur-ranaw-iskolar': 'The 2026 pilot was described as covering tuition and other school fees, a monthly stipend, food allowance, and dormitory accommodation. Confirm the current approved package with the province.',
  'negros-occidental-nosp': 'Benefits depend on scholarship category. The provincial report describes free tuition and miscellaneous fees, book and uniform allowances, and other assistance. Confirm category limits with NOSP.',
  'paranaque-tulong-dunong-district-referral': 'UniFAST program guidance lists PHP 7,500 per regular semester, subject to prioritization and availability of funds. Confirm the current revised guidelines and local call.',
};

function row(partial: ClaimLedgerRow): ClaimLedgerRow {
  return partial;
}

function caseRateRows(): ClaimLedgerRow[] {
  return PHILHEALTH_CASE_RATES.map((rate) => {
    if (rate.id === 'hemodialysis_session') {
      return row({
        id: rate.id,
        scope: 'philhealth_case_rate',
        baseline: CASE_RATE_BASELINES.hemodialysis_session,
        issuer: 'Philippine Health Insurance Corporation',
        sourceUrl: HEMODIALYSIS_FAQ,
        documentRef: 'Tamang Sagot for Circular No. 2024-0023, question 1, page 1',
        section: 'Adjusted hemodialysis package: 156 sessions, PHP 6,350 per session, PHP 990,600 for the year',
        checkedOn: CHECKED_ON,
        effectiveDate: 'Circular 2024-0023 published September 10, 2024. The benefits-table 90-day figure is not the package year.',
        disposition: 'verified_unchanged',
        currentGuidance: 'Keep PHP 6,350 per identified hemodialysis session and 156 sessions a year for the adjusted package. Do not apply either figure to an unidentified dialysis case.',
      });
    }
    if (rate.id === 'cesarean_section' || rate.id === 'normal_delivery') {
      return row({
        id: rate.id,
        scope: 'philhealth_case_rate',
        baseline: CASE_RATE_BASELINES[rate.id],
        issuer: 'Philippine Health Insurance Corporation',
        sourceUrl: MATERNITY_FAQ,
        documentRef: 'Tamang Sagot for Circular No. 2026-0005, English',
        section: 'Hospital codes NSD01 PHP 29,000, 59513 PHP 58,000, 59514 PHP 58,000, and 59620 PHP 62,000',
        checkedOn: CHECKED_ON,
        effectiveDate: 'Published April 30, 2026 in the Philippine Daily Inquirer. The circular takes effect immediately after publication.',
        disposition: 'verified_correction',
        currentGuidance: 'Keep the generic figure as a planning benchmark only. Do not deduct it and do not replace every case with one hospital-code rate.',
      });
    }
    const code = rate.code ?? '';
    const medicalCode = /^[A-Za-z]\d/.test(code);
    const procedureCode = /^\d/.test(code);
    return row({
      id: rate.id,
      scope: 'philhealth_case_rate',
      baseline: CASE_RATE_BASELINES[rate.id] ?? rate.id,
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: medicalCode ? ANNEX_A_URL : CIRCULAR_INDEX_2024,
      documentRef: 'PhilHealth Circular No. 2024-0037, published December 28, 2024 in The Manila Times',
      section: medicalCode
        ? 'Annex A medical list. This preset was not matched to a row. Annex E was not read.'
        : procedureCode
          ? 'Annex B procedure list. This preset was not matched to a row, and the medical Annex A URL is not used. Annex F was not read.'
          : 'Package code. Not assigned to the medical Annex A list. Facility annexes were not read.',
      checkedOn: NOT_READ,
      effectiveDate: 'Annex row not read. Publication of Circular 2024-0037 is December 28, 2024.',
      disposition: 'unresolved',
      currentGuidance: 'Planning benchmark only. It is not deducted until the hospital bill states the amount.',
    });
  });
}

const Z_BASELINES: Record<string, string> = {
  breast_cancer: 'Up to PHP 1,400,000',
  cervical_cancer: 'PHP 120,000 to PHP 175,000, based on treatment modality',
  colorectal_cancer: 'PHP 150,000 to PHP 400,000, based on stage and treatment',
  prostate_cancer: 'PHP 100,000',
  pediatric_all: 'PHP 500,000 for the complete course of treatment',
  kidney_transplant: 'PHP 865,000 to PHP 2,146,000, based on donor type and regimen',
  cabg: 'PHP 660,000 standard risk or PHP 960,000 expanded risk',
  tetralogy_of_fallot: 'PHP 614,000',
  ventricular_septal_defect: 'PHP 498,000, or PHP 614,000 with severe pulmonary stenosis',
  peritoneal_dialysis: 'Adult PHP 389,640 to PHP 510,140; pediatric PHP 510,140 to PHP 1,269,000',
};

function zRows(): ClaimLedgerRow[] {
  const revised = new Set(['kidney_transplant', 'cabg', 'tetralogy_of_fallot', 'ventricular_septal_defect']);
  return PHILHEALTH_Z_BENEFITS.map((benefit) => row({
    id: `z:${benefit.id}`,
    scope: 'philhealth_z',
    baseline: Z_BASELINES[benefit.id] ?? benefit.id,
    issuer: 'Philippine Health Insurance Corporation',
    sourceUrl: revised.has(benefit.id)
      ? benefit.id === 'kidney_transplant'
        ? 'https://www.philhealth.gov.ph/circulars/2026/PC2026-0019.pdf'
        : 'https://www.philhealth.gov.ph/circulars/2026/PC2026-0020.pdf'
      : BENEFITS_URL,
    documentRef: revised.has(benefit.id)
      ? benefit.id === 'kidney_transplant' ? 'PhilHealth Circular No. 2026-0019' : 'PhilHealth Circular No. 2026-0020'
      : 'PhilHealth benefits table, Z Benefits',
    section: revised.has(benefit.id)
      ? 'Date of effectivity: 15 days after the November 21, 2026 publication named on the 2026 circular index.'
      : 'Benefits-table overview. Not a controlling circular.',
    checkedOn: revised.has(benefit.id) ? CHECKED_ON : NOT_READ,
    effectiveDate: revised.has(benefit.id)
      ? 'December 6, 2026. The package amount on the benefits table is not restated as the revised rate.'
      : 'Overview figure. Not matched to a controlling circular in this pass.',
    disposition: revised.has(benefit.id) ? 'verified_correction' : 'unresolved',
    currentGuidance: revised.has(benefit.id)
      ? 'Show the December 6, 2026 effectivity. The benefits-table amount was not verified under the revised circular. Do not deduct the package.'
      : 'Benefits-table overview only. It was not matched to a controlling circular and does not change the net bill.',
  }));
}

function programRows(): ClaimLedgerRow[] {
  return [
    row({
      id: 'maternity-hospital-codes',
      scope: 'philhealth_program',
      baseline: 'No code-specific hospital maternity guide',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: MATERNITY_FAQ,
      documentRef: 'Tamang Sagot for Circular No. 2026-0005, English',
      section: 'NSD01 PHP 29,000; 59513 PHP 58,000; 59514 PHP 58,000; 59620 PHP 62,000',
      checkedOn: CHECKED_ON,
      effectiveDate: 'Published April 30, 2026 in the Philippine Daily Inquirer. Effectivity is immediately after publication.',
      disposition: 'verified_correction',
      currentGuidance: HOSPITAL_MATERNITY_CODE_GUIDE.map((item) => `${item.code} ₱${item.rate.toLocaleString('en-PH')}`).join('; '),
    }),
    row({
      id: 'hemodialysis-year-limit',
      scope: 'philhealth_program',
      baseline: '156 sessions a year, up to ₱990,600',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: HEMODIALYSIS_FAQ,
      documentRef: 'Tamang Sagot for Circular No. 2024-0023, question 1, page 1, and question 12, page 5',
      section: '156 hemodialysis sessions in a calendar year. Sessions beyond 156 are not covered by the package.',
      checkedOn: CHECKED_ON,
      effectiveDate: 'Circular 2024-0023 published September 10, 2024. The benefits overview 90-day figure is not used.',
      disposition: 'verified_unchanged',
      currentGuidance: 'Use 156 sessions as the adjusted hemodialysis package year. Do not apply that year to peritoneal dialysis.',
    }),
    row({
      id: 'gamot-2027',
      scope: 'philhealth_program',
      baseline: 'Current YAKAP medicine list treated as the only drug rule',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: 'https://www.philhealth.gov.ph/circulars/2026/PC2026-0022.pdf',
      documentRef: 'PhilHealth Circular No. 2026-0022',
      section: 'Date of effectivity',
      checkedOn: CHECKED_ON,
      effectiveDate: 'January 1, 2027, after publication',
      disposition: 'historical',
      currentGuidance: 'Not a current rule. Do not apply it before that date.',
    }),
    row({
      id: 'tapat-2027',
      scope: 'philhealth_program',
      baseline: 'No TAPAT multiplier in the bill',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: 'https://www.philhealth.gov.ph/circulars/2026/PC2026_0023.pdf',
      documentRef: 'PhilHealth Circular No. 2026-0023',
      section: 'Additional 20 percent inpatient case rate for eligible direct contributors',
      checkedOn: CHECKED_ON,
      effectiveDate: 'January 1, 2027',
      disposition: 'historical',
      currentGuidance: 'Do not apply a blanket 20 percent multiplier.',
    }),
    row({
      id: 'yakap-2027',
      scope: 'philhealth_program',
      baseline: 'YAKAP clinic and medicine references for 2026',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: 'https://www.philhealth.gov.ph/circulars/2026/PC2026-0025.pdf',
      documentRef: 'PhilHealth Circular No. 2026-0025',
      section: 'Date of effectivity',
      checkedOn: CHECKED_ON,
      effectiveDate: 'January 1, 2027',
      disposition: 'historical',
      currentGuidance: 'The 2026 list stays labeled as current guidance. The 2027 revision is not applied yet.',
    }),
  ];
}

function cafRows(): ClaimLedgerRow[] {
  const sites = DOH_CAF_ACCESS_SITES.map((site) => row({
    id: `caf:${site.id}`,
    scope: 'caf_site',
    baseline: site.hospitalName,
    issuer: 'Department of Health',
    sourceUrl: CANCER_ASSISTANCE_FUND.accessSiteLocatorUrl,
    documentRef: 'CAF access-site locator linked from the app',
    section: site.in2025Locator
      ? 'Named in the linked locator titled Region CAF Access Sites 2025 [34 Sites], read December 9, 2026.'
      : 'Not named in the linked locator titled Region CAF Access Sites 2025 [34 Sites], read December 9, 2026.',
    checkedOn: CHECKED_ON,
    effectiveDate: '2025 locator. Not a current participation decision.',
    disposition: site.in2025Locator ? 'historical' : 'unresolved',
    currentGuidance: 'Ask the hospital whether it still participates. A missing name is not proof it stopped.',
  }));
  return [
    row({
      id: 'caf-ceiling',
      scope: 'caf_claim',
      baseline: 'Up to ₱150,000 per patient per year',
      issuer: 'Congress of the Philippines; Department of Health',
      sourceUrl: 'https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/86444',
      documentRef: 'Republic Act No. 11215',
      section: 'Cancer Assistance Fund establishment. No peso ceiling in the act.',
      checkedOn: CHECKED_ON,
      effectiveDate: 'Unconfirmed. No current DOH issuance for a peso ceiling was retrieved.',
      disposition: 'unresolved',
      currentGuidance: CANCER_ASSISTANCE_FUND.annualAssistanceLimitLabel,
    }),
    row({
      id: 'caf-checklist',
      scope: 'caf_claim',
      baseline: `${CAF_REQUIRED_DOCUMENTS.length} named documents`,
      issuer: 'Department of Health',
      sourceUrl: CANCER_ASSISTANCE_FUND.accessSiteLocatorUrl,
      documentRef: 'No current national checklist retrieved',
      section: 'Document names previously shown as requirements',
      checkedOn: NOT_READ,
      effectiveDate: 'Unconfirmed. No current national checklist was read.',
      disposition: 'unresolved',
      currentGuidance: 'Ask the access-site desk which documents it requires. These names are not a verified national checklist.',
    }),
    row({
      id: 'caf-desk',
      scope: 'caf_claim',
      baseline: 'Named access-site desk',
      issuer: 'Department of Health',
      sourceUrl: CANCER_ASSISTANCE_FUND.accessSiteLocatorUrl,
      documentRef: 'No current desk roster retrieved',
      section: 'Current confirmation is with DOH or the hospital, not the 2025 list',
      checkedOn: NOT_READ,
      effectiveDate: 'Current desk not read.',
      disposition: 'unresolved',
      currentGuidance: 'Ask DOH or the hospital which desk currently receives Cancer Assistance Fund requests.',
    }),
    row({
      id: 'caf-covered-uses',
      scope: 'caf_claim',
      baseline: CANCER_ASSISTANCE_FUND.coveredUses.join('; '),
      issuer: 'Department of Health',
      sourceUrl: CANCER_ASSISTANCE_FUND.statutoryBasisUrl,
      documentRef: 'No current covered-use issuance retrieved',
      section: 'Covered diagnostics, treatment, and supportive medicines were not matched to a current issuance',
      checkedOn: NOT_READ,
      effectiveDate: 'Current covered uses not read.',
      disposition: 'unresolved',
      currentGuidance: 'Ask the access-site desk which services the fund currently covers.',
    }),
    ...sites,
  ];
}

function scholarshipIssuer(programId: string, sourceUrl: string, officeName: string): string {
  if (sourceUrl.includes('unifast.gov.ph')) return 'Commission on Higher Education, UniFAST';
  if (programId === 'paranaque-tulong-dunong-district-referral') return 'Parañaque 1st Congressional District Office';
  return officeName;
}

function scholarshipRows(): ClaimLedgerRow[] {
  return lguScholarshipPrograms.flatMap((program) => {
    const status = scholarshipListingStatus(program.id);
    const primary = row({
      id: `scholarship:${program.id}`,
      scope: 'scholarship',
      baseline: SCHOLARSHIP_BASELINES[program.id] ?? program.id,
      issuer: scholarshipIssuer(program.id, program.sourceUrl, program.officeName),
      sourceUrl: program.sourceUrl,
      documentRef: program.name,
      section: program.applicationPeriod ?? 'No application cycle is stored on the primary source.',
      checkedOn: NOT_READ,
      effectiveDate: status === 'historical_report' ? 'Past report or payout. Not an open call.' : 'Unconfirmed current call.',
      disposition: status === 'historical_report' ? 'historical' : 'unresolved',
      currentGuidance: program.id === 'paranaque-tulong-dunong-district-referral'
        ? 'The linked page is UniFAST national guidance, not the local grant.'
        : status === 'category_terms'
          ? 'Category terms only. A listing status is not a verification that the call is open.'
          : status === 'historical_report'
            ? 'The linked page is a past report or payout, not the current checklist.'
            : 'Ask the office. No confirmed current amount or deadline was read from this URL in this pass.',
    });
    const supplements = (program.additionalSources ?? []).map((source, index) => row({
      id: `scholarship:${program.id}:source:${index + 1}`,
      scope: 'scholarship',
      baseline: source.title,
      issuer: scholarshipIssuer(program.id, source.url, program.officeName),
      sourceUrl: source.url,
      documentRef: source.title,
      section: source.title,
      checkedOn: NOT_READ,
      effectiveDate: 'Supplemental source. Not substituted for the primary URL.',
      disposition: 'unresolved',
      currentGuidance: 'This document is separate from the primary listing URL. Ask the office whether it still applies.',
    }));
    return [primary, ...supplements];
  });
}

export function buildPhase1bClaimLedger(): ClaimLedgerRow[] {
  return [
    ...caseRateRows(),
    ...zRows(),
    ...programRows(),
    ...cafRows(),
    ...scholarshipRows(),
  ];
}
