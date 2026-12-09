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
const BENEFITS_URL = 'https://www.philhealth.gov.ph/benefits/';
const CASE_RATE_CIRCULAR = 'https://www.philhealth.gov.ph/circulars/2024/PC2024-0037.pdf';

function row(partial: ClaimLedgerRow): ClaimLedgerRow {
  return partial;
}

function caseRateRows(): ClaimLedgerRow[] {
  return PHILHEALTH_CASE_RATES.map((rate) => {
    if (rate.id === 'hemodialysis_session') {
      return row({
        id: rate.id,
        scope: 'philhealth_case_rate',
        baseline: '₱6,350 per session, previously also stated as 156 sessions a year',
        issuer: 'Philippine Health Insurance Corporation',
        sourceUrl: BENEFITS_URL,
        documentRef: 'PhilHealth benefits table, Hemodialysis',
        section: 'Inpatient benefits, hemodialysis case rate and 90-day limit',
        checkedOn: CHECKED_ON,
        effectiveDate: 'Current table. Publication date of the controlling circular was not re-confirmed from an extractable file.',
        disposition: 'verified_correction',
        currentGuidance: 'Keep ₱6,350 per session. Do not state a 156-session year or ₱990,600 as a confirmed yearly cap. The same table describes a 90-day limit, with one session counted as one day.',
      });
    }
    if (rate.id === 'cesarean_section' || rate.id === 'normal_delivery') {
      return row({
        id: rate.id,
        scope: 'philhealth_case_rate',
        baseline: rate.id === 'cesarean_section' ? 'Generic CS-01 ₱30,000' : 'Generic NSD-01 ₱9,750',
        issuer: 'Philippine Health Insurance Corporation',
        sourceUrl: 'https://www.philhealth.gov.ph/circulars/2026/PC2026-0005.pdf',
        documentRef: 'PhilHealth Circular No. 2026-0005 and its Tamang Sagot',
        section: 'Hospital maternity procedure codes NSD01, 59513, 59514, and 59620',
        checkedOn: CHECKED_ON,
        effectiveDate: 'Immediately after publication. This audit did not confirm the newspaper publication date.',
        disposition: 'verified_correction',
        currentGuidance: 'Keep the generic figure as a planning benchmark only. Do not deduct it and do not replace every case with one hospital-code rate.',
      });
    }
    return row({
      id: rate.id,
      scope: 'philhealth_case_rate',
      baseline: `${rate.code} ₱${rate.rate.toLocaleString('en-PH')}`,
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: CASE_RATE_CIRCULAR,
      documentRef: 'PhilHealth Circular No. 2024-0037',
      section: 'Case-rate annex. The downloaded file had no extractable text.',
      checkedOn: CHECKED_ON,
      effectiveDate: 'Unconfirmed for this preset.',
      disposition: 'unresolved',
      currentGuidance: 'Planning benchmark only. It is not deducted until the hospital bill states the amount.',
    });
  });
}

function zRows(): ClaimLedgerRow[] {
  const revised = new Set(['kidney_transplant', 'cabg', 'tetralogy_of_fallot', 'ventricular_septal_defect']);
  return PHILHEALTH_Z_BENEFITS.map((benefit) => row({
    id: `z:${benefit.id}`,
    scope: 'philhealth_z',
    baseline: benefit.amountLabel,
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
      ? 'Date of effectivity: 15 days after publication. Publication date was not in the extracted pages.'
      : benefit.name,
    checkedOn: CHECKED_ON,
    effectiveDate: revised.has(benefit.id)
      ? '15 days after publication. Calendar date unconfirmed.'
      : 'Current public benefits table. Not a bill deduction.',
    disposition: revised.has(benefit.id) ? 'unresolved' : 'verified_unchanged',
    currentGuidance: 'Advisory package guidance only. It does not change the net bill.',
  }));
}

function programRows(): ClaimLedgerRow[] {
  return [
    row({
      id: 'maternity-hospital-codes',
      scope: 'philhealth_program',
      baseline: 'No code-specific hospital maternity guide',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: 'https://www.philhealth.gov.ph/circulars/2026/TS-PC2026-0005.pdf',
      documentRef: 'Tamang Sagot for Circular No. 2026-0005',
      section: `NSD01 ₱29,000, 59513 ₱58,000, 59514 ₱58,000, 59620 ₱62,000`,
      checkedOn: CHECKED_ON,
      effectiveDate: 'Immediately after publication of Circular 2026-0005. Publication date unconfirmed.',
      disposition: 'verified_correction',
      currentGuidance: HOSPITAL_MATERNITY_CODE_GUIDE.map((item) => `${item.code} ₱${item.rate.toLocaleString('en-PH')}`).join('; '),
    }),
    row({
      id: 'hemodialysis-year-limit',
      scope: 'philhealth_program',
      baseline: '156 sessions a year, up to ₱990,600',
      issuer: 'Philippine Health Insurance Corporation',
      sourceUrl: BENEFITS_URL,
      documentRef: 'PhilHealth benefits table, Hemodialysis',
      section: '90 days benefit limit. One session equals one day.',
      checkedOn: CHECKED_ON,
      effectiveDate: 'Current table. A 156-session year was not on this page, and Circular 2024-0023 had no extractable text.',
      disposition: 'unresolved',
      currentGuidance: 'Ask the dialysis unit which yearly limit applies. Do not show a 156-session year as confirmed.',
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
      ? 'Earlier audit described this name as present in the 2025 locator. This pass could not re-read that file.'
      : 'Earlier audit described this name as absent from the 2025 locator. This pass could not re-read that file.',
    checkedOn: CHECKED_ON,
    effectiveDate: 'Unconfirmed. The linked locator download was not a readable PDF.',
    disposition: 'unresolved',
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
      checkedOn: CHECKED_ON,
      effectiveDate: 'Unconfirmed',
      disposition: 'unresolved',
      currentGuidance: 'Ask the access-site desk which documents it requires. These names are not a verified national checklist.',
    }),
    ...sites,
  ];
}

function scholarshipRows(): ClaimLedgerRow[] {
  return lguScholarshipPrograms.map((program) => {
    const status = scholarshipListingStatus(program.id);
    const disposition: ClaimDisposition = status === 'category_terms'
      ? 'verified_unchanged'
      : status === 'historical_report'
        ? 'historical'
        : 'unresolved';
    return row({
      id: `scholarship:${program.id}`,
      scope: 'scholarship',
      baseline: program.grantAmountPerSemOrYear,
      issuer: program.jurisdiction === 'congressional_district' ? 'Congressional district office' : 'Local government office',
      sourceUrl: program.sourceUrl,
      documentRef: program.name,
      section: program.applicationPeriod ?? 'No application period is stored',
      checkedOn: CHECKED_ON,
      effectiveDate: status === 'historical_report' ? 'Past report or payout. Not an open call.' : 'Unconfirmed current call.',
      disposition,
      currentGuidance: status === 'category_terms'
        ? 'Category terms only. Not proof the call is open.'
        : status === 'historical_report'
          ? 'Past report or payout. Not an open call.'
          : 'Ask the office. No confirmed current amount or deadline is stated.',
    });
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
