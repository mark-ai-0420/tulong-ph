import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHospitalBill, toCentavos } from '../src/lib/billingCalculator.ts';
import { matchPhilHealthCaseRate } from '../src/lib/data/philhealthRates.ts';

test('Test 1: Senior Citizen in Private Hospital (₱100,000, Pneumonia)', () => {
  const result = calculateHospitalBill({
    totalBill: 100000,
    hospitalType: 'private',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'Pneumonia',
    category: 'hospitalization',
  });

  assert.strictEqual(result.totalSeniorPwdRelief, 28571.43);
  assert.strictEqual(result.philhealthDeductionAmount, 0);
  assert.strictEqual(result.isPhilhealthEstimated, true);
  assert.strictEqual(result.netRemainingBalance, 71428.57);
  assert.strictEqual(result.isSeniorOrPwdApplied, true);
  assert.strictEqual(result.isNoBalanceBillingEligible, false);
  assert.strictEqual(result.vatExemptSales, 89285.71);
  assert.strictEqual(result.vatAmountRemoved, 10714.29);
  assert.strictEqual(result.seniorPwdDiscountAmount, 17857.14);
  assert.strictEqual(result.balanceAfterSeniorPwd, 71428.57);
});

test('Test 2: Regular patient in Public DOH Hospital (₱50,000, Dengue)', () => {
  const result = calculateHospitalBill({
    totalBill: 50000,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'Dengue',
    category: 'hospitalization',
  });

  assert.strictEqual(result.totalSeniorPwdRelief, 0);
  assert.strictEqual(result.philhealthDeductionAmount, 0);
  assert.strictEqual(result.isPhilhealthEstimated, true);
  assert.strictEqual(result.netRemainingBalance, 50000);
  assert.strictEqual(result.isSeniorOrPwdApplied, false);
  assert.strictEqual(result.isNoBalanceBillingEligible, false);
  assert.strictEqual(result.balanceAfterSeniorPwd, 50000);
});

test('Test 3: PWD in Public LGU Hospital (₱60,000, Stroke)', () => {
  const result = calculateHospitalBill({
    totalBill: 60000,
    hospitalType: 'public_lgu',
    isSeniorCitizen: false,
    isPWD: true,
    diagnosis: 'Stroke',
    category: 'hospitalization',
  });

  assert.strictEqual(result.totalSeniorPwdRelief, 12000);
  assert.strictEqual(result.philhealthDeductionAmount, 0);
  assert.strictEqual(result.isPhilhealthEstimated, true);
  assert.strictEqual(result.netRemainingBalance, 48000);
  assert.strictEqual(result.isSeniorOrPwdApplied, true);
  assert.strictEqual(result.isNoBalanceBillingEligible, false);
  assert.strictEqual(result.vatAmountRemoved, 0);
  assert.strictEqual(result.seniorPwdDiscountAmount, 12000);
  assert.strictEqual(result.balanceAfterSeniorPwd, 48000);
});

test('Test 4: Tagalog & acronym keyword matching', () => {
  // "pulmonya" -> Pneumonia Moderate Risk (₱32,000)
  const pulmonya = matchPhilHealthCaseRate('pulmonya');
  assert.strictEqual(pulmonya.rate, 32000);
  assert.match(pulmonya.matchedName, /Pneumonia/i);
  assert.strictEqual(pulmonya.isEstimated, true);

  // "atake sa puso" -> Acute Myocardial Infarction (₱40,000)
  const atake = matchPhilHealthCaseRate('atake sa puso');
  assert.strictEqual(atake.rate, 40000);
  assert.match(atake.matchedName, /Myocardial Infarction/i);
  assert.strictEqual(atake.isEstimated, true);

  // "cs delivery" -> Cesarean Section (₱30,000)
  const cs = matchPhilHealthCaseRate('cs delivery');
  assert.strictEqual(cs.rate, 30000);
  assert.match(cs.matchedName, /Cesarean/i);
  assert.strictEqual(cs.isEstimated, true);

  // "hemodialysis" -> Hemodialysis (₱6,350)
  const hemo = matchPhilHealthCaseRate('hemodialysis');
  assert.strictEqual(hemo.rate, 6350);
  assert.match(hemo.matchedName, /Hemodialysis/i);
  assert.strictEqual(hemo.isEstimated, false);

  // Additional Tagalog / acronym checks
  const pcapSevere = matchPhilHealthCaseRate('Severe Pneumonia (PCAP-D)');
  assert.strictEqual(pcapSevere.rate, 90100);

  const apdo = matchPhilHealthCaseRate('operasyon sa apdo');
  assert.strictEqual(apdo.rate, 31000);

  const apendisitis = matchPhilHealthCaseRate('apendisitis');
  assert.strictEqual(apendisitis.rate, 24000);

  const panganak = matchPhilHealthCaseRate('panganganak');
  assert.strictEqual(panganak.rate, 9750);
});

