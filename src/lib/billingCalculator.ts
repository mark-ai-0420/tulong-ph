import type { EmergencyCategory, HospitalType } from '../types/assistance';
import { matchPhilHealthCaseRate } from './data/philhealthRates.ts';

export interface CalculationInput {
  totalBill: number;
  hospitalType: HospitalType;
  isSeniorCitizen: boolean;
  isPWD: boolean;
  isIndigent?: boolean;
  is4PsBeneficiary?: boolean;
  patientAge?: number;
  diagnosis?: string;
  category?: EmergencyCategory;
}

export interface DetailedBillBreakdown {
  totalBill: number;
  isSeniorOrPwdApplied: boolean;
  vatExemptSales: number;
  vatAmountRemoved: number;
  seniorPwdDiscountAmount: number;
  totalSeniorPwdRelief: number;
  balanceAfterSeniorPwd: number;
  philhealthDeductionAmount: number;
  philhealthMatchedCondition?: string;
  isPhilhealthEstimated: boolean;
  netRemainingBalance: number;
  isNoBalanceBillingEligible: boolean;
}

export function toCentavos(amount: number): number {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100);
}

/**
 * Calculates hospital bill statutory deductions in the exact mandatory legal order:
 * 1. Senior Citizen / PWD 12% VAT exemption (private hospitals only, per RA 9994 / RA 10754)
 * 2. Senior Citizen / PWD 20% discount on VAT-exempt base
 * 3. PhilHealth All Case Rate (ACR) deduction capped at remaining balance
 * 4. Net remaining balance for Government Guarantee Letters (GL) / Charity Stacking
 * 5. Public DOH No Balance Billing (NBB) advisory eligibility check (subject to basic/ward accommodation)
 */
export function calculateHospitalBill(input: CalculationInput): DetailedBillBreakdown {
  const rawBill = Number(input.totalBill) || 0;
  const totalBillCents = Math.max(0, toCentavos(rawBill));
  const totalBill = totalBillCents / 100;

  const isSeniorOrPwdApplied = Boolean(
    input.isSeniorCitizen ||
      input.isPWD ||
      (typeof input.patientAge === 'number' && input.patientAge >= 60)
  );

  let vatExemptSalesCents = totalBillCents;
  let vatAmountRemovedCents = 0;
  let seniorPwdDiscountCents = 0;
  let totalSeniorPwdReliefCents = 0;

  if (totalBillCents > 0 && isSeniorOrPwdApplied) {
    if (input.hospitalType === 'private') {
      // In private hospitals, standard bills are 12% VAT inclusive.
      // Under RA 9994 & RA 10754:
      // 1. Strip the 12% VAT to get VAT-exempt sales base
      vatExemptSalesCents = Math.round(totalBillCents / 1.12);
      vatAmountRemovedCents = totalBillCents - vatExemptSalesCents;

      // 2. Compute 20% discount on the VAT-exempt sales base
      seniorPwdDiscountCents = Math.round(vatExemptSalesCents * 0.2);

      // 3. Total relief is the sum of VAT eliminated + 20% discount
      totalSeniorPwdReliefCents = vatAmountRemovedCents + seniorPwdDiscountCents;
    } else {
      // In public (DOH and LGU) hospitals, government services are non-VATable.
      // Full 20% discount applies directly to the hospital bill.
      vatExemptSalesCents = totalBillCents;
      vatAmountRemovedCents = 0;
      seniorPwdDiscountCents = Math.round(totalBillCents * 0.2);
      totalSeniorPwdReliefCents = seniorPwdDiscountCents;
    }
  }

  // Balance after statutory Senior/PWD relief
  const balanceAfterSeniorPwdCents = Math.max(0, totalBillCents - totalSeniorPwdReliefCents);

  // PhilHealth Case Rate matching. An estimated match keeps its benchmark for display
  // but is not applied: an unverified preset must not become a bill deduction.
  const match = matchPhilHealthCaseRate(input.diagnosis, input.category, totalBill);
  const deductibleRate = match.isEstimated ? 0 : match.rate;
  const rawPhilHealthRateCents = Math.max(0, toCentavos(deductibleRate));

  // PhilHealth deduction is capped at the balance remaining after Senior/PWD relief
  const philhealthDeductionCents = Math.min(rawPhilHealthRateCents, balanceAfterSeniorPwdCents);

  // Net remaining balance (subject to Guarantee Letter / Malasakit Center / PCSO / DSWD)
  const netRemainingBalanceCents = Math.max(0, balanceAfterSeniorPwdCents - philhealthDeductionCents);

  // Under Universal Health Care Act & PhilHealth Circular 2017-0017:
  // Indigents, 4Ps, Seniors, PWDs, and Sponsored members admitted to basic/ward accommodation
  // in DOH-retained hospitals are advisory-eligible for No Balance Billing (NBB).
  const isNoBalanceBillingEligible =
    input.hospitalType === 'public_doh' &&
    (isSeniorOrPwdApplied || Boolean(input.isIndigent) || Boolean(input.is4PsBeneficiary));

  return {
    totalBill,
    isSeniorOrPwdApplied,
    vatExemptSales: vatExemptSalesCents / 100,
    vatAmountRemoved: vatAmountRemovedCents / 100,
    seniorPwdDiscountAmount: seniorPwdDiscountCents / 100,
    totalSeniorPwdRelief: totalSeniorPwdReliefCents / 100,
    balanceAfterSeniorPwd: balanceAfterSeniorPwdCents / 100,
    philhealthDeductionAmount: philhealthDeductionCents / 100,
    philhealthMatchedCondition: match.matchedName,
    isPhilhealthEstimated: match.isEstimated,
    netRemainingBalance: netRemainingBalanceCents / 100,
    isNoBalanceBillingEligible,
  };
}

