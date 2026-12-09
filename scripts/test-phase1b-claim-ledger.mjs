import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { renderToStaticMarkup } from 'react-dom/server';
import { amountThenBillCheck, calculateHospitalBill, dswdCrisisNarrative, ENTERED_PHILHEALTH_AMOUNT_LABEL, PHILHEALTH_BILL_CHECK_NOTE, philhealthAmountLabel, philhealthBillCheckSuffix, savedPhilHealthNeedsBillCheck, withStaleAutomaticPhilHealth } from '../src/lib/billingCalculator.ts';
import { generateChecklistCoverSheetPdf, generateDSWDIntakePdf, generateMalasakitFormPdf } from '../src/lib/pdfGenerator.ts';
import { DOH_CAF_ACCESS_SITES } from '../src/lib/data/cancerAssistanceFund.ts';
import { getLGUScholarshipDetails, lguScholarshipPrograms } from '../src/lib/data/lguScholarships.ts';
import {
  HOSPITAL_MATERNITY_CODE_GUIDE,
  PHILHEALTH_CASE_RATES,
  PHILHEALTH_Z_BENEFITS,
  dialysisSessionKind,
  matchPhilHealthCaseRate,
} from '../src/lib/data/philhealthRates.ts';
import { treatmentCategoryForCase, withoutMisappliedHemodialysisYear, createDefaultTreatmentTracker } from '../src/lib/treatmentTracker.ts';
import { buildPhase1bClaimLedger } from '../src/lib/data/phase1bClaimLedger.ts';

test('Phase 1B ledger covers every in-scope row and refuses a confirmed unsupported amount', () => {
  const ledger = buildPhase1bClaimLedger();
  const ids = ledger.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(PHILHEALTH_CASE_RATES.length, 38);
  assert.equal(PHILHEALTH_Z_BENEFITS.length, 10);
  assert.equal(DOH_CAF_ACCESS_SITES.length, 36);
  assert.equal(lguScholarshipPrograms.length, 19);
  assert.equal(ledger.filter((entry) => entry.scope === 'philhealth_case_rate').length, 38);
  assert.equal(ledger.filter((entry) => entry.scope === 'philhealth_z').length, 14);
  assert.equal(ledger.filter((entry) => entry.scope === 'caf_site').length, 36);
  const supplementalSources = lguScholarshipPrograms.reduce((count, program) => count + (program.additionalSources?.length ?? 0), 0);
  assert.equal(ledger.filter((entry) => entry.scope === 'scholarship').length, 19 + supplementalSources);

  for (const entry of ledger) {
    assert.ok(entry.sourceUrl.startsWith('https://'), entry.id);
    assert.ok(entry.documentRef.length > 0, entry.id);
    assert.ok(entry.checkedOn === '2026-12-09' || entry.checkedOn === 'not read' || entry.checkedOn === 'unreadable', entry.id);
    assert.ok(entry.effectiveDate.length > 0, entry.id);
    assert.ok(['verified_unchanged', 'verified_correction', 'historical', 'unresolved'].includes(entry.disposition), entry.id);
    assert.equal(entry.currentGuidance.includes('₱150,000'), false, entry.id);
    assert.equal(entry.currentGuidance.includes('90-day'), false, entry.id);
  }

  const cesarean = ledger.find((entry) => entry.id === 'cesarean_section');
  assert.equal(cesarean.disposition, 'verified_correction');
  assert.equal(cesarean.sourceUrl, 'https://www.philhealth.gov.ph/circulars/2026/TS-PC-2026-0005-English.pdf');
  assert.match(cesarean.effectiveDate, /April 30, 2026/);
  const kidney = ledger.find((entry) => entry.id === 'z:kidney_transplant');
  assert.match(kidney.effectiveDate, /December 6, 2026/);
  const isabela = ledger.find((entry) => entry.id === 'scholarship:isabela-bro-ed');
  assert.match(isabela.baseline, /PHP 3,000/);
  const cebu = ledger.find((entry) => entry.id === 'scholarship:cebu-cp-gifts');
  assert.match(cebu.baseline, /PHP 10,000/);
  assert.match(cebu.baseline, /5,900/);
  const paranaque = ledger.find((entry) => entry.id === 'scholarship:paranaque-tulong-dunong-district-referral');
  assert.match(paranaque.currentGuidance, /not the local grant/);
  assert.equal(HOSPITAL_MATERNITY_CODE_GUIDE.map((item) => `${item.code}:${item.rate}`).join(','), 'NSD01:29000,59513:58000,59514:58000,59620:62000');
  const isabelaListing = lguScholarshipPrograms.find((program) => program.id === 'isabela-bro-ed');
  const cebuListing = lguScholarshipPrograms.find((program) => program.id === 'cebu-cp-gifts');
  const paranaqueListing = lguScholarshipPrograms.find((program) => program.id === 'paranaque-tulong-dunong-district-referral');
  assert.equal(isabelaListing.grantAmountPerSemOrYear.includes('3,000'), false);
  assert.equal(cebuListing.grantAmountPerSemOrYear.includes('10,000'), false);
  assert.equal(paranaqueListing.grantAmountPerSemOrYear.includes('7,500'), false);
  const ceiling = ledger.find((entry) => entry.id === 'caf-ceiling');
  assert.equal(ceiling.disposition, 'unresolved');
  const omitted = ledger.filter((entry) => entry.id === 'caf:omph' || entry.id === 'caf:dopmp');
  assert.deepEqual(omitted.map((entry) => entry.disposition), ['unresolved', 'unresolved']);
});