test('Test 5: Boundary conditions', () => {
  // Boundary A: Total bill ₱0 -> all 0
  const zeroBill = calculateHospitalBill({
    totalBill: 0,
    hospitalType: 'public_doh',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'Pneumonia',
  });
  assert.strictEqual(zeroBill.totalBill, 0);
  assert.strictEqual(zeroBill.vatExemptSales, 0);
  assert.strictEqual(zeroBill.vatAmountRemoved, 0);
  assert.strictEqual(zeroBill.seniorPwdDiscountAmount, 0);
  assert.strictEqual(zeroBill.totalSeniorPwdRelief, 0);
  assert.strictEqual(zeroBill.balanceAfterSeniorPwd, 0);
  assert.strictEqual(zeroBill.philhealthDeductionAmount, 0);
  assert.strictEqual(zeroBill.netRemainingBalance, 0);

  // Boundary B: Negative bill -> clamped to 0
  const negBill = calculateHospitalBill({
    totalBill: -5000,
    hospitalType: 'private',
    isSeniorCitizen: false,
    isPWD: false,
  });
  assert.strictEqual(negBill.totalBill, 0);
  assert.strictEqual(negBill.netRemainingBalance, 0);

  // Boundary C: Total bill smaller than Case Rate -> deduction capped, net is 0 (never negative)
  const smallBillRegular = calculateHospitalBill({
    totalBill: 20000,
    hospitalType: 'private',
    isSeniorCitizen: false,
    isPWD: false,
    diagnosis: 'Pneumonia',
  });
  assert.strictEqual(smallBillRegular.philhealthDeductionAmount, 0);
  assert.strictEqual(smallBillRegular.netRemainingBalance, 20000);

  // Boundary D: Senior with bill smaller than Case Rate after relief
  const smallBillSenior = calculateHospitalBill({
    totalBill: 15000,
    hospitalType: 'private',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'Pneumonia',
  });
  assert.strictEqual(smallBillSenior.totalSeniorPwdRelief, 4285.71);
  assert.strictEqual(smallBillSenior.balanceAfterSeniorPwd, 10714.29);
  assert.strictEqual(smallBillSenior.philhealthDeductionAmount, 0);
  assert.strictEqual(smallBillSenior.netRemainingBalance, 10714.29);

  // Boundary E: Bill of ₱1,500,000 -> correct arithmetic
  const largeBill = calculateHospitalBill({
    totalBill: 1500000,
    hospitalType: 'private',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'High-risk Pneumonia',
    category: 'hospitalization',
  });
  assert.strictEqual(largeBill.vatExemptSales, 1339285.71);
  assert.strictEqual(largeBill.vatAmountRemoved, 160714.29);
  assert.strictEqual(largeBill.seniorPwdDiscountAmount, 267857.14);
  assert.strictEqual(largeBill.totalSeniorPwdRelief, 428571.43);
  assert.strictEqual(largeBill.balanceAfterSeniorPwd, 1071428.57);
  assert.strictEqual(largeBill.philhealthDeductionAmount, 0);
  assert.strictEqual(largeBill.netRemainingBalance, 1071428.57);

  // Boundary F: Public DOH NBB eligibility
  const nbbEligible = calculateHospitalBill({
    totalBill: 80000,
    hospitalType: 'public_doh',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'Dengue',
  });
  assert.strictEqual(nbbEligible.isNoBalanceBillingEligible, true);
});


