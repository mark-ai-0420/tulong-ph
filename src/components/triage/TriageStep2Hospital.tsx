import { SpecialtyBenefitGuidanceCards } from './TriageStep3Roadmap';

import React, { useState, useEffect } from 'react';

import { ArrowRight, ArrowLeft, AlertCircle, Building, Building2, HeartPulse, ShieldCheck, ChevronDown, ChevronUp, CheckCircle2, AlertTriangle, Landmark, Zap, Calculator, HelpCircle } from 'lucide-react';
import { PatientProfile, MedicalCase, EmergencyCategory, HospitalType, AdmissionStatus } from '@/types/assistance';

import { Language, translations } from '@/lib/i18n';

import { MALASAKIT_CENTERS_DIRECTORY, MalasakitCenterLocation } from '@/lib/data/malasakitCenters';

import { computeStatutoryDeductions, DetailedBillBreakdown, PHILHEALTH_BILL_CHECK_NOTE, philhealthAmountLabel, savedPhilHealthNeedsBillCheck, withStaleAutomaticPhilHealth } from '@/lib/billingCalculator';
import { HOSPITAL_MATERNITY_CODE_GUIDE, MATERNITY_CODE_GUIDE_NOTE, matchPhilHealthCaseRate } from '@/lib/data/philhealthRates';

const optionalLabel: Record<Language, string> = {
  taglish: '(opsyonal)',
  cebuano: '(opsyonal)',
  hil: '(kon may ara)',
  war: '(kon may-ada)',
  ilocano: '(opsional)',
  en: '(optional)',
};