test('generic maternity presets stay benchmarks and do not become one blanket hospital rate', () => {
  const cesarean = matchPhilHealthCaseRate('cesarean section');
  const vaginal = matchPhilHealthCaseRate('normal spontaneous delivery');
  assert.equal(cesarean.isEstimated, true);
  assert.equal(cesarean.rate, 30000);
  assert.equal(vaginal.isEstimated, true);
  assert.equal(vaginal.rate, 9750);
  assert.equal(HOSPITAL_MATERNITY_CODE_GUIDE.some((item) => item.rate === 58000), true);
  assert.equal(HOSPITAL_MATERNITY_CODE_GUIDE.some((item) => item.rate === 62000), true);
  assert.notEqual(cesarean.rate, 58000);

  const bill = calculateHospitalBill({
    totalBill: 100000,
    hospitalType: 'private',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'cesarean section',
  });
  assert.equal(bill.philhealthDeductionAmount, 0);
  assert.equal(bill.netRemainingBalance, 100000);
});

test('a confirmed hemodialysis session still deducts, and an unverified yearly cap does not', () => {
  const session = matchPhilHealthCaseRate('hemodialysis', 'dialysis');
  assert.equal(session.rate, 6350);
  assert.equal(session.isEstimated, false);
  assert.match(session.note, /156/);

  const bill = calculateHospitalBill({
    totalBill: 20000,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'hemodialysis',
    category: 'dialysis',
  });
  assert.equal(bill.philhealthDeductionAmount, 6350);
  assert.equal(bill.netRemainingBalance, 13650);

  const capped = calculateHospitalBill({
    totalBill: 4000,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'hemodialysis',
  });
  assert.equal(capped.philhealthDeductionAmount, 4000);
  assert.equal(capped.netRemainingBalance, 0);

  const ambiguous = matchPhilHealthCaseRate('dialysis', 'dialysis');
  const apd = matchPhilHealthCaseRate('APD', 'dialysis');
  assert.equal(ambiguous.isEstimated, true);
  assert.equal(apd.isEstimated, true);
  const ambiguousBill = calculateHospitalBill({
    totalBill: 20000,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'dialysis',
    category: 'dialysis',
  });
  assert.equal(ambiguousBill.philhealthDeductionAmount, 0);

  const preferred = calculateHospitalBill({
    totalBill: 20000,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'chronic kidney disease, hemodialysis session',
    category: 'dialysis',
  });
  assert.equal(preferred.philhealthDeductionAmount, 6350);
  assert.equal(dialysisSessionKind('chronic kidney disease, hemodialysis session'), 'hemodialysis');
  assert.equal(treatmentCategoryForCase({ category: 'dialysis', diagnosis: 'awaiting hemodialysis' }), undefined);
  assert.equal(treatmentCategoryForCase({ category: 'dialysis', diagnosis: 'hemodialysis was not performed' }), undefined);

  for (const text of ['kidney dialysis', 'salang sa dialysis', 'hemoglobin', 'not hemodialysis', 'hemodialysis and APD', 'hemodialysis was not performed', 'awaiting hemodialysis']) {
    const match = matchPhilHealthCaseRate(text, 'dialysis');
    assert.equal(match.isEstimated, true, text);
    assert.notEqual(dialysisSessionKind(text), 'hemodialysis', text);
    const deducted = calculateHospitalBill({
      totalBill: 20000,
      hospitalType: 'public_doh',
      isSeniorCitizen: false,
      isPWD: false,
      diagnosis: text,
      category: 'dialysis',
    });
    assert.equal(deducted.philhealthDeductionAmount, 0, text);
  }
});