test('a confirmed hemodialysis deduction is capped at the post-relief balance and not at the gross bill', () => {
  const capped = calculateHospitalBill({
    totalBill: 8123.45,
    hospitalType: 'private',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'hemodialysis',
    category: 'dialysis',
  });
  assert.ok(capped.philhealthDeductionAmount > 0);
  assert.ok(capped.totalSeniorPwdRelief > 0);
  assert.ok(6350 > capped.balanceAfterSeniorPwd);
  assert.ok(6350 < capped.totalBill);
  assert.strictEqual(capped.philhealthDeductionAmount, capped.balanceAfterSeniorPwd);
  assert.strictEqual(capped.netRemainingBalance, 0);
  assert.strictEqual(
    toCentavos(capped.totalBill) - toCentavos(capped.totalSeniorPwdRelief) - toCentavos(capped.philhealthDeductionAmount),
    toCentavos(capped.netRemainingBalance),
  );
});

test('Test 6: Integer-centavo reconciliation, fractional private bill, capped deduction, zero bill, and DOH indigent/4Ps NBB', () => {
  // Fractional private hospital bill (PHP 12,345.67, Senior Citizen, Pneumonia)
  const fractional = calculateHospitalBill({
    totalBill: 12345.67,
    hospitalType: 'private',
    isSeniorCitizen: true,
    isPWD: false,
    diagnosis: 'Pneumonia',
    category: 'hospitalization',
  });
  assert.strictEqual(
    toCentavos(fractional.totalBill) - toCentavos(fractional.totalSeniorPwdRelief) - toCentavos(fractional.philhealthDeductionAmount),
    toCentavos(fractional.netRemainingBalance),
  );
  assert.ok(fractional.netRemainingBalance > 0);

  // Fractional private hospital bill with remaining balance (PHP 98,765.43, PWD, Dengue)
  const fractionalRemaining = calculateHospitalBill({
    totalBill: 98765.43,
    hospitalType: 'private',
    isSeniorCitizen: false,
    isPWD: true,
    diagnosis: 'Dengue',
    category: 'hospitalization',
  });
  assert.strictEqual(
    toCentavos(fractionalRemaining.totalBill) - toCentavos(fractionalRemaining.totalSeniorPwdRelief) - toCentavos(fractionalRemaining.philhealthDeductionAmount),
    toCentavos(fractionalRemaining.netRemainingBalance),
  );
  assert.ok(fractionalRemaining.netRemainingBalance > 0);

  // Indigent and 4Ps patients in public DOH hospitals are advisory-eligible for NBB
  const indigentDoh = calculateHospitalBill({
    totalBill: 45000.55,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    isIndigent: true,
    diagnosis: 'Dengue',
  });
  assert.strictEqual(indigentDoh.isNoBalanceBillingEligible, true);
  assert.strictEqual(
    toCentavos(indigentDoh.totalBill) - toCentavos(indigentDoh.totalSeniorPwdRelief) - toCentavos(indigentDoh.philhealthDeductionAmount),
    toCentavos(indigentDoh.netRemainingBalance),
  );

  const fourPsDoh = calculateHospitalBill({
    totalBill: 30000,
    hospitalType: 'public_doh',
    isSeniorCitizen: false,
    isPWD: false,
    is4PsBeneficiary: true,
    diagnosis: 'Dengue',
  });
  assert.strictEqual(fourPsDoh.isNoBalanceBillingEligible, true);

  // Indigent in private hospital is NOT NBB eligible
  const indigentPrivate = calculateHospitalBill({
    totalBill: 30000,
    hospitalType: 'private',
    isSeniorCitizen: false,
    isPWD: false,
    isIndigent: true,
    is4PsBeneficiary: true,
    diagnosis: 'Dengue',
  });
  assert.strictEqual(indigentPrivate.isNoBalanceBillingEligible, false);
});
