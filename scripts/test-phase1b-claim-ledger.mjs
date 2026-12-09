import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHospitalBill, dswdCrisisNarrative, ENTERED_PHILHEALTH_AMOUNT_LABEL, philhealthAmountLabel, savedPhilHealthNeedsBillCheck, withStaleAutomaticPhilHealth } from '../src/lib/billingCalculator.ts';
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
  assert.equal(ledger.filter((entry) => entry.scope === 'philhealth_z').length, 10);
  assert.equal(ledger.filter((entry) => entry.scope === 'caf_site').length, 36);
  const supplementalSources = lguScholarshipPrograms.reduce((count, program) => count + (program.additionalSources?.length ?? 0), 0);
  assert.equal(ledger.filter((entry) => entry.scope === 'scholarship').length, 19 + supplementalSources);

  for (const entry of ledger) {
    assert.ok(entry.sourceUrl.startsWith('https://'), entry.id);
    assert.ok(entry.documentRef.length > 0, entry.id);
    assert.ok(entry.checkedOn === '2026-12-09' || entry.checkedOn === 'not read', entry.id);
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
  assert.equal(bulletin.issuer.includes('District Office'), true);
  assert.equal(bulletin.issuer.includes('UniFAST'), false);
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
  const overview = buildPhase1bClaimLedger().find((entry) => entry.id === 'z:breast_cancer');
  assert.equal(overview.disposition, 'unresolved');
  assert.equal(overview.checkedOn, 'not read');
});

test('a typed amount keeps its label, and a stale automatic amount keeps its pesos', () => {
  assert.equal(philhealthAmountLabel({ isAutoCalculated: false, philhealthMatchedCondition: undefined, liveMatchedName: 'Hemodialysis (per session)' }), ENTERED_PHILHEALTH_AMOUNT_LABEL);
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
});