test('saved bill provenance does not follow a later diagnosis, and a chemotherapy quota of 156 stays', () => {
  const legacy = { philhealthDeduction: 90100, isAutoCalculated: true, diagnosis: 'hemodialysis', category: 'dialysis' };
  assert.equal(savedPhilHealthNeedsBillCheck(legacy), true);
  const confirmed = { philhealthDeduction: 6350, isAutoCalculated: true, philhealthDeductionUnconfirmed: false, diagnosis: 'pneumonia' };
  assert.equal(savedPhilHealthNeedsBillCheck(confirmed), false);
  const manual = { philhealthDeduction: 25000, isAutoCalculated: false, philhealthMatchedCondition: undefined };
  assert.equal(savedPhilHealthNeedsBillCheck(manual), false);

  const chemo = withoutMisappliedHemodialysisYear({
    ...createDefaultTreatmentTracker('chemotherapy', 2026),
    annualQuota: 156,
    sessionsCompleted: 3,
    glValidUntil: '2026-09-01',
    entries: [{ id: 'c1', date: '2026-02-01', facility: 'City Hospital', notes: '' }],
  });
  assert.equal(chemo.annualQuota, 156);
  assert.equal(chemo.sessionsCompleted, 3);
  assert.equal(chemo.entries.length, 1);
  assert.equal(treatmentCategoryForCase({ category: 'dialysis', diagnosis: 'dialysis' }), undefined);
  assert.equal(treatmentCategoryForCase({ category: 'dialysis', diagnosis: 'hemodialysis session' }), 'hemodialysis');
});

test('Bulacan checklist and Parañaque district text stay dated in rendered locales', () => {
  const bulacan = lguScholarshipPrograms.find((program) => program.id === 'bulacan-tulong-pang-edukasyon');
  for (const language of ['en', 'taglish', 'cebuano', 'ilocano']) {
    const details = getLGUScholarshipDetails(bulacan, language);
    assert.match(details.documents, /2025/);
    assert.doesNotMatch(details.documents, /Ihanda ang request letter|Iandam ang request letter|Isagana ti request letter/);
  }
  const ledger = buildPhase1bClaimLedger();
  const paranaque = ledger.find((entry) => entry.id === 'scholarship:paranaque-tulong-dunong-district-referral');
  const paranaqueProgram = lguScholarshipPrograms.find((program) => program.id === 'paranaque-tulong-dunong-district-referral');
  const paranaqueDetails = getLGUScholarshipDetails(paranaqueProgram, 'en');
  assert.equal(paranaque.sourceUrl, paranaqueProgram.sourceUrl);
  assert.equal(paranaque.section.includes(paranaque.sourceUrl), false);
  assert.equal(paranaque.issuer.includes('UniFAST'), true);
  assert.match(paranaqueDetails.grant, /district office/);
  assert.equal(paranaqueDetails.grant.includes('PHP 7,500'), false);
  const bulletin = ledger.find((entry) => entry.sourceUrl.includes('August-12-18-Issue.pdf'));
  assert.equal(bulletin.issuer.includes('City Government of Parañaque'), true);
  assert.equal(bulletin.issuer.includes('District Office'), false);
  assert.equal(bulletin.issuer.includes('UniFAST'), false);
  assert.notEqual(bulletin.baseline, bulletin.documentRef);
  assert.notEqual(bulletin.section, bulletin.documentRef);
  const bulacanRow = ledger.find((entry) => entry.id === 'scholarship:bulacan-tulong-pang-edukasyon');
  assert.equal(bulacanRow.sourceUrl.includes('1900-bulakenyo'), true);
  assert.equal(bulacanRow.documentRef.includes('Citizen Charter'), false);
  assert.equal(bulacanRow.section.includes(bulacanRow.sourceUrl), false);
  const charter = ledger.find((entry) => entry.sourceUrl.includes('CitizensCharterHandbook2025'));
  assert.equal(charter.documentRef.includes('2025'), true);
  assert.notEqual(charter.sourceUrl, bulacanRow.sourceUrl);
  const procedure = buildPhase1bClaimLedger().find((entry) => entry.id === 'appendectomy');
  assert.equal(procedure.sourceUrl.includes('AnnexA'), false);
  assert.equal(procedure.checkedOn, 'not read');
  assert.match(procedure.section, /no extractable case-rate text/);
  assert.match(procedure.documentRef, /Annex B/);
  const peritoneal = buildPhase1bClaimLedger().find((entry) => entry.id === 'peritoneal_dialysis');
  assert.match(peritoneal.documentRef, /2024-0036/);
  assert.equal(peritoneal.documentRef.includes('2024-0037'), false);
  assert.equal(peritoneal.checkedOn, 'not read');
  const failedCircular = buildPhase1bClaimLedger().find((entry) => entry.id === 'case-rate-circular-2024-0037');
  assert.equal(failedCircular.checkedOn, 'unreadable');
  const overview = buildPhase1bClaimLedger().find((entry) => entry.id === 'z:breast_cancer');
  assert.equal(overview.disposition, 'unresolved');
  assert.equal(overview.checkedOn, 'not read');
  const kidneyAnnex = buildPhase1bClaimLedger().find((entry) => entry.id === 'z:kidney_transplant:annex');
  assert.equal(kidneyAnnex.disposition, 'unresolved');
  assert.equal(kidneyAnnex.checkedOn, 'not read');
  assert.equal(kidneyAnnex.currentGuidance.includes('865,000'), false);
  const pia = buildPhase1bClaimLedger().find((entry) => entry.sourceUrl.includes('pia.gov.ph'));
  assert.equal(pia.issuer, 'Philippine Information Agency');
  for (const program of lguScholarshipPrograms) {
    const primary = buildPhase1bClaimLedger().find((entry) => entry.id === `scholarship:${program.id}`);
    assert.notEqual(primary.documentRef, program.name);
    assert.equal(primary.section.includes(program.applicationPeriod ?? '___'), false);
    assert.equal(primary.disposition, 'unresolved');
    assert.equal(primary.checkedOn, 'not read');
  }
});