const copy = {
  admissionHeading: {
    taglish: 'Kasalukuyang Estado ng Admission / Confinement:',
    cebuano: "Kahimtang sa Pasyente sa Ospital:",
    hil: "Kahimtangan sang Pasyente sa Ospital:",
    war: "Kahimtang han Pasyente ha Ospital:",
    ilocano: "Kasalukuyan a Kasasaad ti Pasiente iti Ospital:",
    en: 'Current Admission Status:',
  },
  runningBillHint: {
    taglish: 'Huwag hintayin ang araw ng discharge. Maaari nang gamitin ang Running Bill para humingi ng Guarantee Letter sa PCSO, Senado, at PACe habang naka-confine pa.',
    cebuano: "Ayaw hulata ang adlaw sa pagpauli. Magamit na ang Running Bill sa pagpangayo og Guarantee Letter sa PCSO, Senado, ug PACe samtang naa pa sa ospital.",
    hil: "Indi paghulata ang adlaw sang pagguwa. Magamit na ang Running Bill sa pagpangayo sang Guarantee Letter sa PCSO, Senado, kag PACe samtang yara pa sa ospital.",
    war: "Ayaw paghulata an adlaw han paggawas. Mahimo gamiton an Running Bill ha paghangyo hin Guarantee Letter ha PCSO, Senado, ngan PACe samtang aada pa ha ospital.",
    ilocano: "Saan a paurayen ti aldaw ti iruruar. Mabalin nga usaren ti Running Bill tapno agkiddaw iti Guarantee Letter iti PCSO, Senado, ken PACe kabayatan nga adda pay iti ospital.",
    en: 'Do not wait for discharge day. You can use your interim Running Bill to secure Guarantee Letters from PCSO, the Senate, and PACe while still admitted.',
  },
  privateStrategy: {
    taglish: 'Piliin ang Inyong Estratehiya sa Pribadong Ospital:',
    cebuano: "Pilia ang Buhaton sa Pribadong Ospital:",
    hil: "Pilia ang Himuon sa Pribado nga Ospital:",
    war: "Pilia an Bubuhaton ha Pribado nga Ospital:",
    ilocano: "Pilien ti Aramiden iti Pribado nga Ospital:",
    en: 'Select Your Private Hospital Strategy:',
  },
  stayPrivate: {
    taglish: 'Option A: GL Stacking sa Pribadong Ospital',
    cebuano: "Opsyon A: Gamita ang mga GL sa Pribadong Ospital",
    hil: "Opsyon A: Gamita ang mga GL sa Pribado nga Ospital",
    war: "Opsyon A: Gamita an mga GL ha Pribado nga Ospital",
    ilocano: "Pilien A: Usaren dagiti GL iti Pribado nga Ospital",
    en: 'Option A: Private Hospital GL Stacking',
  },
  stayPrivateHint: {
    taglish: 'Mananatili sa pribado; gamitin ang PhilHealth, Senior/PWD 20% (batas), PCSO, PACe, at Senate GL sa Billing/Credit & Collection.',
    cebuano: "Magpabilin sa pribadong ospital. Gamita ang PhilHealth, 20% nga diskwento sa Senior/PWD sumala sa balaod, ug ang mga GL sa PCSO, PACe, ug Senado sa Billing o Credit & Collection.",
    hil: "Magpabilin sa pribado nga ospital. Gamita ang PhilHealth, 20% nga diskwento sang Senior/PWD suno sa layi, kag ang mga GL sang PCSO, PACe, kag Senado sa Billing ukon Credit & Collection.",
    war: "Magpabilin ha pribado nga ospital. Gamita an PhilHealth, an 20% nga diskwento han Senior/PWD sumala han balaod, ngan an mga GL han PCSO, PACe, ngan Senado ha Billing o Credit & Collection.",
    ilocano: "Agtalinaed iti pribado nga ospital. Usaren ti PhilHealth, 20% a diskuento ti Senior/PWD sigun iti linteg, ken dagiti GL ti PCSO, PACe, ken Senado iti Billing wenno Credit & Collection.",
    en: 'Remain in private hospital; utilize PhilHealth, Senior/PWD 20% (by law), PCSO, PACe, and Senate GL at Billing/Credit & Collection.',
  },
  transferPublic: {
    taglish: 'Option B: Paglipat sa Pampublikong Specialty Hospital',
    cebuano: "Opsyon B: Balhin sa Pampublikong Specialty Hospital",
    hil: "Opsyon B: Magsaylo sa Pampubliko nga Specialty Hospital",
    war: "Opsyon B: Balhin ha Publiko nga Espesyalisado nga Ospital",
    ilocano: "Pilien B: Umakar iti Publiko a Specialty Hospital",
    en: 'Option B: Transfer to Public Specialty Hospital',
  },
  transferPublicHint: {
    taglish: 'Iwas-baon sa utang; mabilis lumobo ang ICU bill (₱50k-₱150k/araw); kailangan ng emergency-to-public referral sa PGH/Heart Center/NKTI/Lung Center.',
    cebuano: "Aron malikayan ang dakong utang, hinumdomi nga paspas mosaka ang bayranan sa ICU (₱50k-₱150k kada adlaw). Kinahanglan ang emergency referral sa PGH, Heart Center, NKTI, o Lung Center.",
    hil: "Agod malikawan ang daku nga utang, dumduma nga dasig magsaka ang balayran sa ICU (₱50k-₱150k kada adlaw). Kinahanglan ang emergency referral sa PGH, Heart Center, NKTI, ukon Lung Center.",
    war: "Mahimo dumako dayon an bayranon ha ICU. Pakig-istorya ha doktor ngan social worker mahitungod hin talwas nga pagbalhin ha PGH, Heart Center, NKTI, o Lung Center.",
    ilocano: "Tapno maliklikan ti dakkel nga utang, laglagipen a napartak nga umato ti bayadan iti ICU (₱50k-₱150k kada aldaw). Masapul ti emergency referral iti PGH, Heart Center, NKTI, wenno Lung Center.",
    en: 'Avoid catastrophic debt; ICU bills escalate rapidly (₱50k-₱150k/day); requires emergency-to-public referral to PGH/Heart Center/NKTI/Lung Center.',
  },
  privateExample: {
    taglish: 'Hal. St. Luke\'s Medical Center, The Medical City, Cardinal Santos',
    cebuano: "Pananglitan: St. Luke's Medical Center, The Medical City, Cardinal Santos",
    hil: "Halimbawa: St. Luke's Medical Center, The Medical City, Cardinal Santos",
    war: "Pananglitan: St. Luke's Medical Center, The Medical City, Cardinal Santos",
    ilocano: "Kas pagarigan: St. Luke's Medical Center, The Medical City, Cardinal Santos",
    en: 'e.g. St. Luke\'s Medical Center, The Medical City, Cardinal Santos',
  },
  publicExample: {
    taglish: 'Hal. Philippine General Hospital, Heart Center, NKTI, EAMC',
    cebuano: "Pananglitan: Philippine General Hospital, Heart Center, NKTI, EAMC",
    hil: "Halimbawa: Philippine General Hospital, Heart Center, NKTI, EAMC",
    war: "Pananglitan: Philippine General Hospital, Heart Center, NKTI, EAMC",
    ilocano: "Kas pagarigan: Philippine General Hospital, Heart Center, NKTI, EAMC",
    en: 'e.g. Philippine General Hospital, Heart Center, NKTI, EAMC',
  },
  activeCenter: {
    taglish: "Aktibo ang Malasakit Center sa pasilidad na ito",
    cebuano: "Aktibo ang Malasakit Center niining pasilidad",
    hil: "Aktibo ang Malasakit Center sa sini nga pasilidad",
    war: "May aktibo nga Malasakit Center hini nga pasilidad",
    ilocano: "Aktibo ti Malasakit Center iti daytoy a pasilidad",
    en: "Active Malasakit Center at this facility",
  },
  billBreakdown: {
    taglish: 'Kalkulador ng Balanse ng Bill',
    cebuano: "Pagkwenta sa Bayranan sa Ospital (₱)",
    hil: "Pagkuwenta sang Balayran sa Ospital (₱)",
    war: "Detalye han Bayranon ha Ospital (₱)",
    ilocano: "Panagkuenta iti Bayadan iti Ospital (₱)",
    en: 'Hospital Bill Breakdown (₱)',
  },
  deductionsHint: {
    taglish: 'Ang Senior at PWD relief ay ayon sa RA 9994 / RA 10754. Ang PhilHealth na wala sa bill ay planning figure lamang.',
    cebuano: "Ang Senior ug PWD relief sumala sa RA 9994 / RA 10754. Ang PhilHealth nga wala sa bill planning figure lamang.",
    hil: "Ang Senior kag PWD relief suno sa RA 9994 / RA 10754. Ang PhilHealth nga wala sa bill planning figure lamang.",
    war: "An Senior ngan PWD relief sumala han RA 9994 / RA 10754. An PhilHealth nga waray ha bill planning figure la.",
    ilocano: "Ti Senior ken PWD relief ket sigun iti RA 9994 / RA 10754. Ti PhilHealth a saan a adda iti bill ket planning figure laeng.",
    en: 'Senior and PWD relief follow RA 9994 / RA 10754. A PhilHealth figure that is not on the bill is a planning figure only.',
  },
  deductionsHeading: {
    taglish: 'Opisyal na Buod ng Statutory Relief at Deductions',
    cebuano: "Katingbanan sa Mga Bawas nga Gitakda sa Balaod",
    hil: "Sumaryo sang mga Bawas nga Ginapatuman sang Layi",
    war: "Sumaryo han mga Ibanan Sumala han Balaod",
    ilocano: "Pakabuklan Dagiti Maikkat a Bayadan Sigun iti Linteg",
    en: 'Official Statutory Relief & Deduction Summary',
  },
  caseRate: {
    taglish: 'PhilHealth Case Rate',
    cebuano: 'Case Rate sa PhilHealth',
    hil: 'Case Rate sang PhilHealth',
    war: 'Case Rate han PhilHealth',
    ilocano: 'Case Rate ti PhilHealth',
    en: 'PhilHealth Case Rate',
  },
  planningNote: {
    taglish: 'Planning figure lamang. Hindi ito ibinabawas sa tantya hangga\'t hindi ito ang halaga sa hospital bill. Itanong ang procedure code sa billing desk.',
    cebuano: 'Planning figure lamang. Dili kini ibawas sa banabana hangtod kini ang kantidad sa hospital bill. Pangutan-a ang billing desk sa procedure code.',
    hil: 'Planning figure lamang. Indi ini ibawas sa banabana hasta ini ang kantidad sa hospital bill. Pamangkuta ang billing desk sang procedure code.',
    war: 'Planning figure la. Diri ini ibabawas ha banabana hanggat diri ini an kantidad ha hospital bill. Pakiana ha billing desk an procedure code.',
    ilocano: 'Planning figure laeng. Saan a maikkat daytoy iti banabana agingga a daytoy ti gatad iti hospital bill. Saludsodem ti billing desk ti procedure code.',
    en: 'Planning figure only. It is not deducted in this estimate until it is the amount on the hospital bill. Ask the billing desk for the procedure code.',
  },
  back: {
    taglish: 'Bumalik',
    cebuano: "Balik",
    hil: "Balik",
    war: "Balik",
    ilocano: "Agsubli",
    en: 'Back',
  },
  roadmap: {
    taglish: 'Tingnan ang Roadmap at Gabay sa Reseta',
    cebuano: "Tan-awa ang Roadmap ug Giya sa Reseta",
    hil: "Tan-awa ang Giya sa Bulig kag Reseta",
    war: "Kitaa an giya ha bulig ngan reseta",
    ilocano: "Kitaen ti Roadmap ken Giya iti Reseta",
    en: "View aid roadmap and prescription guide",
  },
  hospitalization: {
    taglish: "Hospital Confinement / Inpatient Care",
    cebuano: "Pagpa-confine sa Ospital",
    hil: "Pagpa-confine sa Ospital",
    war: "Pagpa-admit ha Ospital",
    ilocano: "Pannaka-confine iti Ospital",
    en: "Hospital Confinement / Inpatient Care",
  },
  chemotherapy: {
    taglish: "Chemotherapy / Cancer Treatment",
    cebuano: "Chemotherapy / Pagtambal sa Kanser",
    hil: "Chemotherapy / Pagbulong sa Kanser",
    war: "Chemotherapy / Pagtambal ha Kanser",
    ilocano: "Chemotherapy / Panagagas iti Kanser",
    en: "Chemotherapy / Cancer Treatment",
  },
  dialysis: {
    taglish: "Hemodialysis / Peritoneal Dialysis",
    cebuano: "Hemodialysis / Peritoneal Dialysis",
    hil: "Hemodialysis / Peritoneal Dialysis",
    war: "Hemodialysis / Peritoneal Dialysis",
    ilocano: "Hemodialysis / Peritoneal Dialysis",
    en: "Hemodialysis / Peritoneal Dialysis",
  },
  surgery: {
    taglish: "Surgery / Specialty Implants / Pacemaker",
    cebuano: "Operasyon / Espesyal nga Implant / Pacemaker",
    hil: "Operasyon / Espesyal nga Implant / Pacemaker",
    war: "Operasyon / Espesyal nga Implant / Pacemaker",
    ilocano: "Operasion / Espesial nga Implant / Pacemaker",
    en: "Surgery / Specialty Implants / Pacemaker",
  },
  medicine: {
    taglish: "Specialty Prescription Medicines",
    cebuano: "Espesyal nga Tambal nga Gireseta",
    hil: "Espesyal nga Bulong nga Ginreseta",
    war: "Espesyal nga Bulong nga Ginireseta",
    ilocano: "Espesial nga Agas a Nareseta",
    en: "Specialty Prescription Medicines",
  },
  diagnostics: {
    taglish: "CT Scan / MRI / Laboratory Diagnostics",
    cebuano: "CT Scan / MRI / Eksaminasyon sa Laboratoryo",
    hil: "CT Scan / MRI / Eksaminasyon sa Laboratoryo",
    war: "CT Scan / MRI / Eksaminasyon ha Laboratoryo",
    ilocano: "CT Scan / MRI / Eksamen iti Laboratorio",
    en: "CT Scan / MRI / Laboratory Diagnostics",
  },
  burial: {
    taglish: "Burial & Funeral Assistance",
    cebuano: "Tabang sa Lubong",
    hil: "Bulig sa Lubong",
    war: "Bulig ha Paglubong",
    ilocano: "Tulong iti Ponpon",
    en: "Burial & Funeral Assistance",
  },
  transport: {
    taglish: "Emergency Transport / Balik Probinsya",
    cebuano: "Sakyanan sa Emerhensiya / Balik Probinsya",
    hil: "Salakyan sa Emerhensya / Balik Probinsya",
    war: "Sakyanan ha Emerhensiya / Balik Probinsya",
    ilocano: "Paglugan iti Emerhensia / Balik Probinsya",
    en: "Emergency Transport / Balik Probinsya",
  },
  diagnosisExample: {
    taglish: "e.g. Acute Coronary Syndrome, Chronic Kidney Disease Stage 5, Pneumonia",
    cebuano: "Pananglitan: Acute Coronary Syndrome, Chronic Kidney Disease Stage 5, Pneumonia",
    hil: "Halimbawa: Acute Coronary Syndrome, Chronic Kidney Disease Stage 5, Pneumonia",
    war: "Pananglitan: Acute Coronary Syndrome, Chronic Kidney Disease Stage 5, Pulmonya",
    ilocano: "Kas pagarigan: Acute Coronary Syndrome, Chronic Kidney Disease Stage 5, Pneumonia",
    en: "e.g. Acute Coronary Syndrome, Chronic Kidney Disease Stage 5, Pneumonia",
  },
  publicDoh: {
    taglish: "Public - DOH Retained / Specialty",
    cebuano: "Pampublikong Ospital sa DOH / Specialty",
    hil: "Pampubliko nga Ospital sang DOH / Specialty",
    war: "Publiko nga Ospital han DOH / Espesyalisado",
    ilocano: "Publiko nga Ospital ti DOH / Specialty",
    en: "Public - DOH Retained / Specialty",
  },
  activeDesk: {
    taglish: "Malasakit Desk Active",
    cebuano: "Aktibo ang Malasakit Desk",
    hil: "Aktibo ang Malasakit Desk",
    war: "Aktibo an Malasakit Desk",
    ilocano: "Aktibo ti Malasakit Desk",
    en: "Malasakit Desk Active",
  },
  zeroBillTarget: {
    taglish: "Zero-Billing Target",
    cebuano: "Tumong nga Walay Balanse",
    hil: "Tinutuyo nga Wala sing Balanse",
    war: "Tumong nga Waray Mabilin nga Bayranon",
    ilocano: "Panggep a Walay Bayadan",
    en: "Zero-Billing Target",
  },
  publicLgu: {
    taglish: "Public LGU Provincial",
    cebuano: "Pampublikong Ospital sa LGU",
    hil: "Pampubliko nga Ospital sang LGU",
    war: "Publiko nga Ospital han LGU",
    ilocano: "Publiko nga Ospital ti LGU",
    en: "Public LGU Provincial",
  },
  lguMedicalFund: {
    taglish: "LGU Medical Fund",
    cebuano: "Pondo sa LGU para sa Pagtambal",
    hil: "Pondo sang LGU para sa Pagbulong",
    war: "Pondo Medikal han LGU",
    ilocano: "Pondo ti LGU para iti Panagagas",
    en: "LGU Medical Fund",
  },
  cityHospital: {
    taglish: "Provincial / City Hosp",
    cebuano: "Ospital sa Probinsya o Siyudad",
    hil: "Ospital sang Probinsya ukon Syudad",
    war: "Ospital han Probinsya o Syudad",
    ilocano: "Ospital ti Probinsia wenno Siudad",
    en: "Provincial / City Hosp",
  },
  lguSubsidized: {
    taglish: "LGU Subsidized",
    cebuano: "May Suporta sa LGU",
    hil: "May Suporta sang LGU",
    war: "May Suporta han LGU",
    ilocano: "Addaan Suporta ti LGU",
    en: "LGU Subsidized",
  },
  privateHospital: {
    taglish: "Private Hospital / Medical Center",
    cebuano: "Pribadong Ospital / Medical Center",
    hil: "Pribado nga Ospital / Medical Center",
    war: "Pribado nga Ospital / Sentro Medikal",
    ilocano: "Pribado nga Ospital / Medical Center",
    en: "Private Hospital / Medical Center",
  },
  creditCollection: {
    taglish: "Credit & Collection GL Stacking",
    cebuano: "Mga GL sa Credit & Collection",
    hil: "Mga GL sa Credit & Collection",
    war: "Mga GL ha Credit & Collection",
    ilocano: "Dagiti GL iti Credit & Collection",
    en: "Credit & Collection GL Stacking",
  },
  noDesk: {
    taglish: "No Malasakit Desk",
    cebuano: "Walay Malasakit Desk",
    hil: "Wala sing Malasakit Desk",
    war: "Waray Malasakit Desk",
    ilocano: "Awan ti Malasakit Desk",
    en: "No Malasakit Desk",
  },
  privateFacilities: {
    taglish: "St. Luke's, TMC, Clinics",
    cebuano: "St. Luke's, TMC, mga Klinika",
    hil: "St. Luke's, TMC, mga Klinika",
    war: "St. Luke's, TMC, mga Klinika",
    ilocano: "St. Luke's, TMC, dagiti Klinika",
    en: "St. Luke's, TMC, Clinics",
  },
  multipleGl: {
    taglish: "GL Stacking",
    cebuano: "Paghiusa sa mga GL",
    hil: "Pagtipon sang mga GL",
    war: "Pag-urusahon an mga GL",
    ilocano: "Panagtipon kadagiti GL",
    en: "GL Stacking",
  },
  whyDifferent: {
    taglish: "Bakit magkaiba ang proseso sa Pribado at Publiko?",
    cebuano: "Nganong lahi ang proseso sa pribado ug pampublikong ospital?",
    hil: "Ngaa lain ang proseso sa pribado kag pampubliko nga ospital?",
    war: "Kay ano nga iba an proseso ha pribado ngan publiko nga ospital?",
    ilocano: "Apay a naiduma ti proseso iti pribado ken publiko nga ospital?",
    en: "Why is the process different in private and public hospitals?",
  },
  openDetails: {
    taglish: "Buksan",
    cebuano: "Ablihi",
    hil: "Buksa",
    war: "Abrihi",
    ilocano: "Lukatan",
    en: "Open",
  },
  raHeading: {
    taglish: "Batas Republika Blg. 11463 (Malasakit Centers Act):",
    cebuano: "Balaod Republika Blg. 11463 (Malasakit Centers Act):",
    hil: "Layi Republika Blg. 11463 (Malasakit Centers Act):",
    war: "Balaod Republika Blg. 11463 (Malasakit Centers Act):",
    ilocano: "Republic Act Blg. 11463 (Malasakit Centers Act):",
    en: "Republic Act No. 11463 (Malasakit Centers Act):",
  },
  raExplanation: {
    taglish: "Ayon sa RA 11463, ang mga Malasakit Center desks ay itinatag lamang sa mga pampublikong ospital ng DOH at LGU. Sa mga pribadong ospital, hindi mandatory ang No-Balance-Billing at hiwalay ang Professional Fees ng mga doktor. Gayunpaman, mandatory pa rin sa batas ang PhilHealth deductions at 20% Senior/PWD discounts + 12% VAT exemption, at tinatanggap ang mga Guarantee Letter mula sa PCSO, Senado, at PACe sa Credit & Collection section.",
    cebuano: "Sumala sa RA 11463, naa ra sa pampublikong ospital sa DOH ug LGU ang mga Malasakit Center desk. Sa pribadong ospital, dili obligado ang No Balance Billing ug bulag ang bayad sa doktor. Gipatuman gihapon sa balaod ang bawas sa PhilHealth, 20% nga diskwento sa Senior/PWD, ug 12% nga eksemsiyon sa VAT. Pangutan-a ang Credit & Collection kabahin sa mga Guarantee Letter gikan sa PCSO, Senado, ug PACe.",
    hil: "Suno sa RA 11463, sa mga pampubliko nga ospital sang DOH kag LGU lamang may Malasakit Center desk. Sa pribado nga ospital, indi obligado ang No Balance Billing kag separado ang bayad sa doktor. Ginapatuman gihapon sang layi ang bawas sang PhilHealth, 20% nga diskwento sang Senior/PWD, kag 12% nga eksemsiyon sa VAT. Pamangkuta ang Credit & Collection parte sa mga Guarantee Letter halin sa PCSO, Senado, kag PACe.",
    war: "Sumala han RA 11463, ha publiko nga mga ospital la han DOH ngan LGU may Malasakit Center desk. Ha pribado nga ospital, diri obligado an No Balance Billing ngan separado an bayad ha doktor. Aplikado pa gihapon an ibanan han PhilHealth, an 20% nga diskwento han Senior/PWD, ngan an 12% nga eksemsiyon ha VAT. Pakianhi an Credit & Collection mahitungod han Guarantee Letter tikang ha PCSO, Senado, ngan PACe.",
    ilocano: "Sigun iti RA 11463, adda laeng dagiti Malasakit Center desk iti publiko nga ospital ti DOH ken LGU. Iti pribado nga ospital, saan a obligado ti No Balance Billing ken naisina ti bayad iti doktor. Maipatungpal latta dagiti maikkat babaen iti PhilHealth, 20% a diskuento ti Senior/PWD, ken 12% nga eksemsion iti VAT. Saludsoden iti Credit & Collection dagiti Guarantee Letter manipud iti PCSO, Senado, ken PACe.",
    en: "Under RA 11463, Malasakit Center desks are set up in public DOH and LGU hospitals only. In private hospitals, No Balance Billing is not mandatory and doctors charge professional fees separately. Statutory PhilHealth deductions, the 20% Senior/PWD discount, and the 12% VAT exemption still apply. Ask Credit & Collection about Guarantee Letters from PCSO, the Senate, and PACe.",
  },
  combineGl: {
    taglish: "Credit & Collection Stacking",
    cebuano: "Paghiusa sa mga GL sa Credit & Collection",
    hil: "Pagtipon sang mga GL sa Credit & Collection",
    war: "Pag-urusahon an mga GL ha Credit & Collection",
    ilocano: "Panagtipon kadagiti GL iti Credit & Collection",
    en: "Credit & Collection Stacking",
  },
  reduction: {
    taglish: "35%–70% Bawas",
    cebuano: "35%–70% nga Bawas",
    hil: "35%–70% nga Bawas",
    war: "Posible nga Iban ha Bayranon",
    ilocano: "35%–70% a Maikkat",
    en: "35%–70% Reduction",
  },
  avoidDebt: {
    taglish: "Zero-Bankruptcy Protocol",
    cebuano: "Paagi Aron Malikayan ang Dakong Utang",
    hil: "Paagi Para Malikawan ang Daku nga Utang",
    war: "Paagi ha Paglikay ha Dako nga Utang",
    ilocano: "Wagas a Mangliklik iti Dakkel nga Utang",
    en: "Zero-Bankruptcy Protocol",
  },
  malasakitTarget: {
    taglish: "100% Malasakit Target",
    cebuano: "Tumong sa Malasakit: Walay Balanse",
    hil: "Tinutuyo sang Malasakit: Wala sing Balanse",
    war: "Tumong han Malasakit: Waray Mabilin nga Bayranon",
    ilocano: "Panggep ti Malasakit: Awan ti Bayadan",
    en: "100% Malasakit Target",
  },
  directory: {
    taglish: "Malasakit Centers Directory",
    cebuano: "Direktoryo sa Malasakit Centers",
    hil: "Direktoryo sang Malasakit Centers",
    war: "Direktoryo han Malasakit Centers",
    ilocano: "Direktorio dagiti Malasakit Centers",
    en: "Malasakit Centers Directory",
  },
  found: {
    taglish: " found",
    cebuano: " ang nakit-an",
    hil: " ang nakita",
    war: " an nakit-an",
    ilocano: " a nasarakan",
    en: " found",
  },
  desk: {
    taglish: "Malasakit Desk",
    cebuano: "Lamesa sa Malasakit",
    hil: "Lamesa sang Malasakit",
    war: "Tanggapan han Malasakit",
    ilocano: "Desk ti Malasakit",
    en: "Malasakit Desk",
  },
  publicLguBadge: {
    taglish: "Public LGU",
    cebuano: "Publiko nga LGU",
    hil: "Pampubliko nga LGU",
    war: "Publiko nga LGU",
    ilocano: "Publiko nga LGU",
    en: "Public LGU",
  },
  publicDohBadge: {
    taglish: "Public DOH",
    cebuano: "Publiko nga DOH",
    hil: "Pampubliko nga DOH",
    war: "Publiko nga DOH",
    ilocano: "Publiko nga DOH",
    en: "Public DOH",
  },
  autoCalculate: {
    taglish: "Auto-Kalkulahin (PhilHealth & Senior/PWD)",
    cebuano: "Awtomatikong Kwentaha (PhilHealth ug Senior/PWD)",
    hil: "Awtomatikong Kuwentaha (PhilHealth kag Senior/PWD)",
    war: "Awtomatiko nga Kwentaha (PhilHealth ngan Senior/PWD)",
    ilocano: "Automatiko a Kuentaen (PhilHealth ken Senior/PWD)",
    en: "Auto-calculate (PhilHealth & Senior/PWD)",
  },
  mandatedRelief: {
    taglish: "RA 9994 / RA 10754 Mandated Relief:",
    cebuano: "Bawas Sumala sa RA 9994 / RA 10754:",
    hil: "Bawas Suno sa RA 9994 / RA 10754:",
    war: "Mga Ibanan Sumala han RA 9994 / RA 10754:",
    ilocano: "Maikkat Sigun iti RA 9994 / RA 10754:",
    en: "RA 9994 / RA 10754 Mandated Relief:",
  },
  vatExemption: {
    taglish: "12% VAT Exemption",
    cebuano: "12% nga Eksemsiyon sa VAT",
    hil: "12% nga Eksemsiyon sa VAT",
    war: "12% nga Eksemsiyon ha VAT",
    ilocano: "12% nga Eksemsion iti VAT",
    en: "12% VAT Exemption",
  },
  seniorPwdDiscount: {
    taglish: "20% Senior/PWD Discount",
    cebuano: "20% nga Diskwento sa Senior/PWD",
    hil: "20% nga Diskwento sang Senior/PWD",
    war: "20% nga Diskwento han Senior/PWD",
    ilocano: "20% a Diskuento ti Senior/PWD",
    en: "20% Senior/PWD Discount",
  },
  publicDiscount: {
    taglish: "20% Statutory Discount sa Hospital Bill",
    cebuano: "20% nga diskwento sa bayranan sa ospital sumala sa balaod",
    hil: "20% nga diskwento sa balayran sa ospital suno sa layi",
    war: "20% nga diskwento ha bayranon ha ospital sumala han balaod",
    ilocano: "20% a diskuento iti bayadan iti ospital sigun iti linteg",
    en: "20% statutory discount on the hospital bill",
  },
  manualHint: {
    taglish: "Maaari ring baguhin nang manu-mano ang mga numero sa itaas kung may hawak nang opisyal na hospital Statement of Account (SOA).",
    cebuano: "Mahimo usab nimong usbon ang mga kantidad sa ibabaw kon naa na kay opisyal nga Statement of Account (SOA) gikan sa ospital.",
    hil: "Mahimo mo man bag-uhon ang mga kantidad sa ibabaw kon may opisyal ka na nga Statement of Account (SOA) halin sa ospital.",
    war: "Mahimo mo liwat bag-ohon an mga kantidad ha igbaw kon may opisyal ka na nga Statement of Account (SOA) tikang ha ospital.",
    ilocano: "Mabalinmo met a baliwan dagiti gatad iti ngato no adda opisial a Statement of Account (SOA) manipud iti ospital.",
    en: "You can also adjust the amounts above if you have an official Statement of Account (SOA) from the hospital.",
  },
} satisfies Record<string, Record<Language, string>>;

