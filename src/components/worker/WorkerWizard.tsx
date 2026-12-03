'use client';

import { ArrowLeft, ArrowRight, BriefcaseBusiness } from 'lucide-react';
import { civicCard, civicPrimary, civicSecondary } from '@/components/shared/civicStyles';

import { useEffect, useRef, useState } from 'react';
import { WorkerWizardSteps, type LocatedWorkerProfile } from './WorkerWizardSteps';
import { WizardStepper } from '@/components/shared/WizardStepper';
import type { WorkerWorksheetSelection } from '@/lib/pdfGenerator';
import type { Language } from '@/lib/i18n';
import type { WorkerProfileInput } from '@/types/worker';
import { createDefaultOFWCaseRecord, type OFWCaseRecord } from '@/lib/ofwTracker';
import { loadOFWCaseTracker, saveOFWCaseTracker, type WorkerWorksheetFields } from '@/lib/storage';
import { loadRouteStep, saveRouteStep, type PillarWizardStep } from '@/lib/routeMemory';

const button = civicSecondary;
const estimateSalaryCredit = (value: number) => value > 0 ? Math.min(20_000, Math.max(5_000, Math.round(value / 500) * 500)) : 0;
const manualOverrideStorageKeys = {
  averageSalaryCredit: 'tulongph_worker_average_salary_credit_manual',
  highestSixSalaryCredit: 'tulongph_worker_highest_six_salary_credit_manual',
  pagibigTAV: 'tulongph_worker_pagibig_tav_manual',
} as const;
type ManualOverrideKey = keyof typeof manualOverrideStorageKeys;

function getManualOverride(key: ManualOverrideKey, inferred: boolean) {
  if (typeof window === 'undefined') return inferred;
  try {
    const saved = window.sessionStorage.getItem(manualOverrideStorageKeys[key]);
    return saved === null ? inferred : saved === 'true';
  } catch {
    return inferred;
  }
}

function saveManualOverride(key: ManualOverrideKey, manual: boolean) {
  try {
    if (manual) window.sessionStorage.setItem(manualOverrideStorageKeys[key], 'true');
    else window.sessionStorage.removeItem(manualOverrideStorageKeys[key]);
  } catch {}
}

function clearManualOverrides() {
  (Object.keys(manualOverrideStorageKeys) as ManualOverrideKey[]).forEach(key => saveManualOverride(key, false));
}
const sectorLabels: Record<WorkerProfileInput['sector'], Record<Language, string>> = {
  private: {
    taglish: 'Pribadong empleyado / SSS',
    cebuano: 'Pribadong empleyado / SSS',
    hil: 'Pribado nga empleyado / SSS',
    war: 'Empleyado ha pribado nga kompanya / SSS',
    ilocano: 'Pribado a empleyado / SSS',
    en: 'Private employee / SSS',
  },
  government: {
    taglish: 'Kawani ng gobyerno / GSIS',
    cebuano: 'Empleyado sa gobyerno / GSIS',
    hil: 'Empleyado sang gobyerno / GSIS',
    war: 'Empleyado han gobyerno / GSIS',
    ilocano: 'Empleado ti gobyerno / GSIS',
    en: 'Government employee / GSIS',
  },
  self_employed: {
    taglish: 'Sariling hanapbuhay / freelancer / impormal na trabaho',
    cebuano: 'Nagtrabaho sa kaugalingon / freelancer / impormal nga trabaho',
    hil: 'Nagatrabaho para sa kaugalingon / freelancer / impormal nga trabaho',
    war: 'May kalugaringon nga panginabuhi / freelancer / impormal nga trabaho',
    ilocano: 'Bukod a nagtatrabaho / freelancer / di pormal a trabaho',
    en: 'Self-employed / freelancer / informal worker',
  },
  ofw: {
    taglish: 'OFW / nagbalik na manggagawa',
    cebuano: 'OFW / mibalik nga mamumuo',
    hil: 'OFW / nagbalik nga mamumugon',
    war: 'OFW / inuli nga trabahador',
    ilocano: 'OFW / nagsubli a mangmangged',
    en: 'Overseas Filipino Worker (OFW) / returning worker',
  },
  displaced: {
    taglish: 'Natanggal o nawalan ng trabaho',
    cebuano: 'Nawad-an o natangtang sa trabaho',
    hil: 'Natanggal ukon nadulaan sang trabaho',
    war: 'Natanggal o nawad-an hin trabaho',
    ilocano: 'Nawanan iti trabaho wenno natanggal',
    en: 'Displaced worker',
  },
};

type PensionFormulaUsed = 'formula1' | 'formula2' | 'guaranteed_min' | 'lump_sum' | 'gsis_bmp';