test('a typed amount keeps its label, and a stale automatic amount keeps its pesos', () => {
  assert.equal(philhealthAmountLabel({ isAutoCalculated: false, philhealthMatchedCondition: undefined, liveMatchedName: 'Hemodialysis (per session)' }), ENTERED_PHILHEALTH_AMOUNT_LABEL);
  assert.equal(philhealthAmountLabel({ liveMatchedName: 'Hemodialysis (per session)' }), ENTERED_PHILHEALTH_AMOUNT_LABEL);
  const stale = withStaleAutomaticPhilHealth({
    philhealthDeduction: 6350,
    isAutoCalculated: true,
    philhealthDeductionUnconfirmed: false,
    diagnosis: 'APD',
  });
  assert.equal(stale.philhealthDeduction, 6350);
  assert.equal(stale.diagnosis, 'APD');
  assert.equal(savedPhilHealthNeedsBillCheck(stale), true);
  const narrative = dswdCrisisNarrative({ diagnosis: 'pneumonia', hospitalName: 'City Hospital', totalHospitalBill: 100000, netRemainingBalance: 90100 });
  assert.equal(narrative.includes('check the hospital bill'), false);
  assert.match(narrative, /90100|90,100/);
  const typed = { philhealthDeduction: 6350, isAutoCalculated: true, philhealthDeductionUnconfirmed: false };
  const afterDiagnosis = withStaleAutomaticPhilHealth({ ...typed, diagnosis: 'APD' });
  const afterHospitalType = withStaleAutomaticPhilHealth({ ...typed, hospitalType: 'private' });
  const afterBill = withStaleAutomaticPhilHealth({ ...typed, totalHospitalBill: 1000, philhealthDeduction: 6350 });
  assert.equal(afterDiagnosis.philhealthDeduction, 6350);
  assert.equal(savedPhilHealthNeedsBillCheck(afterDiagnosis), true);
  assert.equal(savedPhilHealthNeedsBillCheck(afterHospitalType), true);
  assert.equal(afterBill.philhealthDeduction, 6350);
  assert.equal(amountThenBillCheck('1,000', PHILHEALTH_BILL_CHECK_NOTE).endsWith('.'), true);
  assert.equal(amountThenBillCheck('1,000', PHILHEALTH_BILL_CHECK_NOTE).includes('..'), false);
  assert.equal(amountThenBillCheck('1,000', '').endsWith('.'), true);
});

const require = createRequire(import.meta.url);
const ts = require('typescript');

function loadTsx(source, modules) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const module = { exports: {} };
  runInNewContext(compiled, {
    module,
    exports: module.exports,
    require: (id) => {
      if (!Object.hasOwn(modules, id)) throw new Error(`Unexpected import: ${id}`);
      return modules[id];
    },
    React: require('react'),
  }, { filename: 'phase1b-consumer.tsx' });
  return module.exports;
}