export const computeStatutoryDeductions = calculateHospitalBill;

export const PHILHEALTH_BILL_CHECK_NOTE =
  'This saved PhilHealth amount was not confirmed against a current case rate. Check it on the hospital bill.';

export function savedPhilHealthNeedsBillCheck(input: {
  philhealthDeduction: number;
  isAutoCalculated?: boolean;
  philhealthDeductionUnconfirmed?: boolean;
}): boolean {
  if (!(input.philhealthDeduction > 0)) return false;
  if (input.philhealthDeductionUnconfirmed === false) return false;
  if (input.philhealthDeductionUnconfirmed === true) return true;
  return input.isAutoCalculated === true;
}

export function philhealthBillCheckSuffix(input: {
  philhealthDeduction: number;
  isAutoCalculated?: boolean;
  philhealthDeductionUnconfirmed?: boolean;
}): string {
  return savedPhilHealthNeedsBillCheck(input) ? ` ${PHILHEALTH_BILL_CHECK_NOTE}` : '';
}

export const ENTERED_PHILHEALTH_AMOUNT_LABEL = 'Entered amount';

export function philhealthAmountLabel(input: {
  isAutoCalculated?: boolean;
  philhealthMatchedCondition?: string;
  liveMatchedName?: string;
}): string {
  if (input.isAutoCalculated !== true) return ENTERED_PHILHEALTH_AMOUNT_LABEL;
  return input.philhealthMatchedCondition || input.liveMatchedName || '';
}

export function amountThenBillCheck(amountLabel: string, note: string): string {
  return note ? `${amountLabel}. ${note}` : `${amountLabel}.`;
}

export function withStaleAutomaticPhilHealth<T extends {
  isAutoCalculated?: boolean;
  philhealthDeduction: number;
  philhealthDeductionUnconfirmed?: boolean;
}>(medicalCase: T): T {
  if (medicalCase.isAutoCalculated && medicalCase.philhealthDeduction > 0) {
    return { ...medicalCase, philhealthDeductionUnconfirmed: true };
  }
  return medicalCase;
}

export function dswdCrisisNarrative(input: {
  diagnosis?: string;
  hospitalName?: string;
  totalHospitalBill: number;
  netRemainingBalance: number;
}): string {
  const diagnosis = input.diagnosis || 'N/A';
  const hospital = input.hospitalName || 'N/A';
  return `Ang benepisyaryo ay kasalukuyang nakikipaglaban sa karamdamang ${diagnosis} sa ${hospital}. Sa kasalukuyan, may kabuuang bayarin na PHP ${input.totalHospitalBill.toLocaleString()} kung saan may natitirang balanse na PHP ${input.netRemainingBalance.toLocaleString()} matapos ibawas ang PhilHealth/Senior discounts. Humihiling ng agarang tulong pinansyal / Guarantee Letter sa DSWD AICS para sa gamot, operasyon, o laboratoryo.`;
}