const pensionExplanationText: Record<Language, Record<PensionFormulaUsed, string>> = {
  taglish: {
    formula1: 'Tinatantiya ng SSS ang buwanang pensiyon gamit ang PHP 300 + 20% ng AMSC + 2% ng AMSC sa bawat credit year lampas sa 10 taon. Ihinahambing ito sa ibang formula at minimum; ang pinakamataas ang ginagamit.',
    formula2: 'Kinukuha ng SSS ang 40% ng average monthly salary credit (AMSC) para sa formula na ito. Inihahambing ito sa Formula 1 at minimum; ang pinakamataas ang ginagamit.',
    guaranteed_min: 'Ito ang minimum na buwanang pensiyon para sa inilagay na record. Ginagamit ito kapag hindi mas mataas ang ibang SSS formula; ahensiya ang magkukumpirma ng hulog at eligibility.',
    lump_sum: 'One-time na tantiya ang ipinapakita dahil sa inilagay na hulog o disability schedule, hindi buwanang pensiyon. SSS ang nagkukumpirma ng aktuwal na halaga batay sa claim at records.',
    gsis_bmp: 'Tinatantiya ng GSIS ang RAMC bilang AMC + PHP 700. Formula nito ang 37.5% ng RAMC hanggang 15 taon, dagdag na 2.5 percentage points bawat susunod na taon, at hanggang 90% ng AMC. GSIS ang nagkukumpirma ng minimum at eligibility.',
  },
  cebuano: {
    formula1: 'Gibanabana sa SSS ang binulang pensyon gamit ang PHP 300 + 20% sa AMSC + 2% sa AMSC sa matag credit year nga molapas sa 10 ka tuig. Itandi kini sa ubang pormula ug minimum; pilion ang pinakataas.',
    formula2: 'Kuhaon sa SSS ang 40% sa average monthly salary credit (AMSC) niini nga pormula. Itandi kini sa Formula 1 ug minimum; pilion ang pinakataas.',
    guaranteed_min: 'Mao kini ang minimum nga binulang pensyon para sa imong rekord. Gamita kini kon mas ubos ang resulta sa ubang pormula sa SSS. Kumpirmahon sa ahensya ang mga hulog ug kwalipikasyon.',
    lump_sum: 'Usa ka higayon nga banabana ang kantidad tungod sa imong mga hulog o iskedyul sa kapansanan, imbis nga binulang pensyon. Kumpirmahon sa SSS ang aktuwal nga kantidad base sa claim ug mga rekord.',
    gsis_bmp: 'Gibanabana sa GSIS ang RAMC isip AMC + PHP 700. Ang pormula niini kay 37.5% sa RAMC hangtod sa 15 ka tuig, dugang 2.5 percentage points sa matag sunod nga tuig, ug kutob sa 90% sa AMC. Kumpirmahon sa GSIS ang minimum ug kwalipikasyon.',
  },
  hil: {
    formula1: 'Ginabanabana sang SSS ang bulanon nga pensyon gamit ang PHP 300 + 20% sang AMSC + 2% sang AMSC sa kada tuig nga nakredit pagkatapos sang 10 ka tuig. Ginapaanggid ini sa iban nga pormula kag sa minimum. Ang pinakamataas nga kantidad ang gamiton.',
    formula2: 'Sa sini nga pormula, ginakuha sang SSS ang 40% sang average monthly salary credit (AMSC). Ginapaanggid ini sa Pormula 1 kag sa minimum. Ang pinakamataas nga kantidad ang gamiton.',
    guaranteed_min: 'Amo ini ang minimum nga bulanon nga pensyon suno sa rekord nga ginsulod. Ginagamit ini kon mas manubo ang resulta sang iban nga pormula sang SSS. Ang ahensya ang makumpirma sang mga hulog kag kwalipikasyon.',
    lump_sum: 'Isa lang ka bayad ang ginabanabana suno sa ginsulod nga mga hulog ukon sa iskedyul para sa kapansanan. Ang SSS ang makumpirma sang aktuwal nga kantidad suno sa claim kag mga rekord.',
    gsis_bmp: 'Ginabanabana sang GSIS ang RAMC bilang AMC + PHP 700. Ang pormula amo ang 37.5% sang RAMC tubtob 15 ka tuig, dugang nga 2.5 puntos sa porsiyento sa kada masunod nga tuig, tubtob sa 90% sang AMC. Ang GSIS ang makumpirma sang minimum kag kwalipikasyon.',
  },
  war: {
    formula1: 'Ginbabanabana han SSS an binulan nga pensyon gamit an PHP 300 + 20% han AMSC + 2% han AMSC ha kada tuig nga gin-ihap lapos han 10 ka tuig. Ginkukumpara ini ha iba nga pormula ngan ha pinakagutiay nga kantidad. An pinakahitaas an gagamiton.',
    formula2: 'Ginagamit hini nga pormula han SSS an 40% han kasagaran nga binulan nga kredito han sweldo (AMSC). Ginkukumpara ini ha Pormula 1 ngan ha pinakagutiay nga kantidad. An pinakahitaas an gagamiton.',
    guaranteed_min: 'Ini an pinakagutiay nga binulan nga pensyon sumala han imo ginbutang nga rekord. Ginagamit ini kon mas hamubo an resulta han iba nga pormula han SSS. An ahensya an magkukompirma han mga kontribusyon ngan kwalipikasyon.',
    lump_sum: 'Usa la nga bayad an ginbabanabana sumala han imo kontribusyon o talaan para ha disabilidad. An SSS an magkukompirma han tinuod nga kantidad tikang ha imo pag-angkon ngan mga rekord.',
    gsis_bmp: 'Ginbabanabana han GSIS an RAMC sugad nga AMC + PHP 700. An pormula amo an 37.5% han RAMC tubtob 15 ka tuig, dugang nga 2.5 puntos ha porsiyento ha kada masunod nga tuig, tubtob la ha 90% han AMC. An GSIS an magkukompirma han pinakagutiay nga kantidad ngan kwalipikasyon.',
  },
  ilocano: {
    formula1: 'Pagarupen ti SSS ti bulan a pension babaen iti PHP 300 + 20% ti AMSC + 2% ti AMSC iti tunggal credit year a nasurok iti 10 a tawen. Ikompara daytoy kadagiti sabali a pormula ken minimum; ti kangatuan ti usaren.',
    formula2: 'Kalkularen ti SSS ti 40% ti average monthly salary credit (AMSC) iti daytoy a pormula. Ikompara daytoy iti Formula 1 ken minimum; ti kangatuan ti pilienna.',
    guaranteed_min: 'Daytoy ti minimum a bulan a pension para iti rekordmo. Usaren no saan a nangatngato dagiti sabali a pormula ti SSS; ti ahensia ti mangpasingked kadagiti kontribusion ken eligibility.',
    lump_sum: 'Maysa a bayad laeng ti pagarupen gapu kadagiti kontribusion wenno disability schedule, imbes a bulan a pension. SSS ti mangpasingked iti pudno a pateg a naibatay iti claim ken rekord.',
    gsis_bmp: 'Pagarupen ti GSIS ti RAMC a kas AMC + PHP 700. Ti pormulana ket 37.5% ti RAMC agingga iti 15 a tawen, nayon a 2.5 percentage points iti tunggal sumaruno a tawen, ken agingga iti 90% ti AMC. GSIS ti mangpasingked iti minimum ken eligibility.',
  },
  en: {
    formula1: 'SSS estimates the monthly pension as PHP 300 + 20% of AMSC + 2% of AMSC for each credited year above 10 years. It compares this with the other formula and minimum, then uses the highest amount.',
    formula2: 'This SSS formula uses 40% of the average monthly salary credit (AMSC). SSS compares it with Formula 1 and the minimum, then uses the highest amount.',
    guaranteed_min: 'This is the minimum monthly pension for the entered record. It applies when the other SSS formulas are lower; the agency confirms contributions and eligibility.',
    lump_sum: 'The entered contribution or disability schedule produces a one-time estimate instead of a monthly pension. SSS confirms the actual amount from the claim and agency records.',
    gsis_bmp: 'GSIS estimates RAMC as AMC + PHP 700. The formula uses 37.5% of RAMC through 15 years, adds 2.5 percentage points for each later year, and caps the BMP at 90% of AMC. GSIS confirms the minimum and eligibility.',
  },
};

function localizedPensionExplanation(formulaUsed: PensionFormulaUsed, language: Language) {
  return pensionExplanationText[language][formulaUsed];
}