test('bill-check caveat reaches the letter, Senate balance, and printed packet', async () => {
  const unconfirmed = {
    category: 'hospitalization',
    diagnosis: 'pneumonia ' + 'complication '.repeat(40),
    hospitalName: 'City Hospital',
    hospitalType: 'public_doh',
    hospitalCity: 'Manila',
    hasMalasakitCenter: true,
    attendingPhysician: 'Dr. Santos',
    totalHospitalBill: 100000,
    philhealthDeduction: 6350,
    seniorPwdDiscount: 0,
    netRemainingBalance: 90100,
    neededAssistanceType: 'guarantee_letter',
    isAutoCalculated: true,
    philhealthDeductionUnconfirmed: true,
  };
  const patient = {
    firstName: 'Ana', middleName: '', lastName: 'Reyes', dateOfBirth: '1980-01-01', gender: 'female',
    civilStatus: 'married', contactNumber: '', email: '',
    address: { street: '', barangay: '', cityMunicipality: 'Manila', province: 'Metro Manila', region: 'NCR' },
    isSeniorCitizen: false, isPWD: false, is4PsBeneficiary: false, isOFWOrDependent: false,
    socioeconomicClass: 'indigent', monthlyHouseholdIncome: 0,
  };
  const representative = {
    isPatientHimself: false, fullName: 'Mila Reyes', relationshipToPatient: 'Mother', contactNumber: '', email: '',
    validIdType: 'National ID', validIdNumber: '',
  };
  const letterSource = await readFile(new URL('../src/components/LGUAndCongressionalAssistant.tsx', import.meta.url), 'utf8');
  const { buildLguRequestLetter } = loadTsx(letterSource, {
    react: require('react'),
    'react/jsx-runtime': require('react/jsx-runtime'),
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/lib/i18n': { supportedLanguages: [] },
    '@/lib/glTracking': await import('../src/lib/glTracking.ts'),
    '@/lib/billingCalculator': { philhealthBillCheckSuffix },
    '@/components/triage/GLCooldownTrackerCard': { GLCooldownTrackerCard: () => null },
  });
  const letter = buildLguRequestLetter({
    patient, representative, medicalCase: unconfirmed, applications: [], authority: 'mayor',
    recipientDetails: 'Manila', letterLanguage: 'en', date: new Date('2026-12-09T00:00:00Z'),
  });
  assert.match(letter, /₱90,100\. This saved PhilHealth amount/);

  const i18n = await import('../src/lib/i18n.ts');
  const senateSource = await readFile(new URL('../src/components/SenateAssistant.tsx', import.meta.url), 'utf8');
  const { SenateAssistant } = loadTsx(senateSource, {
    react: require('react'),
    'react/jsx-runtime': require('react/jsx-runtime'),
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/types/assistance': {},
    '@/lib/billingCalculator': { philhealthBillCheckSuffix },
    '@/lib/i18n': i18n,
  });
  const React = require('react');
  const senateMarkup = renderToStaticMarkup(React.createElement(SenateAssistant, {
    patient, representative, medicalCase: unconfirmed, applications: [],
    onSaveApplications: () => {}, language: 'en',
  }));
  assert.match(senateMarkup, /Check it on the hospital bill/);
  assert.match(senateMarkup, /90,100/);

  const glSource = await readFile(new URL('../src/components/triage/GLCooldownTrackerCard.tsx', import.meta.url), 'utf8');
  const { GLCooldownTrackerCard } = loadTsx(glSource, {
    react: require('react'),
    'react/jsx-runtime': require('react/jsx-runtime'),
    'lucide-react': new Proxy({}, { get: () => () => null }),
    '@/lib/billingCalculator': { PHILHEALTH_BILL_CHECK_NOTE, savedPhilHealthNeedsBillCheck },
    '@/types/assistance': {},
    '@/lib/glTracking': await import('../src/lib/glTracking.ts'),
  });
  const glMarkup = renderToStaticMarkup(React.createElement(GLCooldownTrackerCard, {
    medicalCase: unconfirmed, applications: [], onSaveApplications: () => {}, language: 'en',
  }));
  assert.match(glMarkup, /Net Initial Hospital Bill/);
  assert.match(glMarkup, /Check it on the hospital bill/);
  assert.match(glMarkup, /Current Net Deficit/);

  for (const generate of [generateDSWDIntakePdf, generateChecklistCoverSheetPdf, generateMalasakitFormPdf]) {
    const pdf = await generate(patient, representative, unconfirmed, []);
    const content = pdf.internal.pages.slice(1).flat().join(' ');
    assert.match(content, /Check it on the hospital bill/);
    assert.equal(content.includes('see attached Medical Abstract / SOA) check the hospital bill'), false);
  }
});
