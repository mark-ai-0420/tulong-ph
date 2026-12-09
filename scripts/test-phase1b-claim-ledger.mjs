import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHospitalBill } from '../src/lib/billingCalculator.ts';
import { DOH_CAF_ACCESS_SITES } from '../src/lib/data/cancerAssistanceFund.ts';
import { lguScholarshipPrograms } from '../src/lib/data/lguScholarships.ts';
import {
  HOSPITAL_MATERNITY_CODE_GUIDE,
  PHILHEALTH_CASE_RATES,
  PHILHEALTH_Z_BENEFITS,
  matchPhilHealthCaseRate,
} from '../src/lib/data/philhealthRates.ts';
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
  assert.equal(ledger.filter((entry) => entry.scope === 'scholarship').length, 19);

  for (const entry of ledger) {
    assert.ok(entry.sourceUrl.startsWith('https://'), entry.id);
    assert.ok(entry.documentRef.length > 0, entry.id);
    assert.ok(entry.checkedOn === '2026-12-09', entry.id);
    assert.ok(entry.effectiveDate.length > 0, entry.id);
    assert.ok(['verified_unchanged', 'verified_correction', 'historical', 'unresolved'].includes(entry.disposition), entry.id);
    assert.equal(entry.currentGuidance.includes('₱150,000'), false, entry.id);
    assert.equal(entry.currentGuidance.includes('156 sessions'), false, entry.id);
  }

  const cesarean = ledger.find((entry) => entry.id === 'cesarean_section');
  assert.equal(cesarean.disposition, 'verified_correction');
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
  assert.equal(session.note.includes('156'), false);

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
});