interface TriageStep2HospitalProps {
  calculatedAge: number | undefined;
  getPatientAge: () => number | undefined;
  setBannerError: React.Dispatch<React.SetStateAction<string | null>>;
  patient: PatientProfile;
  medicalCase: MedicalCase;
  language: Language;
  onUpdateMedicalCase: (medicalCase: MedicalCase) => void;
  stepMotionClass: string;
  bannerError: string | null;
  errors: Record<string, string>;
  isFieldInvalid: (field: string) => boolean;
  clearFieldError: (field: string) => void;
  setTouched: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  navigateToStep: (step: number) => void;
  handleCalculateRoadmap: () => void;
  showRa11463Details: boolean;
  setShowRa11463Details: React.Dispatch<React.SetStateAction<boolean>>;
  autoCalculationState: DetailedBillBreakdown | null;
  setAutoCalculationState: React.Dispatch<React.SetStateAction<DetailedBillBreakdown | null>>;
}

export function TriageStep2Hospital({
  calculatedAge,
  getPatientAge,
  setBannerError,
  patient,
  medicalCase,
  language,
  onUpdateMedicalCase,
  stepMotionClass,
  bannerError,
  errors,
  isFieldInvalid,
  clearFieldError,
  setTouched,
  navigateToStep,
  handleCalculateRoadmap,
  showRa11463Details,
  setShowRa11463Details,
  autoCalculationState,
  setAutoCalculationState,
}: TriageStep2HospitalProps) {
  const t = translations[language];
  const requiresHospitalDetails = medicalCase.category !== 'burial_funeral';
  const hospitalFieldMarker = requiresHospitalDetails ? '*' : optionalLabel[language];
  // Step 2 Hospital Autocomplete State & Ref
  const [isHospitalDropdownOpen, setIsHospitalDropdownOpen] = useState<boolean>(false);
  const [activeHospitalIndex, setActiveHospitalIndex] = useState<number>(-1);
  const hospitalDropdownRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        hospitalDropdownRef.current &&
        !hospitalDropdownRef.current.contains(event.target as Node)
      ) {
        setIsHospitalDropdownOpen(false);
        setActiveHospitalIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hospitalSuggestions = React.useMemo(() => {
    const query = (medicalCase.hospitalName || '').trim().toLowerCase();
    if (!query) return [];
    return MALASAKIT_CENTERS_DIRECTORY.filter((center) => {
      const nameMatch = center.hospitalName.toLowerCase().includes(query);
      const cityMatch = center.provinceOrCity.toLowerCase().includes(query);
      const addressMatch = center.address.toLowerCase().includes(query);
      const aliasMatch = center.aliases?.some((a) => a.toLowerCase().includes(query));
      return nameMatch || cityMatch || addressMatch || aliasMatch;
    }).slice(0, 6);
  }, [medicalCase.hospitalName]);

  useEffect(() => {
    if (isHospitalDropdownOpen && activeHospitalIndex >= 0) {
      document.getElementById(`hospital-option-${activeHospitalIndex}`)?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeHospitalIndex, isHospitalDropdownOpen]);

  const handleSelectHospitalCenter = (center: MalasakitCenterLocation) => {
    // If DOH Retained or Specialty Medical Center -> public_doh, if LGU -> public_lgu
    const newType: HospitalType = center.hospitalType.includes('LGU') ? 'public_lgu' : 'public_doh';

    onUpdateMedicalCase(withStaleAutomaticPhilHealth({
      ...medicalCase,
      hospitalName: center.hospitalName,
      hospitalType: newType,
      hospitalCity: center.provinceOrCity,
      hasMalasakitCenter: true,
    }));
    clearFieldError('hospitalName');
    setIsHospitalDropdownOpen(false);
    setActiveHospitalIndex(-1);
  };

  const handleHospitalKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (hospitalSuggestions.length > 0) {
        setIsHospitalDropdownOpen(true);
        setActiveHospitalIndex((current) => Math.min(hospitalSuggestions.length - 1, current + 1));
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (hospitalSuggestions.length > 0) {
        setIsHospitalDropdownOpen(true);
        setActiveHospitalIndex((current) => Math.max(0, current < 0 ? hospitalSuggestions.length - 1 : current - 1));
      }
    } else if (event.key === 'Escape') {
      if (isHospitalDropdownOpen) {
        event.preventDefault();
        setIsHospitalDropdownOpen(false);
        setActiveHospitalIndex(-1);
      }
    } else if (event.key === 'Enter' && isHospitalDropdownOpen && hospitalSuggestions.length > 0) {
      event.preventDefault();
      const target = hospitalSuggestions[activeHospitalIndex >= 0 ? activeHospitalIndex : 0];
      if (target) handleSelectHospitalCenter(target);
    }
  };

  // Auto-calculate net bill (manual overrides clamp to non-negative centavos)
  const handleBillChange = (total: number, philhealth: number, seniorPwd: number) => {
    const net = Math.max(0, Math.round((total - philhealth - seniorPwd) * 100) / 100);
    onUpdateMedicalCase(withStaleAutomaticPhilHealth({
      ...medicalCase,
      totalHospitalBill: total,
      philhealthDeduction: philhealth,
      seniorPwdDiscount: seniorPwd,
      netRemainingBalance: net,
    }));
  };

  // 1-Click Auto-Compute (PhilHealth & Senior/PWD)
  const handleAutoCompute = () => {
    const breakdown = computeStatutoryDeductions({
      totalBill: medicalCase.totalHospitalBill,
      hospitalType: medicalCase.hospitalType,
      isSeniorCitizen: patient.isSeniorCitizen,
      isPWD: patient.isPWD,
      isIndigent: patient.socioeconomicClass === 'indigent',
      is4PsBeneficiary: patient.is4PsBeneficiary,
      patientAge: getPatientAge(),
      diagnosis: medicalCase.diagnosis,
      category: medicalCase.category,
    });

    setAutoCalculationState(breakdown);
    onUpdateMedicalCase({
      ...medicalCase,
      philhealthDeduction: breakdown.philhealthDeductionAmount,
      seniorPwdDiscount: breakdown.totalSeniorPwdRelief,
      netRemainingBalance: breakdown.netRemainingBalance,
      isAutoCalculated: true,
      philhealthDeductionUnconfirmed: breakdown.isPhilhealthEstimated && breakdown.philhealthDeductionAmount > 0,
      philhealthMatchedCondition: breakdown.philhealthMatchedCondition,
      seniorPwdVatExempt: breakdown.vatAmountRemoved,
      seniorPwdDiscountAmount: breakdown.seniorPwdDiscountAmount,
    });
  };

  // Statutory Breakdown display variables
  const isSeniorPwdActive =
    medicalCase.seniorPwdDiscount > 0 ||
    (autoCalculationState ? autoCalculationState.totalSeniorPwdRelief > 0 : false);

  const isPhilHealthActive =
    medicalCase.philhealthDeduction > 0 ||
    (autoCalculationState ? autoCalculationState.philhealthDeductionAmount > 0 : false);

  const liveBillingAssessment = computeStatutoryDeductions({
    totalBill: medicalCase.totalHospitalBill,
    hospitalType: medicalCase.hospitalType,
    isSeniorCitizen: patient.isSeniorCitizen,
    isPWD: patient.isPWD,
    isIndigent: patient.socioeconomicClass === 'indigent',
    is4PsBeneficiary: patient.is4PsBeneficiary,
    patientAge: calculatedAge,
    diagnosis: medicalCase.diagnosis,
    category: medicalCase.category,
  });

  const isNbbEligible = liveBillingAssessment.isNoBalanceBillingEligible;

  const showBreakdownCard = Boolean(
    autoCalculationState ||
      medicalCase.isAutoCalculated ||
      isSeniorPwdActive ||
      isPhilHealthActive ||
      isNbbEligible
  );
  const calcVatExemptSales =
    medicalCase.totalHospitalBill > 0
      ? Math.round((medicalCase.totalHospitalBill / 1.12) * 100) / 100
      : 0;
  const fallbackVatRemoved =
    medicalCase.totalHospitalBill > 0
      ? Math.round((medicalCase.totalHospitalBill - calcVatExemptSales) * 100) / 100
      : 0;
  const fallbackDiscountAmount =
    medicalCase.totalHospitalBill > 0
      ? Math.round(calcVatExemptSales * 0.2 * 100) / 100
      : 0;

  const vatRemoved = Math.round(
    autoCalculationState?.vatAmountRemoved ??
      medicalCase.seniorPwdVatExempt ??
      fallbackVatRemoved
  );
  const discountAmount = Math.round(
    autoCalculationState?.seniorPwdDiscountAmount ??
      medicalCase.seniorPwdDiscountAmount ??
      fallbackDiscountAmount
  );

  const liveRateMatch = matchPhilHealthCaseRate(
    medicalCase.diagnosis,
    medicalCase.category,
    medicalCase.totalHospitalBill
  );
  const matchedCondition = philhealthAmountLabel({
    isAutoCalculated: medicalCase.isAutoCalculated,
    philhealthMatchedCondition: medicalCase.philhealthMatchedCondition,
    liveMatchedName: medicalCase.isAutoCalculated ? liveRateMatch.matchedName : undefined,
  });
  const showMaternityGuide = liveRateMatch.caseRate?.id === 'cesarean_section' || liveRateMatch.caseRate?.id === 'normal_delivery';

  return (
        <form
          autoComplete="off"
          onSubmit={(e) => {
            e.preventDefault();
            handleCalculateRoadmap();
          }}
          className={`bg-white rounded-2xl border border-[#E2DFD6] p-6 sm:p-7 shadow-xs space-y-6 ${stepMotionClass}`}
        >
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">{t.step2Title}</h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">{t.step2Subtitle}</p>
          </div>

          <div className="space-y-4">
            {/* Emergency Category */}
            <div>
              <label
                htmlFor="case-category"
                className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-1.5"
              >
                {t.emergencyType}
              </label>
              <select
                autoComplete="off"
                id="case-category"
                name="category"
                value={medicalCase.category}
                onChange={(e) => {
                  const category = e.target.value as EmergencyCategory;
                  onUpdateMedicalCase(withStaleAutomaticPhilHealth({ ...medicalCase, category }));
                  if (category === 'burial_funeral') {
                    clearFieldError('diagnosis');
                    clearFieldError('hospitalName');
                    clearFieldError('totalHospitalBill');
                  }
                }}
                className="w-full h-11 min-h-11 py-2.5 px-3.5 rounded-lg border border-slate-300 text-base sm:text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-white"
              >
                <option value="hospitalization">{copy.hospitalization[language]}</option>
                <option value="chemotherapy">{copy.chemotherapy[language]}</option>
                <option value="dialysis">{copy.dialysis[language]}</option>
                <option value="surgery_implants">{copy.surgery[language]}</option>
                <option value="prescription_medicines">{copy.medicine[language]}</option>
                <option value="laboratory_diagnostics">{copy.diagnostics[language]}</option>
                <option value="burial_funeral">{copy.burial[language]}</option>
                <option value="transportation_emergency">{copy.transport[language]}</option>
              </select>
            </div>

            {/* Admission Status 3-Pill Toggle */}
            <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-3">
              <span id="admission-status-label" className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                {copy.admissionHeading[language]}
              </span>
              <div
                role="radiogroup"
                aria-labelledby="admission-status-label"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                {[
                  {
                    id: 'confined_running_bill' as AdmissionStatus,
                    label: t.statusConfined,
                    description: t.statusConfinedHint,
                  },
                  {
                    id: 'discharge_final_soa' as AdmissionStatus,
                    label: t.statusDischarge,
                    description: t.statusDischargeHint,
                  },
                  {
                    id: 'outpatient' as AdmissionStatus,
                    label: t.statusOutpatient,
                    description: t.statusOutpatientHint,
                  },
                ].map((item, idx, list) => {
                  const currentStatus = medicalCase.admissionStatus || 'confined_running_bill';
                  const isSelected = currentStatus === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      onClick={() =>
                        onUpdateMedicalCase({
                          ...medicalCase,
                          admissionStatus: item.id,
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
                          const nextIdx = (idx + delta + list.length) % list.length;
                          onUpdateMedicalCase({
                            ...medicalCase,
                            admissionStatus: list[nextIdx].id,
                          });
                          const radios = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
                          radios?.[nextIdx]?.focus();
                        }
                      }}
                      className={`min-h-[44px] p-3 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer focus-ring ${
                        isSelected
                          ? 'border-2 border-blue-900 bg-blue-50/80 shadow-xs ring-2 ring-blue-900/10'
                          : 'border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-bold text-slate-900 leading-tight">
                            {item.label}
                          </span>
                          <div
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              isSelected ? 'border-blue-900 bg-blue-900' : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                        </div>
                        <p className="text-xs text-slate-500 font-normal">
                          {item.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Reassurance pill when Naka-confine pa is selected */}
              {(medicalCase.admissionStatus || 'confined_running_bill') === 'confined_running_bill' && (
                <div className="rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] p-3 text-xs font-semibold leading-relaxed text-slate-800 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
                  <span>
                    {copy.runningBillHint[language]}
                  </span>
                </div>
              )}
            </div>

            {/* Diagnosis */}
            <div>
              <label
                htmlFor="case-diagnosis"
                className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-1.5"
              >
                {t.diagnosis} {hospitalFieldMarker}
              </label>
              <input
                id="case-diagnosis"
                name="diagnosis"
                type="text"
                autoComplete="off"
                required={requiresHospitalDetails}
                aria-required={requiresHospitalDetails}
                aria-invalid={isFieldInvalid('diagnosis')}
                aria-describedby={isFieldInvalid('diagnosis') ? 'case-diagnosis-error' : undefined}
                value={medicalCase.diagnosis}
                onChange={(e) => {
                  onUpdateMedicalCase(withStaleAutomaticPhilHealth({ ...medicalCase, diagnosis: e.target.value }));
                  clearFieldError('diagnosis');
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, diagnosis: true }))}
                placeholder={copy.diagnosisExample[language]}
                className={`w-full h-11 min-h-11 py-2.5 px-3.5 rounded-lg border text-base sm:text-sm transition-colors focus:outline-hidden ${
                  isFieldInvalid('diagnosis')
                    ? 'border-red-500 focus:ring-2 focus:ring-red-400 bg-red-50/20 text-red-950 placeholder-red-300'
                    : 'border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-500 bg-white'
                }`}
              />
              {isFieldInvalid('diagnosis') && (
                <p id="case-diagnosis-error" className="text-xs text-red-600 mt-1 font-semibold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.diagnosis}</span>
                </p>
              )}

            </div>

            <SpecialtyBenefitGuidanceCards
              category={medicalCase.category}
              diagnosis={medicalCase.diagnosis}
              region={patient.address.region}
              province={patient.address.province}
              language={language}
            />

            {/* Hospital Classification Selection: 3 clean, high-contrast selection cards */}
            <div className="space-y-2">
              <span id="hospital-type-label" className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                {t.hospitalType} *
              </span>
              <div
                role="radiogroup"
                aria-labelledby="hospital-type-label"
                className="grid grid-cols-1 md:grid-cols-3 gap-3"
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                    e.preventDefault();
                    const order: HospitalType[] = ['public_doh', 'public_lgu', 'private'];
                    const idx = Math.max(0, order.indexOf(medicalCase.hospitalType));
                    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
                    const nextIdx = (idx + delta + order.length) % order.length;
                    const nextType = order[nextIdx];
                    onUpdateMedicalCase(withStaleAutomaticPhilHealth({
                      ...medicalCase,
                      hospitalType: nextType,
                      hasMalasakitCenter: nextType !== 'private',
                      privateStrategy: nextType === 'private' ? (medicalCase.privateStrategy || 'gl_stacking') : undefined,
                    }));
                    const radios = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]');
                    radios[nextIdx]?.focus();
                  }
                }}
              >
                {/* Public - DOH Retained / Specialty */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={medicalCase.hospitalType === 'public_doh'}
                  tabIndex={medicalCase.hospitalType === 'public_doh' ? 0 : -1}
                  onClick={() =>
                    onUpdateMedicalCase(withStaleAutomaticPhilHealth({
                      ...medicalCase,
                      hospitalType: 'public_doh',
                      hasMalasakitCenter: true,
                      privateStrategy: undefined,
                    }))
                  }
                  className={`min-h-[44px] p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer focus-ring ${
                    medicalCase.hospitalType === 'public_doh'
                      ? 'border-2 border-blue-900 bg-blue-50/70 shadow-xs ring-2 ring-blue-900/10'
                      : 'border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Landmark className="w-5 h-5 text-blue-900 shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {copy.publicDoh[language]}
                        </span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          medicalCase.hospitalType === 'public_doh'
                            ? 'border-blue-900 bg-blue-900'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {medicalCase.hospitalType === 'public_doh' && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-xs font-bold">
                        {copy.activeDesk[language]}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 text-xs font-bold">
                        {copy.zeroBillTarget[language]}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold">
                    <span className="text-blue-900">PGH, Heart, NKTI</span>
                    <span className="text-emerald-800 font-bold">DOH MAIP</span>
                  </div>
                </button>

                {/* Public - LGU Provincial / City / District */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={medicalCase.hospitalType === 'public_lgu'}
                  tabIndex={medicalCase.hospitalType === 'public_lgu' ? 0 : -1}
                  onClick={() =>
                    onUpdateMedicalCase(withStaleAutomaticPhilHealth({
                      ...medicalCase,
                      hospitalType: 'public_lgu',
                      hasMalasakitCenter: true,
                      privateStrategy: undefined,
                    }))
                  }
                  className={`min-h-[44px] p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer focus-ring ${
                    medicalCase.hospitalType === 'public_lgu'
                      ? 'border-2 border-blue-900 bg-blue-50/70 shadow-xs ring-2 ring-blue-900/10'
                      : 'border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-5 h-5 text-slate-700 shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {copy.publicLgu[language]}
                        </span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          medicalCase.hospitalType === 'public_lgu'
                            ? 'border-blue-900 bg-blue-900'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {medicalCase.hospitalType === 'public_lgu' && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-xs font-bold">
                        {copy.activeDesk[language]}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-bold">
                        {copy.lguMedicalFund[language]}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">{copy.cityHospital[language]}</span>
                    <span className="text-slate-800 font-bold">{copy.lguSubsidized[language]}</span>
                  </div>
                </button>

                {/* Private Hospital / Medical Center */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={medicalCase.hospitalType === 'private'}
                  tabIndex={medicalCase.hospitalType === 'private' ? 0 : -1}
                  onClick={() =>
                    onUpdateMedicalCase(withStaleAutomaticPhilHealth({
                      ...medicalCase,
                      hospitalType: 'private',
                      hasMalasakitCenter: false,
                      privateStrategy: medicalCase.privateStrategy || 'gl_stacking',
                    }))
                  }
                  className={`min-h-[44px] p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer focus-ring ${
                    medicalCase.hospitalType === 'private'
                      ? 'border-2 border-blue-900 bg-blue-50/70 shadow-xs ring-2 ring-blue-900/10'
                      : 'border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Building className="w-5 h-5 text-amber-800 shrink-0" />
                        <span className="text-xs sm:text-sm font-bold text-slate-900">
                          {copy.privateHospital[language]}
                        </span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          medicalCase.hospitalType === 'private'
                            ? 'border-blue-900 bg-blue-900'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {medicalCase.hospitalType === 'private' && (
                          <div className="w-2 h-2 rounded-full bg-white" />
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-bold">
                        {copy.creditCollection[language]}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 text-xs font-bold">
                        {copy.noDesk[language]}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold">
                    <span className="text-amber-800">{copy.privateFacilities[language]}</span>
                    <span className="text-amber-900 font-bold">{copy.multipleGl[language]}</span>
                  </div>
                </button>
              </div>

              {/* Expandable legal background toggle (RA 11463) */}
              <div className="pt-1">
                <button
                  type="button"
                  aria-expanded={showRa11463Details}
                  onClick={() => setShowRa11463Details((prev) => !prev)}
                  className="min-h-[44px] min-w-[44px] px-2 rounded-lg text-xs font-semibold text-blue-900 hover:text-blue-700 inline-flex items-center gap-1.5 py-2 cursor-pointer focus-ring"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {copy.whyDifferent[language]} [{showRa11463Details ? t.closeLabel : copy.openDetails[language]}]
                  </span>
                  {showRa11463Details ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
                </button>

                {showRa11463Details && (
                  <div className="mt-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5 animate-in fade-in duration-150">
                    <p className="font-bold text-slate-900">
                      {copy.raHeading[language]}
                    </p>
                    <p className="leading-relaxed font-normal">
                      {copy.raExplanation[language]}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* When Private is selected: Render Strategy Selector */}
            {medicalCase.hospitalType === 'private' && (
              <div className="space-y-4 animate-in fade-in duration-200">

                {/* Strategy Selector (2 Interactive Radio Cards) */}
                <div className="space-y-2.5">
                  <span id="private-strategy-label" className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
                    {copy.privateStrategy[language]} *
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="private-strategy-label"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        const order: ('gl_stacking' | 'transfer_referral')[] = ['gl_stacking', 'transfer_referral'];
                        const current = medicalCase.privateStrategy || 'gl_stacking';
                        const idx = Math.max(0, order.indexOf(current));
                        const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
                        const nextIdx = (idx + delta + order.length) % order.length;
                        onUpdateMedicalCase({
                          ...medicalCase,
                          privateStrategy: order[nextIdx],
                        });
                        const radios = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]');
                        radios[nextIdx]?.focus();
                      }
                    }}
                  >
                    {/* Option A: GL Stacking */}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={(medicalCase.privateStrategy || 'gl_stacking') === 'gl_stacking'}
                      tabIndex={(medicalCase.privateStrategy || 'gl_stacking') === 'gl_stacking' ? 0 : -1}
                      onClick={() =>
                        onUpdateMedicalCase({
                          ...medicalCase,
                          privateStrategy: 'gl_stacking',
                        })
                      }
                      className={`min-h-[44px] p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer focus-ring ${
                        (medicalCase.privateStrategy || 'gl_stacking') === 'gl_stacking'
                          ? 'border-2 border-blue-900 bg-blue-50/70 shadow-xs ring-2 ring-blue-900/10'
                          : 'border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">💳</span>
                            <span className="text-xs sm:text-sm font-bold text-slate-900">
                              {copy.stayPrivate[language]}
                            </span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              (medicalCase.privateStrategy || 'gl_stacking') === 'gl_stacking'
                                ? 'border-blue-900 bg-blue-900'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {(medicalCase.privateStrategy || 'gl_stacking') === 'gl_stacking' && (
                              <div className="w-2 h-2 rounded-full bg-white" />
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed font-normal">
                          {copy.stayPrivateHint[language]}
                        </p>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold">
                        <span className="text-blue-900">{copy.combineGl[language]}</span>
                        <span className="text-emerald-800 font-bold">{copy.reduction[language]}</span>
                      </div>
                    </button>

                    {/* Option B: Transfer Referral */}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={medicalCase.privateStrategy === 'transfer_referral'}
                      tabIndex={medicalCase.privateStrategy === 'transfer_referral' ? 0 : -1}
                      onClick={() =>
                        onUpdateMedicalCase({
                          ...medicalCase,
                          privateStrategy: 'transfer_referral',
                        })
                      }
                      className={`min-h-[44px] p-4 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer focus-ring ${
                        medicalCase.privateStrategy === 'transfer_referral'
                          ? 'border-2 border-blue-900 bg-blue-50/70 shadow-xs ring-2 ring-blue-900/10'
                          : 'border border-[#E2DFD6] bg-white hover:bg-stone-50 text-slate-700'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">🔄</span>
                            <span className="text-xs sm:text-sm font-bold text-slate-900">
                              {copy.transferPublic[language]}
                            </span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              medicalCase.privateStrategy === 'transfer_referral'
                                ? 'border-blue-900 bg-blue-900'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {medicalCase.privateStrategy === 'transfer_referral' && (
                              <div className="w-2 h-2 rounded-full bg-white" />
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed font-normal">
                          {copy.transferPublicHint[language]}
                        </p>
                      </div>
                      <div className="mt-3 pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs font-semibold">
                        <span className="text-blue-900">{copy.avoidDebt[language]}</span>
                        <span className="text-emerald-800 font-bold">{copy.malasakitTarget[language]}</span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Hospital Name & Autocomplete Input */}
            <div className="relative" ref={hospitalDropdownRef}>
              <label
                htmlFor="hospital-name"
                className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-1.5"
              >
                {t.hospitalName} {hospitalFieldMarker}
              </label>
              <div className="relative">
                <input
                  id="hospital-name"
                  name="hospitalName"
                  type="text"
                  role="combobox"
                  autoComplete="off"
                  required={requiresHospitalDetails}
                  aria-required={requiresHospitalDetails}
                  aria-autocomplete="list"
                  aria-controls="hospital-suggestions-list"
                  aria-expanded={isHospitalDropdownOpen && hospitalSuggestions.length > 0}
                  aria-activedescendant={
                    isHospitalDropdownOpen && activeHospitalIndex >= 0 && hospitalSuggestions[activeHospitalIndex]
                      ? `hospital-option-${activeHospitalIndex}`
                      : undefined
                  }
                  aria-invalid={isFieldInvalid('hospitalName')}
                  aria-describedby={isFieldInvalid('hospitalName') ? 'hospital-name-error' : undefined}
                  value={medicalCase.hospitalName}
                  onChange={(e) => {
                    onUpdateMedicalCase({ ...medicalCase, hospitalName: e.target.value });
                    clearFieldError('hospitalName');
                    setIsHospitalDropdownOpen(true);
                    setActiveHospitalIndex(-1);
                  }}
                  onKeyDown={handleHospitalKeyDown}
                  onFocus={() => {
                    if (medicalCase.hospitalName && medicalCase.hospitalName.trim().length > 0) {
                      setIsHospitalDropdownOpen(true);
                    }
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, hospitalName: true }))}
                  placeholder={
                    medicalCase.hospitalType === 'private'
                      ? (copy.privateExample[language])
                      : (copy.publicExample[language])
                  }
                  className={`w-full h-11 min-h-11 py-2.5 px-3.5 pr-10 rounded-lg border text-base sm:text-sm transition-colors focus:outline-hidden ${
                    isFieldInvalid('hospitalName')
                      ? 'border-red-500 focus:ring-2 focus:ring-red-400 bg-red-50/20 text-red-950 placeholder-red-300'
                      : 'border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-500 bg-white'
                  }`}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                  <Building className="w-4 h-4" aria-hidden="true" />
                </div>
              </div>

              {/* Autocomplete Suggestions Dropdown */}
              {isHospitalDropdownOpen && hospitalSuggestions.length > 0 && (
                <div
                  id="hospital-suggestions-list"
                  role="listbox"
                  aria-label={copy.directory[language]}
                  className="absolute z-30 left-0 right-0 top-full mt-1.5 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden divide-y divide-slate-100 max-h-72 overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-150"
                >
                  <div className="px-3.5 py-1.5 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                    <span>160+ {copy.directory[language]}</span>
                    <span className="text-blue-900 font-semibold">{hospitalSuggestions.length}{copy.found[language]}</span>
                  </div>
                  {hospitalSuggestions.map((center, index) => (
                    <button
                      key={center.id}
                      id={`hospital-option-${index}`}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={index === activeHospitalIndex}
                      onPointerDown={(e) => e.preventDefault()}
                      onClick={() => handleSelectHospitalCenter(center)}
                      className={`w-full text-left p-3 transition-colors flex items-start justify-between gap-3 group cursor-pointer ${
                        index === activeHospitalIndex ? 'bg-blue-50/90' : 'hover:bg-blue-50/80'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-blue-900 flex items-center gap-1.5">
                          <Building className="w-3.5 h-3.5 text-blue-900 shrink-0" aria-hidden="true" />
                          <span className="truncate">{center.hospitalName}</span>
                        </div>
                        <p className="text-xs text-slate-500 truncate pl-5">
                          {center.address} • {center.provinceOrCity}
                        </p>
                      </div>
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        <span className="px-2 py-0.5 rounded-lg text-xs font-bold bg-blue-50 text-blue-900 border border-blue-200">
                          {copy.desk[language]}
                        </span>
                        <span className="text-xs text-slate-600">
                          {center.hospitalType.includes('LGU') ? copy.publicLguBadge[language] : copy.publicDohBadge[language]}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {isFieldInvalid('hospitalName') && (
                <p id="hospital-name-error" className="text-xs text-red-600 mt-1 font-semibold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.hospitalName}</span>
                </p>
              )}

              {/* Active Malasakit Facility Indicator (Public Only) */}
              {medicalCase.hospitalType !== 'private' && medicalCase.hasMalasakitCenter && medicalCase.hospitalName && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-800 font-semibold bg-emerald-50 px-2.5 py-1.5 rounded-lg border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>
                    {`${copy.activeCenter[language]}${medicalCase.hospitalCity ? ` (${medicalCase.hospitalCity})` : ''}.`}
                  </span>
                </div>
              )}
            </div>

            {/* Financials & Deduction Calculator */}
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {copy.billBreakdown[language]}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 font-normal">
                    {copy.deductionsHint[language]}
                  </p>
                </div>
                <button
                  id="btn-auto-compute"
                  type="button"
                  onClick={handleAutoCompute}
                  className="min-h-[44px] h-11 px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors shrink-0 focus-ring"
                >
                  <Zap className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>{copy.autoCalculate[language]}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="total-bill"
                    className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-1.5"
                  >
                    {t.totalBill} {hospitalFieldMarker}
                  </label>
                  <input
                    id="total-bill"
                    name="totalHospitalBill"
                    type="number"
                    autoComplete="off"
                    inputMode="numeric"
                    min="0"
                    aria-required={requiresHospitalDetails}
                    aria-invalid={isFieldInvalid('totalHospitalBill')}
                    aria-describedby={isFieldInvalid('totalHospitalBill') ? 'total-bill-error' : undefined}
                    value={medicalCase.totalHospitalBill || ''}
                    onChange={(e) => {
                      const totalVal = Number(e.target.value) || 0;
                      handleBillChange(
                        totalVal,
                        medicalCase.philhealthDeduction,
                        medicalCase.seniorPwdDiscount
                      );
                      if (totalVal > 0) {
                        clearFieldError('totalHospitalBill');
                      }
                    }}
                    onBlur={() => setTouched((prev) => ({ ...prev, totalHospitalBill: true }))}
                    placeholder="₱ 80,000"
                    className={`w-full h-11 min-h-11 py-2.5 px-3.5 rounded-lg border text-base sm:text-sm font-bold transition-colors focus:outline-hidden ${
                      isFieldInvalid('totalHospitalBill')
                        ? 'border-red-500 focus:ring-2 focus:ring-red-400 bg-red-50/20 text-red-950 placeholder-red-300'
                        : 'border-slate-300 text-slate-900 focus:ring-2 focus:ring-blue-500 bg-white'
                    }`}
                  />
                  {isFieldInvalid('totalHospitalBill') && (
                    <p id="total-bill-error" className="text-xs text-red-600 mt-1 font-semibold flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.totalHospitalBill}</span>
                    </p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="philhealth-deduction"
                    className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-1.5"
                  >
                    {t.philhealthDeduction}
                  </label>
                  <input
                    id="philhealth-deduction"
                    name="philhealthDeduction"
                    type="number"
                    autoComplete="off"
                    inputMode="numeric"
                    min="0"
                    value={medicalCase.philhealthDeduction || ''}
                    onChange={(e) => {
                      const philhealth = Number(e.target.value) || 0;
                      const net = Math.max(0, Math.round((medicalCase.totalHospitalBill - philhealth - medicalCase.seniorPwdDiscount) * 100) / 100);
                      setAutoCalculationState(null);
                      onUpdateMedicalCase({
                        ...medicalCase,
                        philhealthDeduction: philhealth,
                        netRemainingBalance: net,
                        isAutoCalculated: false,
                        philhealthDeductionUnconfirmed: false,
                        philhealthMatchedCondition: undefined,
                      });
                    }}
                    placeholder="₱ 18,000"
                    className="w-full h-11 min-h-11 py-2.5 px-3.5 rounded-lg border border-slate-300 text-base sm:text-sm font-bold text-emerald-800 focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-white"
                  />
                </div>
                <div>
                  <label
                    htmlFor="senior-pwd-discount"
                    className="text-xs font-bold uppercase tracking-wider text-slate-700 block mb-1.5"
                  >
                    {t.seniorPwdDeduction}
                  </label>
                  <input
                    id="senior-pwd-discount"
                    name="seniorPwdDiscount"
                    type="number"
                    autoComplete="off"
                    inputMode="numeric"
                    min="0"
                    value={medicalCase.seniorPwdDiscount || ''}
                    onChange={(e) =>
                      handleBillChange(
                        medicalCase.totalHospitalBill,
                        medicalCase.philhealthDeduction,
                        Number(e.target.value) || 0
                      )
                    }
                    placeholder="₱ 0"
                    className="w-full h-11 min-h-11 py-2.5 px-3.5 rounded-lg border border-slate-300 text-base sm:text-sm font-bold text-emerald-800 focus:ring-2 focus:ring-blue-500 focus:outline-hidden bg-white"
                  />
                </div>
              </div>

              {/* Net Result Bar */}
              <div id="net-remaining-balance" aria-live="polite" aria-atomic="true" className="flex items-center justify-between p-4 rounded-xl bg-slate-900 text-white mt-2 shadow-xs">
                <span className="text-sm font-bold text-slate-200">{t.netRemaining}:</span>
                <span id="net-remaining-amount" className="tabular-nums text-xl font-bold text-amber-300">
                  ₱ {Number.isInteger(medicalCase.netRemainingBalance)
                    ? medicalCase.netRemainingBalance.toLocaleString('en-PH')
                    : medicalCase.netRemainingBalance.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              {savedPhilHealthNeedsBillCheck(medicalCase) && (
                <p className="text-xs leading-relaxed text-slate-600">{PHILHEALTH_BILL_CHECK_NOTE}</p>
              )}

              {(liveRateMatch.caseRate && liveRateMatch.isEstimated) && (
                <p className="text-xs leading-relaxed text-slate-700">
                  {copy.caseRate[language]} ({liveRateMatch.matchedName}): planning figure ₱{liveRateMatch.rate.toLocaleString('en-PH')}. {copy.planningNote[language]}
                </p>
              )}
              {showMaternityGuide && (
                <div className="p-3 rounded-lg bg-white border border-[#E2DFD6] space-y-1 text-xs leading-relaxed text-slate-700">
                  <p>{MATERNITY_CODE_GUIDE_NOTE}</p>
                  <ul>
                    {HOSPITAL_MATERNITY_CODE_GUIDE.map((item) => (
                      <li key={item.code}>{item.code}: ₱{item.rate.toLocaleString('en-PH')} ({item.setting})</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Transparent Statutory Breakdown Card */}
              {showBreakdownCard && (
                <div className="p-4 sm:p-5 rounded-xl bg-stone-50 border border-[#E2DFD6] space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-blue-900" />
                      <span>
                        {copy.deductionsHeading[language]}
                      </span>
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 text-xs font-bold">
                      RA 9994 / RA 10754 / PhilHealth ACR
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {/* If Senior/PWD applied */}
                    {isSeniorPwdActive && (
                      <div className="p-3 rounded-lg bg-white border border-[#E2DFD6] space-y-1">
                        <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-slate-900">
                          <span className="flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                            <span>{copy.mandatedRelief[language]}</span>
                          </span>
                          <span className="tabular-nums text-emerald-700 font-bold shrink-0">
                            -₱{medicalCase.seniorPwdDiscount.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed font-normal pl-5">
                          {medicalCase.hospitalType === 'private'
                            ? `${copy.vatExemption[language]} (₱${vatRemoved.toLocaleString()}) + ${copy.seniorPwdDiscount[language]} (₱${discountAmount.toLocaleString()})`
                            : copy.publicDiscount[language]}
                        </p>
                      </div>
                    )}

                    {/* If PhilHealth applied */}
                    {isPhilHealthActive && (
                      <div className="p-3 rounded-lg bg-white border border-[#E2DFD6] space-y-1 text-xs sm:text-sm font-bold text-slate-900">
                        <div className="flex items-center justify-between">
                          <span className="truncate pr-2 flex items-center gap-1.5">
                            <HeartPulse className="w-4 h-4 text-blue-900 shrink-0" />
                            <span>{copy.caseRate[language]} ({matchedCondition}):</span>
                          </span>
                          <span className="tabular-nums text-emerald-700 font-bold shrink-0">
                            -₱{medicalCase.philhealthDeduction.toLocaleString()}
                          </span>
                        </div>
                        {savedPhilHealthNeedsBillCheck(medicalCase) && (
                          <p className="text-xs font-normal leading-relaxed text-slate-600">{PHILHEALTH_BILL_CHECK_NOTE}</p>
                        )}
                      </div>
                    )}
                    {/* If in DOH hospital (public_doh) and patient is Senior/PWD or indigent */}
                    {isNbbEligible && (
                      <div className="p-3 rounded-lg bg-emerald-50/80 border border-emerald-200 text-emerald-950 text-xs font-semibold leading-relaxed flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                        <span>{t.nbbExplanation}</span>
                      </div>
                    )}
                  </div>

                  {/* Reassurance note */}
                  <p className="text-xs text-slate-500 font-normal pt-1 border-t border-slate-200">
                    {copy.manualHint[language]}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Empathetic Error Banner if Validation Fails */}
          {bannerError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm font-semibold flex items-center gap-3 animate-in fade-in"
            >
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <span className="flex-1">{bannerError}</span>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => {
                navigateToStep(1);
                setBannerError(null);
              }}
              className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring press-feedback"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{copy.back[language]}</span>
            </button>
            <button
              type="submit"
              className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring press-feedback"
            >
              <span>
                {copy.roadmap[language]}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

  );
}