export function WorkerWizard({
  profile,
  onChange,
  onOpenPrintWorksheet,
  worksheet,
  onWorksheetChange,
  hydrated = true,
  stepOverride,
  onClearBridgeOverride,
  writesBlocked = false,
  language = 'taglish',
}: {
  language?: Language;
  profile: LocatedWorkerProfile;
  onChange: (p: LocatedWorkerProfile) => void;
  onOpenPrintWorksheet?: (selection?: WorkerWorksheetSelection) => void;
  worksheet: WorkerWorksheetFields;
  onWorksheetChange: (fields: WorkerWorksheetFields) => void;
  hydrated?: boolean;
  stepOverride?: PillarWizardStep;
  onClearBridgeOverride?: () => void;
  writesBlocked?: boolean;
}) {
  const local = (taglish: string, en: string, cebuano: string, hil: string, war: string, ilocano: string) =>
    ({ taglish, en, cebuano, hil, war, ilocano })[language];
  const ageLabel = local('Edad', 'Age', 'Edad', 'Edad', 'Edad', 'Tawen');
  const ageHint = local(
    'Kailangan ng ahensiya ang assessment para sa age limit ng ilang trabaho.',
    'Agency assessment is required for age limits that apply to some occupations.',
    'Kinahanglan susihon sa ahensya ang limitasyon sa edad para sa pipila ka trabaho.',
    'Kinahanglan usisaon sang ahensya ang limitasyon sa edad para sa pila ka trabaho.',
    'Kinahanglan susihon han ahensya an limitasyon han edad para ha pipira nga trabaho.',
    'Kasapulan ti panangamiris ti ahensia para iti limit ti edad kadagiti sumagmamano a trabaho.',
  );
  const backLabel = local('Bumalik', 'Back', 'Balik', 'Balik', 'Balik', 'Subli');
  const nextLabel = local('Susunod', 'Next', 'Sunod', 'Sunod', 'Sunod', 'Sumaruno');
  const pensionText = {
    title: local('Pensiyon at MP2 Savings', 'Pension and MP2 Savings', 'Pensyon ug Tinipig sa MP2', 'Pensyon kag Tinipon sa MP2', 'Pensyon ngan Tinipig ha MP2', 'Pension ken MP2 Savings'),
    choose: local('Piliin ang sitwasyon', 'Choose your situation', 'Pilia ang imong sitwasyon', 'Pilia ang imo sitwasyon', 'Pilia an imo kahimtang', 'Pilien ti kasasaad'),
    retirement: local('Pagreretiro', 'Retirement', 'Pagretiro', 'Pagretiro', 'Pagretiro', 'Panag-retire'),
    ptd: local('Permanenteng kabuuang kapansanan (PTD)', 'Permanent total disability (PTD)', 'Permanente nga kinatibuk-ang kapansanan (PTD)', 'Permanente nga bug-os nga kapansanan (PTD)', 'Permanente nga bug-os nga disabilidad (PTD)', 'Permanente a naan-anay a kapansanan (PTD)'),
    ppd: local('Permanenteng bahagyang kapansanan (PPD)', 'Permanent partial disability (PPD)', 'Permanente nga kapansanan sa usa ka bahin (PPD)', 'Permanente nga kapansanan sa isa ka bahin (PPD)', 'Permanente nga disabilidad ha usa nga bahin (PPD)', 'Permanente a paset a kapansanan (PPD)'),
    pensionType: local('Uri ng pensiyon o kapansanan', 'Pension or disability type', 'Matang sa pensyon o kapansanan', 'Klase sang pensyon ukon kapansanan', 'Klase han pensyon o disabilidad', 'Kita ti pension wenno kapansanan'),
    years: local('Taon ng hulog', 'Contribution years', 'Mga tuig sa paghulog', 'Mga tuig sang hulog', 'Mga tuig han paghulog', 'Tawen dagiti kontribusyon'),
    months: local('Dagdag na buwan', 'Additional months', 'Dugang nga mga bulan', 'Dugang nga bulan', 'Dugang nga mga bulan', 'Nayon a bulan'),
    amsc: local('Karaniwang buwanang salary credit ng SSS (AMSC, PHP)', 'SSS average monthly salary credit (AMSC, PHP)', 'Aberids nga binulang salary credit sa SSS (AMSC, PHP)', 'Aberids nga bulanon nga salary credit sang SSS (AMSC, PHP)', 'Kasagaran nga binulan nga kredito han sweldo ha SSS (AMSC, PHP)', 'Average a bulan a salary credit ti SSS (AMSC, PHP)'),
    amc: local('Karaniwang buwanang kompensasyon ng GSIS (AMC, PHP)', 'GSIS average monthly compensation (AMC, PHP)', 'Aberids nga binulang kompensasyon sa GSIS (AMC, PHP)', 'Aberids nga bulanon nga kompensasyon sang GSIS (AMC, PHP)', 'Kasagaran nga binulan nga kompensasyon ha GSIS (AMC, PHP)', 'Average a bulan a kompensasion ti GSIS (AMC, PHP)'),
    amcHint: local('Kinukuha ng GSIS ang RAMC mula sa AMC.', 'GSIS derives RAMC from AMC.', 'Kalkulahon sa GSIS ang RAMC gikan sa AMC.', 'Ginakuha sang GSIS ang RAMC halin sa AMC.', 'Ginkuha han GSIS an RAMC tikang ha AMC.', 'Kalkularem ti GSIS ti RAMC manipud iti AMC.'),
    amscHint: local('Hanggang PHP 20,000 ang regular SSS MSC para sa benepisyo.', 'Regular SSS benefit MSC is capped at PHP 20,000.', 'Kutob sa PHP 20,000 ang regular nga SSS MSC para sa benepisyo.', 'Tubtob PHP 20,000 ang regular nga SSS MSC para sa benepisyo.', 'Tubtob PHP 20,000 la an regular nga MSC para ha benepisyo han SSS.', 'Agingga iti PHP 20,000 ti regular a SSS MSC para kadagiti benepisio.'),
    duration: local('Ilang buwan ang nakasaad sa SSS listahan para sa kapansanan?', 'How many months does the SSS disability list show?', 'Pila ka bulan ang nakasulat sa listahan sa SSS para sa kapansanan?', 'Pila ka bulan ang nakasulat sa lista sang SSS para sa kapansanan?', 'Pira nga bulan an nakasurat ha talaan han SSS para ha disabilidad?', 'Mano a bulan ti naibaga iti listaan ti kapansanan ti SSS?'),
    mp2Title: local('Pag-IBIG MP2 savings', 'Pag-IBIG MP2 savings', 'Tinipig sa Pag-IBIG MP2', 'Tinipon sa Pag-IBIG MP2', 'Tinipig ha Pag-IBIG MP2', 'Pag-IBIG MP2 savings'),
    mode: local('Paraan ng hulog', 'Contribution method', 'Paagi sa paghulog', 'Paagi sang paghulog', 'Paagi han paghulog', 'Wagas ti panagbayad'),
    monthlyMode: local('Buwan-buwan', 'Monthly', 'Matag bulan', 'Kada bulan', 'Kada bulan', 'Tunggal bulan'),
    lumpMode: local('Isang bagsakan', 'One-time deposit', 'Usa ka deposito', 'Isa ka hulog', 'Usa la nga deposito', 'Maysa a deposito'),
    monthlyAmount: local('Buwanang hulog (PHP)', 'Monthly contribution (PHP)', 'Binulang hulog (PHP)', 'Bulanon nga hulog (PHP)', 'Hulog kada bulan (PHP)', 'Bulanan a kontribusyon (PHP)'),
    oneTimeAmount: local('Isang hulog (PHP)', 'One-time deposit (PHP)', 'Usa ka hulog (PHP)', 'Isa ka hulog (PHP)', 'Usa la nga deposito (PHP)', 'Maysa a deposito (PHP)'),
    rate: local('Tinatayang annual dividend rate (%)', 'Assumed annual dividend rate (%)', 'Gibanabanang tinuig nga porsiyento sa dibidendo (%)', 'Ginabanabana nga tuigan nga porsiyento sang dibidendo (%)', 'Ginbabanabana nga porsiyento han dibidendo kada tuig (%)', 'Naipagarup a tawen a dividend rate (%)'),
    payout: local('Paraan ng dividend', 'Dividend option', 'Paagi sa pagdawat sa dibidendo', 'Paagi sang pagbaton sang dibidendo', 'Kapilian ha pagkarawat han dibidendo', 'Pagpilian ti dividend'),
    compounded: local('Compounded sa account', 'Compounded', 'Idugang ang dibidendo sa tinipig', 'Idugang ang dibidendo sa tinipon', 'Idugang ha tinipig', 'I-compound iti account'),
    annual: local('Taunang payout', 'Annual payout', 'Dawata matag tuig', 'Batuna kada tuig', 'Bayad kada tuig', 'Tawen-tawen a payout'),
    hint: local('PHP 500 minimum sa hulog. Gamit ang rate na inilagay; hindi garantisado ang future dividend rate.', 'PHP 500 minimum contribution. Uses your entered rate; future dividend rates are not guaranteed.', 'PHP 500 ang kinagamyan nga hulog. Ang imong gisulod nga porsiyento ang gamiton. Walay garantiya sa umaabot nga porsiyento sa dibidendo.', 'PHP 500 ang pinakagamay nga hulog. Ang imo ginbutang nga porsiyento ang gamiton. Wala sing garantiya sa palaabuton nga porsiyento sang dibidendo.', 'PHP 500 an pinakagutiay nga hulog. Gagamiton an porsiyento nga imo iginbutang. Waray garantiya han masunod nga porsiyento han dibidendo.', 'PHP 500 ti minimum a kontribusyon. Usarenna ti rate nga inyunay; saan a garantisado dagiti masakbayan a dividend rate.'),
    mp2Method: local('Tantiya ito: ang buwanang hulog ay may average na 6.5 buwang kita bawat taon; taun-taon idinadagdag ang dividend sa compounded option.', 'Projection assumption: monthly deposits earn dividends for an average 6.5 months per year; compounded dividends are added once each year.', 'Banabana kini. Sa aberids, ang binulang hulog makadawat og dibidendo sa 6.5 ka bulan matag tuig. Kon idugang kini sa tinipig, isulod ang dibidendo kausa matag tuig.', 'Banabana ini. Sa aberids, ang bulanon nga hulog nagakitaan sang dibidendo sa 6.5 ka bulan kada tuig. Kon idugang ini sa tinipon, ginasulod ang dibidendo isa ka beses kada tuig.', 'Ha banabana, an binulan nga deposito nagkakaada dibidendo ha kasagaran nga 6.5 ka bulan kada tuig. An dibidendo nga diri ginkukuha igindudugang ha tinipig hin usa ka beses kada tuig.', 'Pagarup daytoy: dagiti bulanan a kontribusyon ket agpaay iti average a 6.5 a bulan a kita iti tunggal tawen; maitap iti tunggal tawen dagiti dividend iti compounded option.'),
    ptdHint: local('SSS ang nagtatakda ng porsiyento at bilang ng buwan batay sa bahagi ng katawan at medical record.', 'SSS sets the percentage and months using the affected body part and medical record.', 'Ang SSS ang magtakda sa porsiyento ug gidaghanon sa bulan sumala sa naapektuhang bahin sa lawas ug sa medikal nga rekord.', 'Ang SSS ang nagatakda sang porsiyento kag kadamuon sang bulan suno sa apektado nga bahin sang lawas kag sa medikal nga rekord.', 'An SSS an nagtatakda han porsiyento ngan kadamu han bulan sumala han apektado nga bahin han lawas ngan medikal nga rekord.', 'SSS ti mangikeddeng iti porsiento ken bilang dagiti bulan sigun iti paset ti bagi ken medical record.'),
    result: local('Pagtataya ng pensiyon at MP2', 'Pension and MP2 estimate', 'Banabana sa pensyon ug MP2', 'Banabana sang pensyon kag MP2', 'Banabana han pensyon ngan MP2', 'Pagarup ti pension ken MP2'),
    formulaComparison: local('Paghahambing ng SSS formulas', 'SSS formula comparison', 'Pagtandi sa mga pormula sa SSS', 'Pagpaanggid sang mga pormula sang SSS', 'Pagkumpara han mga pormula han SSS', 'Pagrikna dagiti pormula ti SSS'),
    formula1: local('Formula 1', 'Formula 1', 'Pormula 1', 'Pormula 1', 'Pormula 1', 'Pormula 1'),
    formula2: local('Formula 2', 'Formula 2', 'Pormula 2', 'Pormula 2', 'Pormula 2', 'Pormula 2'),
    minimum: local('Guaranteed minimum', 'Guaranteed minimum', 'Gigarantiya nga kinagamyan', 'Ginagarantiya nga pinakagamay', 'Garantisado nga pinakagutiay nga kantidad', 'Garantisado a minimum'),
    base: local('Batayang buwanang pensiyon', 'Base monthly pension', 'Batakang binulan nga pensyon', 'Basehan nga bulanon nga pensyon', 'Sukaranan nga binulan nga pensyon', 'Pangrugian a bulan a pension'),
    monthlyPension: local('Kabuuang buwanang pensiyon', 'Total monthly pension', 'Kinatibuk-ang binulan nga pensyon', 'Kabilugan nga bulanon nga pensyon', 'Kinatibuk-an nga binulan nga pensyon', 'Dagup a bulan a pension'),
    additional: local('Dagdag na benepisyo', 'Additional benefit', 'Dugang nga benepisyo', 'Dugang nga benepisyo', 'Dugang nga benepisyo', 'Nayon a benepisio'),
    supplemental: local('Supplemental disability allowance', 'Supplemental disability allowance', 'Dugang nga alawans para sa kapansanan', 'Dugang nga alawans para sa kapansanan', 'Dugang nga alawans para ha disabilidad', 'Nayon a allowance ti kapansanan'),
    thirteenth: local('13th month pension', '13th month pension', 'Ika-13 nga bulan nga pensyon', 'Ika-13 nga bulan nga pensyon', 'Ika-13 nga bulan nga pensyon', '13th month a pension'),
    lumpEstimate: local('Tinatayang one-time benefit', 'Estimated one-time benefit', 'Gibanabanang benepisyo nga usa ra ka bayad', 'Ginabanabana nga benepisyo nga isa lang ka bayad', 'Ginbabanabana nga benepisyo nga usa la ka beses', 'Naipagarup a maysa a bayad a benepisio'),
    gsisFiveYear: local('GSIS 5-taong lump sum (60 x BMP)', 'GSIS 5-year lump sum (60 x BMP)', 'Usa ka bayad para sa 5 ka tuig sa GSIS (60 x BMP)', 'Isa ka bayad para sa 5 ka tuig sang GSIS (60 x BMP)', 'Usa la nga bayad han GSIS para ha 5 ka tuig (60 x BMP)', 'GSIS 5 a tawen a lump sum (60 x BMP)'),
    gsisCash: local('GSIS cash payment (18 x BMP)', 'GSIS cash payment (18 x BMP)', 'Bayad nga kuwarta sa GSIS (18 x BMP)', 'Bayad nga kuwarta sang GSIS (18 x BMP)', 'Bayad nga kwarta han GSIS (18 x BMP)', 'Bayad a cash ti GSIS (18 x BMP)'),
    gsisFiveYearTiming: local('Magsisimula ang panghabambuhay na BMP pagkatapos ng limang taon.', 'Lifetime BMP begins after the five-year period.', 'Magsugod ang tibuok-kinabuhi nga BMP human sa lima ka tuig.', 'Masugod ang BMP nga para sa bug-os nga kabuhi pagkatapos sang lima ka tuig.', 'Magtitikang an BMP ha bug-os nga kinabuhi katapos han lima ka tuig.', 'Mangrugi ti BMP iti intero a biag kalpasan ti lima a tawen.'),
    gsisCashTiming: local('Magsisimula agad ang panghabambuhay na BMP pagkatapos magretiro.', 'Lifetime BMP begins immediately after retirement.', 'Magsugod dayon ang tibuok-kinabuhi nga BMP human sa pagretiro.', 'Masugod dayon ang BMP nga para sa bug-os nga kabuhi pagkatapos magretiro.', 'Magtitikang dayon an BMP ha bug-os nga kinabuhi katapos magretiro.', 'Mangrugi a dagus ti BMP iti intero a biag kalpasan ti panag-retire.'),
    gsisScopeNotice: local('Tantiya lamang ito para sa GSIS retirement. Magkakaiba ang tuntunin sa GSIS disability benefits.', 'This estimate covers GSIS retirement. GSIS disability benefits use separate rules.', 'Banabana lamang kini para sa pagretiro sa GSIS. Lahi ang mga lagda sa benepisyo sa kapansanan.', 'Banabana lang ini para sa pagretiro sa GSIS. Lain ang mga lagda para sa benepisyo sa kapansanan.', 'Para ha pagretiro ha GSIS ini nga banabana. Iba an mga surundon han GSIS para ha benepisyo ha disabilidad.', 'Pagarup laeng daytoy para iti panag-retire iti GSIS. Adda dagiti sabali a pagannurotan para kadagiti benepisio ti kapansanan iti GSIS.'),
    gsisIneligibleTitle: local('Hindi pa natutugunan ang minimum na GSIS retirement requirements', 'Minimum GSIS retirement requirements not met', 'Wala pa matuman ang minimum nga kinahanglanon sa pagretiro sa GSIS', 'Wala pa matuman ang minimum nga kinahanglanon sa pagretiro sa GSIS', 'Waray maabot an pinakagutiay nga kinahanglanon ha pagretiro ha GSIS', 'Saan pay a naabot dagiti kangrunaan a kasapulan ti panag-retire iti GSIS'),
    gsisIneligibleMessage: local('Kailangan ang hindi bababa sa 15 taon ng serbisyo at edad 60. Mga hinuha lamang para sa posibleng pagreretiro sa hinaharap ang mga halaga sa ibaba; hindi ito kasalukuyang benepisyo o aprubadong halaga.', 'GSIS retirement generally requires at least 15 years of service and age 60. The amounts below are hypothetical future projections, not current benefits or approved amounts.', 'Kinahanglan ang labing menos 15 ka tuig nga serbisyo ug edad 60. Mga banabana lamang alang sa posibleng pagretiro sa umaabot ang mga kantidad sa ubos; dili kini kasamtangang benepisyo o giaprobahang kantidad.', 'Kinahanglan ang indi magnubo sa 15 ka tuig nga serbisyo kag edad nga 60. Ang mga kantidad sa idalom mga banabana lang para sa posible nga pagretiro sa ulihi. Wala ini sing ginapakita nga benepisyo subong ukon naaprubahan nga kantidad.', 'Kasagaran kinahanglan hin diri maminos 15 ka tuig nga serbisyo ngan edad nga 60 para ha pagretiro ha GSIS. Banabana la para ha tiarabot an mga kantidad ha ubos. Diri ini mga benepisyo yana o aprubado nga kantidad.', 'Kasapulan ti saan a nababbaba ngem 15 a tawen a serbisyo ken edad 60. Dagiti pateg iti baba ket pagarup laeng para iti mabalin a panag-retire iti masakbayan; saan dagitoy a benepisio ita wenno naaprubaran a pateg.'),
    tableYear: local('Taon', 'Year', 'Tuig', 'Tuig', 'Tuig', 'Tawen'),
    starting: local('Simulang balanse', 'Starting balance', 'Sinugdanang balanse', 'Sugod nga balanse', 'Balanse ha pagtikang', 'Rugian a balanse'),
    contributions: local('Mga hulog', 'Contributions', 'Mga hulog', 'Mga hulog', 'Mga kontribusyon', 'Dagiti kontribusyon'),
    dividend: local('Dividend', 'Dividend', 'Dibidendo', 'Dibidendo', 'Dibidendo', 'Dividend'),
    ending: local('Balanse sa katapusan', 'Ending balance', 'Katapusang balanse', 'Balanse sa katapusan', 'Balanse ha kataposan', 'Pangserraan a balanse'),
    annualPayout: local('Taunang payout', 'Annual payout', 'Dawata matag tuig', 'Batuna kada tuig', 'Bayad kada tuig', 'Tawen-tawen a payout'),
    principal: local('Kabuuang principal', 'Total principal', 'Kinatibuk-ang kantidad sa mga hulog', 'Kabilugan nga kantidad sang mga hulog', 'Kinatibuk-an nga kantidad han mga hulog', 'Dagup a principal'),
    totalDividends: local('Kabuuang dividends', 'Total dividends', 'Kinatibuk-ang dibidendo', 'Kabilugan nga dibidendo', 'Kinatibuk-an nga dibidendo', 'Dagup a dividends'),
    maturity: local('Kabuuang halaga pagkalipas ng 5 taon', 'Total value after 5 years', 'Kinatibuk-ang kantidad human sa 5 ka tuig', 'Kabilugan nga kantidad pagkatapos sang 5 ka tuig', 'Kinatibuk-an katapos han 5 ka tuig', 'Dagup a pateg kalpasan ti 5 a tawen'),
    pensionNote: profile.sector === 'government'
      ? local('Tantiya ito ng GSIS BMP at dalawang pagpipilian sa bayad. Karaniwang kailangan ang 15 taon sa serbisyo at edad 60; ahensiya ang magkukumpirma ng AMC, RAMC at eligibility.', 'This estimates GSIS BMP and both payment options. Retirement generally requires 15 years of service and age 60; GSIS confirms AMC, RAMC and eligibility.', 'Banabana kini sa GSIS BMP ug duha ka paagi sa bayad. Kasagarang gikinahanglan ang 15 ka tuig sa serbisyo ug edad 60. Kumpirmahon sa ahensya ang AMC, RAMC ug kwalipikasyon.', 'Banabana ini sang GSIS BMP kag sang duha ka paagi sang pagbayad. Kinaandan nga kinahanglan ang 15 ka tuig nga serbisyo kag edad nga 60. Ang ahensya ang makumpirma sang AMC, RAMC kag kwalipikasyon.', 'Banabana ini han BMP han GSIS ngan han duha nga kapilian nga bayad. Kasagaran kinahanglan hin 15 ka tuig nga serbisyo ngan edad nga 60 para ha pagretiro. An GSIS an magkukompirma han AMC, RAMC ngan kwalipikasyon.', 'Pagarup daytoy ti GSIS BMP ken dua a pagpilian a panagbayad. Kadawyan a kasapulan ti 15 a tawen a serbisyo ken edad 60; GSIS ti mangpasingked iti AMC, RAMC ken eligibility.')
      : (profile.pensionType ?? 'retirement') === 'retirement' && profile.contributionMonths < 120
        ? local('Sa kulang sa 120 hulog, one-time benefit ang SSS batay sa hulog at interes. Approximation ito gamit ang kasalukuyang 15% rate; hindi kasama ang dating rate at interes.', 'Below 120 contributions, SSS pays a one-time benefit based on contributions plus interest. This approximation uses the current 15% rate and excludes historical rates and interest.', 'Kon kulang sa 120 ka hulog, usa ra ka bayad ang benepisyo sa SSS sumala sa mga hulog ug interes. Gigamit sa banabana ang kasamtangang 15%. Wala maapil ang karaang porsiyento ug interes.', 'Kon kulang sa 120 ka hulog, isa lang ka bayad ang benepisyo sang SSS suno sa mga hulog kag interes. Ginagamit sa banabana ang subong nga 15% nga porsiyento. Wala labot ang daan nga porsiyento kag interes.', 'Kon kulang hin 120 nga hulog, usa la nga bayad an iginhahatag han SSS sumala han mga hulog nga may dugang nga interes. Ginagamit hini nga banabana an yana nga 15%. Diri upod an daan nga mga porsiyento ngan an interes.', 'No mababa iti 120 a kontribusyon, maysa a bayad ti SSS a naibatay kadagiti kontribusyon ken interes. Pagarup daytoy a mangusar iti agdama a 15% rate ken saan a pakairamanan dagiti napalabas a rate ken interes.')
        : (profile.pensionType ?? 'retirement') === 'retirement'
          ? local('SSS pension formula ay pinipili sa pinakamataas sa tatlong formula. May dagdag na PHP 1,000 at 13th month para sa kwalipikadong pensioner; edad at records ay kinukumpirma ng SSS.', 'The SSS pension uses the highest of three formulas. Eligible pensioners receive an additional PHP 1,000 and 13th month; SSS confirms age and records.', 'Pilion sa SSS ang kinatas-ang kantidad sa tulo ka pormula. Ang kwalipikadong pensyonado makadawat og dugang PHP 1,000 ug pensyon sa ika-13 nga bulan. Kumpirmahon sa SSS ang edad ug mga rekord.', 'Ginapili sang SSS ang pinakamataas nga kantidad sa tatlo ka pormula. Ang kwalipikado nga pensyonado makabaton sang dugang nga PHP 1,000 kag pensyon sa ika-13 nga bulan. Ang SSS ang makumpirma sang edad kag mga rekord.', 'An pinakahitaas nga resulta han tulo nga pormula an ginagamit ha pensyon han SSS. An kwalipikado nga mga pensyonado nakakakarawat hin dugang nga PHP 1,000 ngan ika-13 nga bulan nga pensyon. An SSS an magkukompirma han edad ngan mga rekord.', 'Ti SSS pension ket pilienda ti kangatuan kadagiti tallo a pormula. Dagiti kwalipikado a pensioner ket umawat iti nayon a PHP 1,000 ken 13th month; SSS ti mangpasingked iti edad ken rekord.')
          : local('Sa SSS disability, kailangan ang medical assessment at contribution record. PTD ay karaniwang may buwanang pension sa 36 hulog pataas; SSS ang nagtatakda ng PPD schedule at duration.', 'SSS disability depends on medical assessment and contribution records. PTD generally needs 36 contributions for a monthly pension; SSS sets the PPD schedule and duration.', 'Kinahanglan ang medikal nga pagsusi ug rekord sa hulog para sa benepisyo sa kapansanan sa SSS. Sa PTD, kasagarang gikinahanglan ang 36 ka hulog o labaw pa para sa binulang pensyon. Ang SSS ang magtakda sa iskedyul ug gidugayon sa PPD.', 'Kinahanglan ang medikal nga pag-usisa kag rekord sang hulog para sa benepisyo sa kapansanan sang SSS. Sa PTD, kinaandan nga kinahanglan ang 36 ka hulog ukon sobra para sa bulanon nga pensyon. Ang SSS ang nagatakda sang iskedyul kag kalawigon sang PPD.', 'An benepisyo ha disabilidad han SSS nadepende ha medikal nga pagsusi ngan mga rekord han hulog. Kasagaran kinahanglan hin 36 nga hulog para ha binulan nga pensyon ha PTD. An SSS an nagtatakda han talaan ngan kadugayon han PPD.', 'Ti SSS disability ket naibatay iti panangamiris ti doktor ken rekord ti kontribusyon. Kadawyan a kasapulan ti 36 a kontribusyon para iti bulan a pension ti PTD; SSS ti mangikeddeng iti PPD schedule ken kaatiddog.'),
    calculationBasis: local('Teknikal na batayan (English)', 'Technical calculation basis', 'Teknikal nga basihan sa kuwenta', 'Teknikal nga basehan sang kuwenta', 'Basihan han pagkuwenta', 'Teknikal a pamuon (English)'),
    estimateOnly: local('Tantiya lamang. Iba-iba ang aktwal na SSS/GSIS record at deklaradong Pag-IBIG dividends. Kumpirmahin sa ahensiya bago magpasya.', 'Illustration only. Actual SSS/GSIS records and declared Pag-IBIG dividends vary. Confirm with the agency before deciding.', 'Banabana lamang kini. Lahi-lahi ang aktuwal nga rekord sa SSS/GSIS ug ang gipadayag nga dibidendo sa Pag-IBIG. Kumpirmaha sa ahensya sa dili pa magdesisyon.', 'Banabana lang ini. Nagalainlain ang aktuwal nga rekord sa SSS/GSIS kag ang ginpahayag nga dibidendo sang Pag-IBIG. Kumpirmaha sa ahensya antes magdesisyon.', 'Banabana la ini. Nagkakaiba an tinuod nga mga rekord ha SSS/GSIS ngan an mga dibidendo nga iginpapahibaro han Pag-IBIG. Kumpirmaha ha ahensya antes magdesisyon.', 'Pagarup laeng. Agduduma dagiti pudno a rekord ti SSS/GSIS ken dagiti naideklara a dividend ti Pag-IBIG. Pasingkedan iti ahensia sakbay ti pangngeddeng.'),
  };
  const [roadmapQuery, setRoadmapQuery] = useState('');
  const [roadmapAgency, setRoadmapAgency] = useState('all');
  const [rawStep, setStep] = useState<number>(stepOverride ?? 1);
  const step = stepOverride ?? rawStep;
  const restoredStepOnceRef = useRef(false);
  const [backward, setBackward] = useState(false);
  const [moving, setMoving] = useState(true);
  const [ofwCase, setOFWCase] = useState<OFWCaseRecord | null>(null);
  const [ofwCaseLoaded, setOFWCaseLoaded] = useState(false);
  const [ofwCaseLoadFailed, setOFWCaseLoadFailed] = useState(false);
  const [ofwCaseStorageError, setOFWCaseStorageError] = useState(false);
  const [averageSalaryCreditManual, setAverageSalaryCreditManual] = useState(() => getManualOverride('averageSalaryCredit', profile.averageMonthlySalaryCredit !== estimateSalaryCredit(profile.monthlySalary)));
  const [highestSixSalaryCreditManual, setHighestSixSalaryCreditManual] = useState(() => getManualOverride('highestSixSalaryCredit', profile.highestSixMonthlySalaryCredit !== estimateSalaryCredit(profile.monthlySalary)));
  const [pagibigTAVManual, setPagibigTAVManual] = useState(() => getManualOverride('pagibigTAV', profile.pagibigTAV !== profile.pagibigContributionMonths * 400));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, [step]);
  useEffect(() => {
    if (stepOverride !== undefined || !hydrated || restoredStepOnceRef.current) return;
    const savedStep = loadRouteStep('worker');
    if (savedStep === 1) {
      restoredStepOnceRef.current = true;
      return;
    }
    const timer = window.setTimeout(() => {
      restoredStepOnceRef.current = true;
      setStep(savedStep);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [hydrated, stepOverride]);
  useEffect(() => {
    const handleDataCleared = () => {
      clearManualOverrides();
      setAverageSalaryCreditManual(false);
      setHighestSixSalaryCreditManual(false);
      setPagibigTAVManual(false);
      setStep(1);
    };
    window.addEventListener('tulongph-data-cleared', handleDataCleared);
    return () => window.removeEventListener('tulongph-data-cleared', handleDataCleared);
  }, []);
  useEffect(() => {
    let active = true;
    void loadOFWCaseTracker().then(saved => {
      if (!active) return;
      setOFWCase(saved);
      setOFWCaseLoaded(true);
    }).catch(() => {
      if (!active) return;
      setOFWCaseLoadFailed(true);
      setOFWCaseLoaded(true);
      setOFWCaseStorageError(true);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!ofwCaseLoaded || ofwCaseLoadFailed || ofwCase || step !== 3 || profile.sector !== 'ofw') return;
    const timer = window.setTimeout(() => {
      const initial = createDefaultOFWCaseRecord();
      setOFWCase(initial);
      void saveOFWCaseTracker(initial).catch(() => setOFWCaseStorageError(true));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [ofwCase, ofwCaseLoadFailed, ofwCaseLoaded, profile.sector, step]);
  function update<K extends keyof WorkerProfileInput>(key: K, value: WorkerProfileInput[K]) {
    const next = { ...profile, [key]: value, ...(key === 'regionalDailyWage' ? { regionalDailyWageManual: true } : {}) };
    if (key === 'monthlySalary') {
      const credit = estimateSalaryCredit(Number(value));
      if (!averageSalaryCreditManual) next.averageMonthlySalaryCredit = credit;
      if (!highestSixSalaryCreditManual) next.highestSixMonthlySalaryCredit = credit;
    }
    if (key === 'averageMonthlySalaryCredit') {
      setAverageSalaryCreditManual(true);
      saveManualOverride('averageSalaryCredit', true);
    }
    if (key === 'highestSixMonthlySalaryCredit') {
      setHighestSixSalaryCreditManual(true);
      saveManualOverride('highestSixSalaryCredit', true);
    }
    if (key === 'pagibigContributionMonths' && !pagibigTAVManual) next.pagibigTAV = Number(value) * 400;
    if (key === 'pagibigTAV') {
      setPagibigTAVManual(true);
      saveManualOverride('pagibigTAV', true);
    }
    onChange(next);
  }
  function updateOFWCase(record: OFWCaseRecord) {
    setOFWCase(record);
    setOFWCaseStorageError(false);
    void saveOFWCaseTracker(record).catch(() => setOFWCaseStorageError(true));
  }
  function resetSalaryCredits() {
    const credit = estimateSalaryCredit(profile.monthlySalary);
    saveManualOverride('averageSalaryCredit', false);
    saveManualOverride('highestSixSalaryCredit', false);
    setAverageSalaryCreditManual(false);
    setHighestSixSalaryCreditManual(false);
    onChange({ ...profile, averageMonthlySalaryCredit: credit, highestSixMonthlySalaryCredit: credit });
  }
  function resetPagibigTAV() {
    saveManualOverride('pagibigTAV', false);
    setPagibigTAVManual(false);
    onChange({ ...profile, pagibigTAV: profile.pagibigContributionMonths * 400 });
  }
  function go(next: number) {
    if (next === step) return;
    restoredStepOnceRef.current = true;
    setMoving(true);
    setBackward(next < step);
    setStep(next);
    if (stepOverride !== undefined) onClearBridgeOverride?.();
    if (!writesBlocked) {
      const clamped: PillarWizardStep = next === 2 ? 2 : next === 3 ? 3 : 1;
      saveRouteStep('worker', clamped);
    }
  }
  const stepTitles = [
    local('Sektor at kontribusyon', 'Sector and contributions', 'Sektor ug mga hulog', 'Sektor kag mga hulog', 'Sektor ngan mga kontribusyon', 'Sektor ken dagiti kontribusion'),
    local('Pangangailangan ngayon', 'Current needs', 'Mga panginahanglan karon', 'Mga kinahanglanon subong', 'Mga kinahanglanon yana', 'Dagiti kasapulan ita'),
    local('Kompyutasyon at gabay', 'Calculation and guide', 'Kuwenta ug giya', 'Kuwenta kag giya', 'Kuwenta ngan giya', 'Kuwenta ken giya'),
  ];
  const stepDescriptions = [
    local('Anong sektor mo at ano ang nasa contribution records?', 'What is your sector and what is in your contribution records?', 'Unsa ang imong sektor ug unsay naa sa rekord sa imong hulog?', 'Ano ang imo sektor kag ano ang yara sa rekord sang imo mga hulog?', 'Ano an imo sektor ngan ano an aada ha rekord han imo mga hulog?', 'Ania ti sektormo ken ania ti adda iti rekord dagiti kontribusionmo?'),
    local('Anong tulong ang kailangan at anong records ang mayroon ka?', 'What support do you need and what records do you have?', 'Unsang tabang ang imong gikinahanglan ug unsang mga rekord ang naa nimo?', 'Ano nga bulig ang kinahanglan mo kag ano nga mga rekord ang yara sa imo?', 'Ano nga bulig an imo kinahanglan ngan ano nga mga rekord an aada ha imo?', 'Ania a tulong ti kasapulam ken ania dagiti rekord nga adda kenka?'),
    local('Suriin ang tantiya at ihanda ang records para sa claim.', 'Review the estimate and prepare your records for the claim.', 'Susiha ang banabana ug andama ang mga rekord para sa claim.', 'Usisaa ang banabana kag ihanda ang mga rekord para sa claim.', 'Kitaa an banabana ngan andama an imo mga rekord para ha pag-angkon.', 'Kitaen ti pagarup ken isagana dagiti rekord para iti claim.'),
  ];
  const stepHeader = <div className="space-y-4">
    <div>
      <h2 ref={heading} className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 focus:outline-none" tabIndex={-1}><BriefcaseBusiness aria-hidden="true" className="mr-2 inline h-5 w-5 text-blue-900" />{local('Hakbang', 'Step', 'Lakang', 'Tikang', 'Lakang', 'Addang')} <span className="tabular-nums">{step}</span>: {stepTitles[step - 1]}</h2>
      <p className="mt-1 text-sm text-slate-600 leading-relaxed">{stepDescriptions[step - 1]}</p>
    </div>
  </div>;
  return <section aria-label={local('Tantiya ng benepisyo ng manggagawa', 'Worker benefits simulator', 'Banabana sa benepisyo sa mamumuo', 'Banabana sang benepisyo sang mamumugon', 'Pangbanabana han benepisyo han trabahador', 'Pagarup ti benepisio dagiti mangmangged')} className="space-y-6">
    <WizardStepper currentStep={step} onStepChange={go} steps={[
      { title: local('Sektor at Kontribusyon', 'Sector and Contributions', 'Sektor ug mga Hulog', 'Sektor kag mga Hulog', 'Sektor ngan Mga Kontribusyon', 'Sektor ken Kontribusion'), subtitle: local('Manggagawa at hulog', 'Worker and contribution records', 'Mamumuo ug mga hulog', 'Mamumugon kag mga hulog', 'Trabahador ngan rekord han mga hulog', 'Mangmangged ken kontribusion') },
      { title: local('Pangangailangan', 'Current Need', 'Panginahanglan', 'Kinahanglanon', 'Kinahanglanon Yana', 'Kasapulan'), subtitle: local('Sitwasyon at kalkulasyon', 'Situation and calculation', 'Sitwasyon ug kuwenta', 'Sitwasyon kag kuwenta', 'Kahimtang ngan kuwenta', 'Kasasaad ken kuwenta') },
      { title: local('Resulta at Hakbang', 'Results and Next Steps', 'Resulta ug mga Lakang', 'Resulta kag mga Tikang', 'Resulta ngan Mga Sunod nga Lakang', 'Resulta ken dagiti Addang'), subtitle: local('Gabay sa claim at loan', 'Claim and loan guide', 'Giya sa claim ug loan', 'Giya sa claim kag loan', 'Giya ha pag-angkon ngan pagpautang', 'Giya iti claim ken loan') },
    ]} />

    <form autoComplete="off" className={moving ? "overflow-x-clip motion-reduce:overflow-x-visible" : "overflow-visible"} onSubmit={e => { e.preventDefault(); go(Math.min(3, step + 1)); }}>
      <div key={step} onAnimationEnd={e => { if (e.target === e.currentTarget) setMoving(false); }} className={`${step === 3 ? 'space-y-6' : civicCard} ${backward ? 'animate-step-enter-back step-enter-backward' : 'animate-step-enter step-enter-forward'}`}>
        {step < 3 && stepHeader}
        <WorkerWizardSteps
          step={step} profile={profile} onChange={onChange} language={language}
          local={local} ageLabel={ageLabel} ageHint={ageHint}
          pensionText={pensionText} sectorLabels={sectorLabels}
          localizedPensionExplanation={localizedPensionExplanation}
          update={update} resetSalaryCredits={resetSalaryCredits} resetPagibigTAV={resetPagibigTAV}
          ofwCase={ofwCase} updateOFWCase={updateOFWCase} ofwCaseStorageError={ofwCaseStorageError}
          roadmapQuery={roadmapQuery} setRoadmapQuery={setRoadmapQuery}
          roadmapAgency={roadmapAgency} setRoadmapAgency={setRoadmapAgency}
          stepHeader={stepHeader} worksheet={worksheet} onWorksheetChange={onWorksheetChange} onOpenPrintWorksheet={onOpenPrintWorksheet}
        />
        <div className="flex justify-between gap-3 border-t border-[#E2DFD6] pt-4">
          <button type="button" disabled={step === 1} onClick={() => go(step - 1)} className={`${button} disabled:opacity-40`}><ArrowLeft aria-hidden="true" className="h-4 w-4" />{backLabel}</button>
          {step < 3 && <button type="submit" className={civicPrimary}>{nextLabel}<ArrowRight aria-hidden="true" className="h-4 w-4" /></button>}
        </div>
      </div>
    </form>
  </section>;
}
