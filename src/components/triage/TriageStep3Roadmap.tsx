import { PrintablePacketCallout } from '@/components/shared/CivicStepCards';
import { PlainLanguageGlossaryCard, QuickStartActionCard } from '@/components/shared/PlainLanguageGuide';
import React, { useState, useEffect } from 'react';

import { ArrowRight, ArrowLeft, AlertCircle, Building, Building2, Clock, ShieldCheck, ChevronRight, Printer, Copy, Check, ExternalLink, HeartHandshake, Ambulance, FileText, Phone, MapPin, Layers, Landmark, Search } from 'lucide-react';
import { ShareChecklistCard } from '@/components/shared/ShareChecklistCard';
import { buildMedicalShareText, projectMedicalShareInput } from '@/lib/shareChecklist';
import { buildBurialShareText, shouldShowBurialGuide } from '@/lib/medicalEmergencyGuides';
import type { MedicalPrintableForm } from '@/components/PrintFormsView';
import { PatientProfile, RepresentativeProfile, MedicalCase, EmergencyCategory, DocumentType, StoredDocument, ApplicationRecord } from '@/types/assistance';
import { TriageResult } from '@/lib/triageEngine';
import { Language, translations } from '@/lib/i18n';

import { getRelationshipLabel, RELATIONSHIP_OPTIONS } from './TriageStep1Patient';
import { transferPlaybookCopy, transferReferralHospitals } from './TriageAssistantModals';
import { GLCooldownTrackerCard } from './GLCooldownTrackerCard';
import { TreatmentQuotaTrackerCard } from './TreatmentQuotaTrackerCard';
import { GenericPrescriptionGuideCard } from './GenericPrescriptionGuideCard';
import { MedicalEmergencyGuidesCard } from './MedicalEmergencyGuidesCard';
import { CrossPillarBridgeCard } from '../shared/CrossPillarBridgeCard';

import { MALASAKIT_CENTERS_DIRECTORY } from '@/lib/data/malasakitCenters';
import { parseDialableNumber } from '@/lib/phoneUtils';
import { DOCUMENT_SLOTS } from '@/lib/documentVault';

import { amountThenBillCheck, PHILHEALTH_BILL_CHECK_NOTE, savedPhilHealthNeedsBillCheck } from '@/lib/billingCalculator';
import { dialysisSessionKind, matchPhilHealthZBenefit, peritonealDialysisPackage, REVISED_Z_PACKAGE_IDS, zPackageAdvisoryText } from '@/lib/data/philhealthRates';
import { CANCER_ASSISTANCE_FUND, getCancerAssistanceFundSitesForLocation } from '@/lib/data/cancerAssistanceFund';

// The triage engine provides Taglish and English program advice.
const engineCopy: Record<Language, 'tl' | 'en'> = {
  taglish: 'tl', cebuano: 'en', hil: 'en', war: 'en', ilocano: 'en', en: 'en',
};

const regionalDocuments: Partial<Record<DocumentType, Partial<Record<Language, readonly [label: string, helper: string]>>>> = {
  clinical_abstract: {
    cebuano: ['Clinical Abstract / Sertipiko Medikal', 'Hangyoa ang doktor nga nagpahigayon sa pagtambal nga mopirma ug mobutang sa petsa.'],
    hil: ['Clinical Abstract / Sertipiko Medikal', 'Pangabaya ang doktor nga naga-atipan nga magpirma kag magbutang sang petsa.'],
    war: ["Clinical Abstract / Sertipiko Medikal", "Hangyoa an doktor nga nag-aataman nga pirmahan ngan butangan hin petsa."],
    ilocano: ['Clinical Abstract / Sertipiko Medikal', 'Kiddawen iti mangag-agas a doktor ti pirma ken petsa.'],
  },
  statement_of_account: {
    cebuano: ['Statement of Account / Kasamtangang Bayranan', 'Pangayo og pinakabag-ong kopya sa billing office.'],
    hil: ['Statement of Account / Balayran Subong', 'Mangayo sang bag-o nga kopya sa billing office.'],
    war: ["Statement of Account / Presente nga Bayranon", "Pangaro hin pinakabag-o nga kopya ha billing office."],
    ilocano: ['Statement of Account / Agdama a Bayadan', 'Agkiddaw iti kabarbaro a kopia iti billing office.'],
  },
  barangay_indigency: {
    cebuano: ['Barangay Certificate of Indigency', 'Pangayo niini sa barangay kon gikinahanglan sa programa.'],
    hil: ['Barangay Certificate of Indigency', 'Mangayo sini sa barangay kon ginapangayo sang programa.'],
    war: ["Barangay Certificate of Indigency", "Pangaro hini ha barangay kon ginpapangaro han programa."],
    ilocano: ['Barangay Certificate of Indigency', 'Kiddawen iti barangay no kiddawen ti programa.'],
  },
  patient_valid_id: {
    cebuano: ['Balidong ID sa Gobyerno sa Aplikante', 'Gamita ang klarong hulagway sa balido pang ID sa gobyerno.'],
    hil: ['Balido nga ID sang Gobyerno sang Aplikante', 'Gamita ang maathag nga litrato sang balido pa nga ID sang gobyerno.'],
    war: ["Balido nga ID han Gobyerno han Aplikante", "Gamita an matin-aw nga retrato hin balido pa nga ID han gobyerno."],
    ilocano: ['Balido nga ID ti Gobierno ti Agaplikar', 'Usaren ti nalawag a ladawan ti balido pay nga ID ti gobierno.'],
  },
  representative_valid_id: {
    cebuano: ['Balidong ID sa Gobyerno sa Representante', 'Idugang kini kon laing tawo ang moaplay alang sa aplikante.'],
    hil: ['Balido nga ID sang Gobyerno sang Representante', 'Idugang ini kon iban nga tawo ang maga-asikaso para sa aplikante.'],
    war: ["Balido nga ID han Gobyerno han Representante", "Idugang ini kon iba nga tawo an mag-aasikaso para ha aplikante."],
    ilocano: ['Balido nga ID ti Gobierno ti Mangibagi', 'Inayon daytoy no sabali a tao ti agaplikar para iti aplikante.'],
  },
  authorization_letter: {
    cebuano: ['Sulat sa Pagtugot (Authorization Letter)', 'Gamita ang pinirmahang sulat kon adunay representante.'],
    hil: ['Sulat sang Pagtugot (Authorization Letter)', 'Gamita ang ginpirmahan nga sulat kon may representante.'],
    war: ["Surat han Pagtugot (Authorization Letter)", "Gamita an pinirmahan nga surat kon may representante nga mag-aaplay."],
    ilocano: ['Surat ti Pammalubos (Authorization Letter)', 'Usaren ti napirmaan a surat no adda mangibagi.'],
  },
  proof_of_relationship: {
    cebuano: ['Pamatuod sa Relasyon', 'Pananglitan, sertipiko sa pagkatawo o kasal gikan sa PSA.'],
    hil: ['Pamatuod sang Relasyon', 'Halimbawa, sertipiko sang pagkatawo ukon kasal halin sa PSA.'],
    war: ["Pamatuod han Relasyon", "Pananglitan, sertipiko han pagkatawo o kasal tikang ha PSA."],
    ilocano: ['Pammaneknek ti Pannakaikayamet', 'Kas pagarigan, sertipiko ti pannakayanak wenno kasar manipud iti PSA.'],
  },
  social_case_study: {
    cebuano: ['Social Case Study Report', 'Pangayo niini sa social worker sa ospital o sa LGU kon gikinahanglan.'],
    hil: ['Social Case Study Report', 'Mangayo sini sa social worker sang ospital ukon LGU kon kinahanglanon.'],
    war: ["Social Case Study Report", "Pangaro hini ha social worker han ospital o ha LGU kon kinahanglan."],
    ilocano: ['Social Case Study Report', 'Kiddawen iti social worker ti ospital wenno LGU no masapul.'],
  },
  doctor_prescription: {
    cebuano: ['Reseta sa Doktor', 'Siguroa nga mabasa ang ngalan sa tambal, petsa, ug doktor nga nagreseta.'],
    hil: ['Reseta sang Doktor', 'Siguruha nga mabasa ang ngalan sang bulong, petsa, kag doktor nga nagreseta.'],
    war: ["Reseta han Doktor", "Siguroha nga mababasa an ngaran han bulong, an petsa, ngan an ngaran han doktor nga nagreseta."],
    ilocano: ['Reseta ti Doktor', 'Siguraduen a mabasa ti nagan ti agas, petsa, ken doktor a nagreseta.'],
  },
  death_certificate: {
    cebuano: ['Sertipiko sa Kamatayon', 'Idugang lamang kon gikinahanglan sa aplikasyon.'],
    hil: ['Sertipiko sang Kamatayon', 'Idugang lamang kon kinahanglanon sa aplikasyon.'],
    war: ["Sertipiko han Kamatayon", "Idugang la ini kon kinahanglan ha aplikasyon."],
    ilocano: ['Sertipiko ti Ipapatay', 'Inayon laeng no masapul iti aplikasion.'],
  },
};

const copy = {
  cancerMatched: {
    taglish: "Ipa-confirm sa contracted hospital ang eligibility at pre-authorization. Hindi cash grant ang package.",
    cebuano: "Ipakumpirma sa ospital nga may kontrata kon kwalipikado ka ug unsay gikinahanglan nga pre-authorization. Dili kini tabang nga ihatag isip kuwarta.",
    hil: "Ipakumpirma sa ospital nga may kontrata kon kwalipikado ka kag kon ano ang kinahanglan nga pre-authorization. Indi ini bulig nga ginahatag bilang kuwarta.",
    war: "Ipakumpirma ha ospital nga may kontrata kon kwalipikado kamo ngan kon ano nga permiso an kinahanglan daan. An package diri iginhahatag sugad nga kwarta.",
    ilocano: "Ipakumpirma iti ospital nga addaan kontrata ti kualipikasion ken pre-authorization. Saan a tulong a kuarta daytoy a package.",
    en: "Ask a contracted hospital to confirm eligibility and pre-authorization. This is not a cash grant.",
  },
  cancerUnmatched: {
    taglish: "May Z Benefit packages para sa ilang cancer. Ipa-check sa treating team ang diagnosis, stage, contracted provider, at pre-authorization.",
    cebuano: "Adunay Z Benefit package para sa pipila ka matang sa kanser. Ipasusi sa mga nag-atiman ang diagnosis, yugto sa sakit, ospital nga may kontrata, ug pre-authorization.",
    hil: "May Z Benefit package para sa pila ka klase sang kanser. Ipausisa sa naga-atipan nga team ang diagnosis, yugto sang balatian, ospital nga may kontrata, kag pre-authorization.",
    war: "May mga Z Benefit package an PhilHealth para ha pipira nga klase hin kanser. Ipasusi ha grupo nga nag-aataman an diagnosis, yugto han sakit, ospital nga may kontrata, ngan permiso nga kinahanglan daan.",
    ilocano: "Adda Z Benefit package para iti sumagmamano a kita ti kanser. Ipasukimat iti mangag-agas a team ti diagnosis, tukad ti sakit, ospital nga addaan kontrata, ken pre-authorization.",
    en: "PhilHealth has Z Benefit packages for selected cancers. Ask the treating team to check the diagnosis, stage, contracted provider, and pre-authorization.",
  },
  caf: {
    taglish: "para sa eligible na serbisyo. Ina-assess ito ng access site at nakadepende sa rules at pondong available.",
    cebuano: "para sa mga serbisyong sakop. Susihon sa access site ang hangyo sumala sa mga lagda ug sa anaa nga pondo.",
    hil: "para sa mga serbisyo nga sakop. Usisaon sang access site ang pangabay suno sa mga patakaran kag sa pondo nga yara.",
    war: "para ha mga serbisyo nga sakop. Sususihon han access site an tagsa nga hangyo sumala han mga patakaran ngan pondo nga aada.",
    ilocano: "para kadagiti masakupan a serbisio. Sukimaten ti access site ti tunggal kiddaw sigun kadagiti pagannurotan ken magun-od a pondo.",
    en: "for eligible services. An access site assesses each request under program rules and available funds.",
  },
  regionalSites: {
    taglish: 'Mga pangalan para sa rehiyon, hindi kumpirmadong kasalukuyan:',
    cebuano: "Mga ngalan para sa rehiyon, dili pa kumpirmado nga kasamtangan:",
    hil: "Mga ngalan para sa rehiyon, wala pa nakumpirma nga subong:",
    war: "Mga ngaran para ha rehiyon, diri pa nakumpirma nga yana:",
    ilocano: "Dagiti nagan para iti rehion, saan pay a napasingkedan a agdama:",
    en: 'Names kept for your region, not confirmed as current:',
  },
  dohLocator: {
    taglish: 'Buksan ang 2025 access-site list',
    cebuano: "Ablihi ang 2025 access-site list",
    hil: "Buksa ang 2025 access-site list",
    war: "Abrihi an 2025 access-site list",
    ilocano: "Lukatan ti 2025 access-site list",
    en: 'Open the 2025 access-site list',
  },
  noCafSites: {
    taglish: 'Walang site sa napiling rehiyon sa 2025 access-site list. Dating sanggunian iyon. Magtanong sa DOH o sa ospital para sa pinakamalapit na kasalukuyang desk.',
    cebuano: "Walay site nga nakalista para niining rehiyon sa 2025 access-site list. Dating reperensya kana. Pangutan-a ang DOH o ang ospital alang sa labing duol nga kasamtangang desk.",
    hil: "Wala sing site nga narekord para sa sini nga rehiyon sa 2025 access-site list. Dating reperensya ini. Pamangkuta ang DOH ukon ang ospital para sa pinakamalapit nga subong nga desk.",
    war: "Waray pasilidad nga nakalista para hini nga rehiyon ha 2025 access-site list. Daan nga reperensya ito. Pakianhi an DOH o an ospital para han pinakahirani nga yana nga desk.",
    ilocano: "Awan ti nailista a site iti daytoy a rehion iti 2025 access-site list. Daan a reperensia dayta. Saludsoden ti DOH wenno ti ospital ti kaasitgan nga agdama a desk.",
    en: 'No site is listed for this region in the 2025 access-site list. That list is a dated reference. Ask DOH or the hospital for the nearest current desk.',
  },
  dialysisBenefits: {
    taglish: 'PhilHealth Dialysis Benefits',
    cebuano: "Mga Benepisyo sa PhilHealth para sa Dialysis",
    hil: "Mga Benepisyo sang PhilHealth para sa Dialysis",
    war: "Mga Benepisyo han PhilHealth para ha Dialysis",
    ilocano: "Dagiti Benepisio ti PhilHealth para iti Dialysis",
    en: 'PhilHealth Dialysis Benefits',
  },
  pdVariable: {
    taglish: "Nag-iiba ang peritoneal dialysis package ayon sa edad at daily bag regimen.",
    cebuano: "Magkalahi ang package sa peritoneal dialysis depende sa edad ug sa iskedyul sa paggamit og bag kada adlaw.",
    hil: "Nagkalain ang package sang peritoneal dialysis suno sa edad kag sa iskedyul sang paggamit sang bag kada adlaw.",
    war: "An kantidad han package para ha peritoneal dialysis nadepende ha edad ngan ha klase ngan kadamuon han mga bag nga ginagamit kada adlaw.",
    ilocano: "Agduduma ti package ti peritoneal dialysis sigun iti tawen ken iti inaldaw nga iskediul ti bag.",
    en: "Peritoneal dialysis package rates vary by age and daily bag regimen.",
  },
  pdRate: {
    taglish: "Ipa-confirm sa accredited provider ang rate.",
    cebuano: "Ipakumpirma ang kantidad sa akreditadong provider.",
    hil: "Ipakumpirma ang kantidad sa akreditado nga provider.",
    war: "Ipakumpirma an kantidad ha akreditado nga pasilidad.",
    ilocano: "Ipakumpirma ti gatad iti akreditado a provider.",
    en: "Ask an accredited provider to confirm the rate.",
  },
  pdItems: {
    taglish: "Ipa-itemize ang anumang hindi sakop.",
    cebuano: "Pangayo og detalyadong lista sa wala masakop.",
    hil: "Mangayo sang detalyado nga listahan sang wala nasakop.",
    war: "Pangaro hin detalyado nga lista han mga butang nga diri sakop.",
    ilocano: "Agkiddaw iti detalyado a lista dagiti saan a masakupan.",
    en: "Request an itemized list of any uncovered items.",
  },
  hemodialysis: {
    taglish: '₱6,350 bawat hemodialysis session. Ang Circular 2024-0023 ay nagtatakda ng 156 sessions sa isang taon para sa adjusted hemodialysis package. Itanong sa dialysis unit kung iyon ang package at kung aling supply ang kasama.',
    cebuano: "₱6,350 matag sesyon sa hemodialysis. Ang Circular 2024-0023 nagtakda og 156 sessions sa usa ka tuig para sa adjusted hemodialysis package. Ipakumpirma sa dialysis unit kon mao ba kini ang package ug unsang mga suplay ang apil.",
    hil: "₱6,350 kada sesyon sang hemodialysis. Ang Circular 2024-0023 nagtakda sang 156 sessions sa isa ka tuig para sa adjusted hemodialysis package. Ipakumpirma sa dialysis unit kon amo ini ang package kag kon ano nga mga suplay ang nalakip.",
    war: "₱6,350 kada sesyon han hemodialysis. An Circular 2024-0023 nagtatakda hin 156 sessions ha usa ka tuig para han adjusted hemodialysis package. Pakianhi an dialysis unit kon ini ba an package ngan kon ano nga mga suplay an sakop.",
    ilocano: "₱6,350 iti tunggal sesion ti hemodialysis. Ti Circular 2024-0023 ket agtakda ti 156 a sesion iti maysa a tawen para iti adjusted hemodialysis package. Saludsoden ti dialysis unit no dayta ti package ken no ania a suplay ti nairaman.",
    en: '₱6,350 per hemodialysis session. Circular 2024-0023 sets 156 sessions a year for the adjusted hemodialysis package. Ask the dialysis unit whether that package applies and which supplies are included.',
  },
  dialysisSupplies: {
    taglish: 'Ipa-check kung may dokumentadong kakulangan sa EPO, dialyzer, iron sucrose, o iba pang reseta. Itanong sa Malasakit, PCSO, o DSWD kung may tulong para rito.',
    cebuano: "Ipasusi kon may giresetang EPO, dialyzer, iron sucrose, o ubang suplay nga wala masakop. Pangutan-a ang Malasakit, PCSO, o DSWD kon may tabang para sa kulang.",
    hil: "Ipausisa kon may ginreseta nga EPO, dialyzer, iron sucrose, ukon iban pa nga suplay nga wala nasakop. Pamangkuta ang Malasakit, PCSO, ukon DSWD kon may bulig para sa kulang.",
    war: "Pakianhi kon may nabilin nga bayranon para ha ginireseta nga EPO, dialyzer, iron sucrose, o iba nga suplay. Ipapakita an rekord han bayranon ngan pakianhi an Malasakit, PCSO, o DSWD kon may bulig para hito.",
    ilocano: "Ipasukimat no adda nareseta nga EPO, dialyzer, iron sucrose, wenno dadduma a suplay a saan a nasakupan. Saludsoden iti Malasakit, PCSO, wenno DSWD no adda tulong para iti kurang.",
    en: 'Ask whether prescribed EPO, dialyzer, iron sucrose, or other items leave a documented gap. Ask Malasakit, PCSO, or DSWD about help for the uncovered amount.',
  },
  testQuotations: {
    taglish: 'Outpatient test quotation',
    cebuano: "Mga Presyo sa Eksaminasyon sa Outpatient",
    hil: "Mga Presyo sang Eksaminasyon sa Outpatient",
    war: "Mga Sinurat nga Presyo han Eksaminasyon para ha Outpatient",
    ilocano: "Dagiti Presio ti Eksamen iti Outpatient",
    en: 'Outpatient test quotations',
  },
  testQuoteHint: {
    taglish: 'Para sa mamahaling outpatient CT, MRI, PET scan, o laboratory, itanong muna kung kailangan ng assistance office ang tatlong kasalukuyang written quotation. Nag-iiba ang checklist kada ahensya.',
    cebuano: "Para sa mahal nga outpatient CT, MRI, PET, o laboratory test, pangutan-a daan ang opisina sa tabang kon gikinahanglan ang tulo ka bag-ong sinulat nga presyo. Magkalahi ang listahan sa matag ahensiya.",
    hil: "Para sa mahal nga outpatient CT, MRI, PET, ukon laboratory test, pamangkuta anay ang opisina sang bulig kon kinahanglan ang tatlo ka bag-o nga sinulat nga presyo. Nagkalain ang listahan kada ahensya.",
    war: "Para ha mahal nga CT, MRI, PET, o mga eksaminasyon ha laboratoryo para ha outpatient, pakianhi an opisina han bulig kon kinahanglan hin tulo nga bag-o nga sinurat nga presyo. Magkadirudilain an mga dokumento nga ginpapangaro han mga ahensya.",
    ilocano: "Para iti nangina nga outpatient CT, MRI, PET, wenno eksamen iti laboratorio, saludsoden pay ti opisina ti tulong no masapul ti tallo a kabarbaro a naisurat a presio. Agduduma ti listaan iti tunggal ahensia.",
    en: 'For high-cost outpatient CT, MRI, PET, or laboratory tests, ask the assistance office whether it requires three current written quotations. Checklists vary by agency.',
  },
  funeralTitle: {
    taglish: 'Tulong sa Libing (SSS / GSIS / ECC Funeral Aid)',
    cebuano: "Tabang sa Lubong (SSS / GSIS / ECC)",
    hil: "Bulig sa Lubong (SSS / GSIS / ECC)",
    war: "Bulig ha Paglubong (SSS / GSIS / ECC)",
    ilocano: "Tulong iti Ponpon (SSS / GSIS / ECC)",
    en: 'Funeral assistance (SSS / GSIS / ECC)',
  },
  funeralSummary: {
    taglish: 'Suriin ang posibleng funeral claim ng miyembro o pensioner. Ang ECC benefit ay para lamang sa compensable na work-related death; ahensya ang magpapatunay ng claim.',
    cebuano: "Susiha ang posibleng funeral claim sa miyembro o pensiyonado. Ang ECC para lamang sa kamatayong may kalabotan sa trabaho ug sakop sa programa. Ang ahensiya mokumpirma sa claim.",
    hil: "Usisaa ang posible nga funeral claim sang miembro ukon pensyonado. Ang ECC para lamang sa kamatayon nga may kaangtanan sa obra kag sakop sang programa. Ang ahensya ang makumpirma sang claim.",
    war: "Usisaha an posible nga benepisyo ha paglubong hin miyembro o pensyonado. Para ha bulig han ECC, kinahanglan nga sakop han programa an kamatayon nga may kalabotan ha trabaho. An ahensya an makumpirma han tagsa nga aplikasyon.",
    ilocano: "Sukimaten ti posible a funeral claim ti miembro wenno pensionado. Ti ECC ket para laeng iti pannakatay a mainaig iti trabaho ken masakupan ti programa. Ti ahensia ti mangkumpirma iti claim.",
    en: 'Review possible funeral claims for a member or pensioner. ECC funeral assistance requires a compensable work-related death; agencies confirm each claim.',
  },
  funeralBenefit: {
    taglish: 'SSS: ₱20k-₱60k kung may 36+ hulog; hiwalay na EC: ₱30k kung compensable',
    cebuano: "SSS: ₱20k-₱60k kon may 36 o labaw pang kontribusyon. Bulag nga EC: ₱30k kon sakop.",
    hil: "SSS: ₱20k-₱60k kon may 36 ukon sobra pa nga kontribusyon. Separado nga EC: ₱30k kon sakop.",
    war: "SSS: ₱20k-₱60k kon may 36 o sobra pa nga kontribusyon. Separado an EC: ₱30k kon sakop.",
    ilocano: "SSS: ₱20k-₱60k no adda 36 wenno ad-adu a kontribusion. Naisina nga EC: ₱30k no masakupan.",
    en: 'SSS: ₱20k-₱60k with 36+ contributions; separate EC: ₱30k if compensable',
  },
  sicknessTitle: {
    taglish: 'SSS Sickness Benefit at ECC Medical Reimbursement',
    cebuano: "Benepisyo sa Sakit sa SSS ug Pag-uli sa Gigasto sa ECC",
    hil: "Benepisyo sa Balatian sang SSS kag Pagbalik sang Nagasto sa ECC",
    war: "Benepisyo han SSS ha Sakit ngan Bayad-balik Medikal han EC",
    ilocano: "Benepisio iti Sakit ti SSS ken Panangisubli ti Nagastos ti ECC",
    en: 'SSS sickness benefit and EC medical reimbursement',
  },
  sicknessSummary: {
    taglish: 'Kung hindi makapagtrabaho dahil sa pagkakasakit o injury, maaaring magtanong tungkol sa SSS sickness claim. Ang EC reimbursement ay para sa kwalipikadong work-related na kaso at aprubadong gastos.',
    cebuano: "Kon dili makatrabaho tungod sa sakit o kadaot, pangutana bahin sa SSS sickness claim. Ang EC makauli sa aprubadong medikal nga gasto kon kwalipikado ug may kalabotan sa trabaho.",
    hil: "Kon indi makaobra tungod sa balatian ukon pilas, mamangkot parte sa SSS sickness claim. Ang EC nagabalik sang aprubado nga gasto kon kwalipikado kag may kaangtanan sa obra.",
    war: "Kon diri makatrabaho tungod hin sakit o kadaot, pakiana parte han benepisyo han SSS ha sakit. An EC nagbabayad balik han aprubado nga gastos ha mga kwalipikado nga kaso nga may kalabotan ha trabaho.",
    ilocano: "No saan a makapagtrabaho gapu iti sakit wenno dunor, saludsoden ti SSS sickness claim. Maisubli ti EC dagiti napalubosan a gastos no kualipikado ken mainaig iti trabaho.",
    en: 'If illness or injury prevents work, ask about an SSS sickness claim. EC medical reimbursement applies to qualifying work-related cases and approved expenses.',
  },
  sicknessBenefit: {
    taglish: 'Hanggang 120 araw sa isang taon sa SSS; may qualifying rules',
    cebuano: "Hangtod 120 ka adlaw sa usa ka tuig sumala sa mga lagda sa SSS",
    hil: "Tubtob 120 ka adlaw sa isa ka tuig suno sa mga patakaran sang SSS",
    war: "Tubtob 120 ka adlaw kada tuig sumala han patakaran han SSS",
    ilocano: "Agingga iti 120 nga aldaw kada tawen sigun kadagiti pagannurotan ti SSS",
    en: 'Up to 120 days per calendar year under SSS rules',
  },
  owwaSummary: {
    taglish: 'Magtanong sa OWWA Regional Welfare Office tungkol sa kasalukuyang tulong para sa kwalipikadong OFW member o dependent.',
    cebuano: "Pangutana sa OWWA Regional Welfare Office bahin sa kasamtangang tabang para sa kwalipikadong OFW nga miyembro o dependent.",
    hil: "Mamangkot sa OWWA Regional Welfare Office parte sa subong nga bulig para sa kwalipikado nga OFW nga miembro ukon dependent.",
    war: "Pakianhi an OWWA Regional Welfare Office mahitungod han presente nga bulig para ha kwalipikado nga OFW nga miyembro o dependyente.",
    ilocano: "Saludsoden iti OWWA Regional Welfare Office ti agdama a tulong para iti kualipikado nga OFW a miembro wenno dependent.",
    en: 'Ask the OWWA Regional Welfare Office about current support for a qualified OFW member or dependent.',
  },
  owwaBenefit: {
    taglish: 'Assessment, membership, at kasalukuyang patakaran ng OWWA ang susundin',
    cebuano: "Magdepende sa pagsusi, pagkamiyembro, ug kasamtangang lagda sa OWWA",
    hil: "Nagadepende sa pag-usisa, pagka-miembro, kag mga patakaran sang OWWA subong",
    war: "Nadepende ha pagsusi, pagkamiyembro, ngan presente nga mga patakaran han OWWA",
    ilocano: "Agdepende iti panagsukimat, panagmiembro, ken agdama a pagannurotan ti OWWA",
    en: 'OWWA assessment, membership, and current rules apply',
  },
  bereavedEducation: {
    taglish: 'Tulong sa Pag-aaral para sa mga Anak ng Pamilyang Nagluluksa',
    cebuano: "Tabang sa Pag-eskwela sa mga Anak sa Pamilyang Namatyan",
    hil: "Bulig sa Pag-eskwela sang mga Bata sa Pamilya nga Napatyan",
    war: "Bulig ha Pag-eskwela han mga Anak han Pamilya nga Namatyan",
    ilocano: "Tulong iti Panagadal ti Ubbing iti Pamilia a Natayan",
    en: 'Education support for children in a bereaved family',
  },
  scholarshipTitle: {
    taglish: 'Scholarship at Tuition Support para sa Pamilya',
    cebuano: "Scholarship ug Tabang sa Bayad sa Eskwela",
    hil: "Scholarship kag Bulig sa Bayad sa Eskwelahan",
    war: "Scholarship ngan Bulig ha Bayranon ha Eskwelahan",
    ilocano: "Scholarship ken Tulong iti Bayad iti Eskuela",
    en: 'Scholarships and tuition support for your family',
  },
  bereavedSummary: {
    taglish: 'Kung aktibong OWWA member ang pumanaw, itanong ang ELAP para sa kwalipikadong dependent. Maaari ring magtanong sa DSWD tungkol sa educational assistance.',
    cebuano: "Kon aktibong miyembro sa OWWA ang namatay, pangutana bahin sa ELAP para sa kwalipikadong dependent. Mahimo usab mangutana sa DSWD bahin sa tabang sa pag-eskwela.",
    hil: "Kon aktibo nga miembro sang OWWA ang namatay, mamangkot parte sa ELAP para sa kwalipikado nga dependent. Mahimo man mamangkot sa DSWD parte sa bulig sa pag-eskwela.",
    war: "Kon aktibo nga miyembro han OWWA an namatay, pakiana parte han ELAP para ha kwalipikado nga dependyente. Mahimo liwat magpakiana ha DSWD parte han bulig ha pag-eskwela.",
    ilocano: "No aktibo a miembro ti OWWA ti natay, saludsoden ti ELAP para iti kualipikado a dependent. Mabalin met a saludsoden iti DSWD ti tulong iti panagadal.",
    en: 'If the deceased was an active OWWA member, ask about ELAP for qualified dependents. DSWD educational assistance may also be worth asking about.',
  },
  scholarshipSummary: {
    taglish: 'Suriin ang CHED TES, TDP, at Free Higher Education. May eligibility, school, funding, at slot requirements.',
    cebuano: "Susiha ang CHED TES, TDP, ug Free Higher Education. Adunay mga lagda sa kwalipikasyon, eskwelahan, pondo, ug slot.",
    hil: "Usisaa ang CHED TES, TDP, kag Free Higher Education. May patakaran sa kwalipikasyon, eskwelahan, pondo, kag slot.",
    war: "Usisaha an CHED TES, TDP, ngan Free Higher Education. May mga patakaran ha kwalipikasyon, eskwelahan, pondo, ngan puwesto.",
    ilocano: "Sukimaten ti CHED TES, TDP, ken Free Higher Education. Adda pagannurotan iti kualipikasion, eskuela, pondo, ken lugar.",
    en: 'Review CHED TES, TDP, and Free Higher Education. Eligibility, school, funding, and slot rules apply.',
  },
  bereavedBenefit: {
    taglish: 'OWWA ELAP: hanggang ₱10k bawat school year para sa qualified college dependent',
    cebuano: "OWWA ELAP: hangtod ₱10k matag tuig sa klase para sa kwalipikadong dependent sa kolehiyo",
    hil: "OWWA ELAP: tubtob ₱10k kada tuig sang klase para sa kwalipikado nga dependent sa kolehiyo",
    war: "OWWA ELAP: tubtob ₱10k kada tuig han klase para ha kwalipikado nga dependyente nga nagkukolehiyo",
    ilocano: "OWWA ELAP: agingga iti ₱10k kada tawen ti pagadalan para iti kualipikado a dependent iti kolehio",
    en: 'OWWA ELAP: up to ₱10k per school year for a qualified college dependent',
  },
  scholarshipBenefit: {
    taglish: 'Posibleng tuition support o scholarship; ahensya at paaralan ang magkukumpirma',
    cebuano: "Posibleng tabang sa bayad sa eskwela o scholarship. Ang ahensiya ug eskwelahan mokumpirma kon kwalipikado.",
    hil: "Posible nga bulig sa bayad sa eskwelahan ukon scholarship. Ang ahensya kag eskwelahan makumpirma kon kwalipikado.",
    war: "Posible nga may scholarship o bulig ha bayranon ha eskwelahan. An ahensya ngan eskwelahan an makumpirma kon kwalipikado kamo.",
    ilocano: "Posible a tulong iti bayad iti eskuela wenno scholarship. Ti ahensia ken eskuela ti mangkumpirma no kualipikado.",
    en: 'Possible tuition support or scholarship; agencies and schools confirm eligibility',
  },
  edit: {
    taglish: 'Baguhin ang Datos',
    cebuano: "Usba ang Detalye",
    hil: "Bag-uha ang Detalye",
    war: "Bag-oha an mga Detalye",
    ilocano: "Baliwan ti Detalye",
    en: 'Edit Details',
  },
  infographic: {
    taglish: 'Tingnan ang Visual Infographic',
    cebuano: "Tan-awa ang Larawan sa mga Lakang",
    hil: "Tan-awa ang Laragway sang mga Tikang",
    war: "Kitaa an Lima nga Lakang",
    ilocano: "Kitaen ti Ladawan Dagiti Tukad",
    en: 'View Visual Infographic',
  },
  lguAssistant: {
    taglish: 'Buksan ang LGU & Congressional Assistant',
    cebuano: "Ablihi ang Giya sa LGU ug Kongreso",
    hil: "Buksa ang Giya sa LGU kag Kongreso",
    war: "Abrihi an Giya ha LGU ngan Kongreso",
    ilocano: "Lukatan ti Giya iti LGU ken Kongreso",
    en: 'Open LGU & Congressional Assistant',
  },
  privateRoadmap: {
    taglish: 'Private Hospital Credit & Collection Roadmap (35%–70% Bawas)',
    cebuano: "Giya sa Credit & Collection sa Pribadong Ospital (35%–70% nga Bawas)",
    hil: "Giya sa Credit & Collection sang Pribado nga Ospital (35%–70% nga Bawas)",
    war: "Giya ha Credit & Collection han Pribado nga Ospital",
    ilocano: "Giya iti Credit & Collection ti Pribado nga Ospital (35%–70% a Maikkat)",
    en: 'Private Hospital Credit & Collection Roadmap (35%–70% Reduction)',
  },
  publicRoadmap: {
    taglish: 'Ang Inyong Public Hospital Zero-Billing Roadmap',
    cebuano: "Giya sa Pagpamenos sa Bayranan sa Pampublikong Ospital",
    hil: "Giya sa Pagpanubo sang Balayran sa Pampubliko nga Ospital",
    war: "Giya ha Pag-iban han Bayranon ha Publiko nga Ospital",
    ilocano: "Giya iti Panangbassit ti Bayadan iti Publiko nga Ospital",
    en: 'Your Public Hospital Zero-Billing Roadmap',
  },
  sequenceHeading: {
    taglish: 'Mga tanong sa desk, hindi ang ayos ng estimate:',
    cebuano: "Mga pangutana sa desk, dili ang han-ay sa estimate:",
    hil: "Mga pamangkot sa desk, indi ang han-ay sang estimate:",
    war: "Mga pakiana ha desk, diri an han-ay han estimate:",
    ilocano: "Dagiti saludsod iti desk, saan a ti panagsasaruno ti estimate:",
    en: 'Desk inquiries, not the estimate order:',
  },
  philhealthSequence: {
    taglish: 'Itanong sa billing desk ang amount sa statement. Tanong ito sa desk, hindi ang ayos ng estimate.',
    cebuano: "Pangutana sa billing desk ang amount sa statement. Pangutana kini sa desk, dili ang han-ay sa estimate.",
    hil: "Pamangkuta sa billing desk ang amount sa statement. Pamangkot ini sa desk, indi ang han-ay sang estimate.",
    war: "Pakiana ha billing desk an amount ha statement. Pakiana ini ha desk, diri an han-ay han estimate.",
    ilocano: "Saludsoden ti billing desk ti amount iti statement. Saludsod daytoy iti desk, saan a ti panagsasaruno ti estimate.",
    en: 'Ask the billing desk for the amount on the statement. This is a desk inquiry, not the estimate order.',
  },
  discountSequence: {
    taglish: 'Diskwento sa doctor fee at gamot (RA 9994/10754).',
    cebuano: "Diskwento sa doktor ug tambal sumala sa RA 9994/10754.",
    hil: "Diskwento sa doktor kag bulong suno sa RA 9994/10754.",
    war: "Diskwento ha bulong ngan bayad ha doktor sumala han RA 9994/10754.",
    ilocano: "Diskuento iti doktor ken agas sigun iti RA 9994/10754.",
    en: '20% off + VAT free on medicines & MD fees.',
  },
  malasakitSequence: {
    taglish: 'In-hospital desk (DOH MAIP) para sa ward at gamot.',
    cebuano: "Desk sa ospital (DOH MAIP) para sa ward ug tambal.",
    hil: "Desk sa ospital (DOH MAIP) para sa ward kag bulong.",
    war: "Tanggapan ha ospital (DOH MAIP) para ha angay nga gastos ha ward ngan bulong.",
    ilocano: "Desk iti ospital (DOH MAIP) para iti ward ken agas.",
    en: 'In-hospital DOH MAIP desk for ward & meds.',
  },
  glSequence: {
    taglish: 'GL para sa malaking bill (₱50k+), chemo, o implants.',
    cebuano: "GL para sa dakong bayranan (₱50k+), chemo, o implants.",
    hil: "GL para sa daku nga balayran (₱50k+), chemo, ukon implants.",
    war: "Pakiana parte han GL para ha dako nga nabilin nga bayranon, chemotherapy, o implant.",
    ilocano: "GL para iti dakkel a bayadan (₱50k+), chemo, wenno implants.",
    en: 'GL for catastrophic bill (₱50k+), chemo, or implants.',
  },
  cashSequence: {
    taglish: 'Cash aid sa gamot sa labas, pamasahe, o libing.',
    cebuano: "Tabang nga kuwarta para sa tambal sa gawas, plete, o lubong.",
    hil: "Bulig nga kuwarta para sa bulong sa guwa, plete, ukon lubong.",
    war: "Pakiana kon may bulig para ha bulong ha gawas han ospital, pamasahe, o paglubong.",
    ilocano: "Tulong a kuarta para iti agas manipud iti ruar, plete, wenno ponpon.",
    en: 'Outright cash for outside pharmacy & travel.',
  },
  filters: {
    taglish: 'Mabilisang Salain:',
    cebuano: "Paspas nga Pagsala:",
    hil: "Madasig nga Pagsala:",
    war: "Pilion nga Ipakita:",
    ilocano: "Napartak a Panagsala:",
    en: 'Quick Filters:',
  },
  onsiteDesk: {
    taglish: 'In-Situ Malasakit Center Desk',
    cebuano: "Malasakit Center Desk sa Ospital",
    hil: "Malasakit Center Desk sa Ospital",
    war: "Malasakit Center Desk ha Ospital",
    ilocano: "Malasakit Center Desk iti Ospital",
    en: 'In-Situ Malasakit Center Desk',
  },
  hours: {
    taglish: 'Oras ng Operasyon:',
    cebuano: "Oras sa Pag-alagad:",
    hil: "Oras sang Serbisyo:",
    war: "Oras han Serbisyo:",
    ilocano: "Oras ti Serbisio:",
    en: 'Operating Hours:',
  },
  callDesk: {
    taglish: "Tawagan ang Desk:",
    cebuano: "Tawagi ang Desk:",
    hil: "Tawagi ang Desk:",
    war: "Tawagi an Tanggapan:",
    ilocano: "Awagan ti Desk:",
    en: "Call Desk:",
  },
  copied: {
    taglish: 'Na-kopya na!',
    cebuano: "Nakopya na!",
    hil: "Nakopya na!",
    war: "Nakopya na!",
    ilocano: "Nakopia!",
    en: 'Copied!',
  },
  copyPhone: {
    taglish: 'Kopyahin ang Telepono',
    cebuano: "Kopyaha ang Numero sa Telepono",
    hil: "Kopyaha ang Numero sang Telepono",
    war: "Kopyaha an Numero han Telepono",
    ilocano: "Kopiaen ti Numero ti Telepono",
    en: 'Copy Phone Number',
  },
  printMalasakit: {
    taglish: 'I-print ang Malasakit Form',
    cebuano: "I-print ang Malasakit Form",
    hil: "I-print ang Malasakit Form",
    war: "I-print an Porma han Malasakit",
    ilocano: "I-print ti Malasakit Form",
    en: 'Print Malasakit Form',
  },
  malasakitDirectory: {
    taglish: 'Direktoryo ng Malasakit',
    cebuano: "Direktoryo sa Malasakit",
    hil: "Direktoryo sang Malasakit",
    war: "Direktoryo han Malasakit",
    ilocano: "Direktorio ti Malasakit",
    en: 'Malasakit Directory',
  },
  privateGuide: {
    taglish: "Gabay sa Pribadong Ospital (What's In & What's Out)",
    cebuano: "Giya sa Pribadong Ospital: Unsay Sakop",
    hil: "Giya sa Pribado nga Ospital: Ano ang Sakop",
    war: "Giya ha Pribado nga Ospital: Ano an Sakop",
    ilocano: "Giya iti Pribado nga Ospital: Ania ti Masakupan",
    en: "Private Hospital Guide (What's In & What's Out)",
  },
  privateGuideDescription: {
    taglish: 'Alamin ang inyong mga legal na karapatan at mga limitasyon sa pagsingil sa pribadong ospital.',
    cebuano: "Hibaloi ang inyong mga katungod ug limitasyon sa paningil sa pribadong ospital.",
    hil: "Hibalua ang inyo mga kinamatarong kag ang limitasyon sa panukot sang pribado nga ospital.",
    war: "Hibaroi an iyo mga katungod ngan an limitasyon han pagsukot ha pribado nga ospital.",
    ilocano: "Ammoen dagiti kalinteganyo ken limitasion ti panagsingir iti pribado nga ospital.",
    en: 'Understand your statutory entitlements and billing limitations inside private healthcare facilities.',
  },
  transferGuide: {
    taglish: 'Transfer Playbook',
    cebuano: "Giya sa Pagbalhin",
    hil: "Giya sa Pagsaylo",
    war: "Giya ha Pagbalhin",
    ilocano: "Giya iti Panagakar",
    en: 'Transfer Playbook',
  },
  print: {
    taglish: 'I-print ang Forms',
    cebuano: "I-print ang mga Form",
    hil: "I-print ang mga Form",
    war: "I-print an mga Porma",
    ilocano: "I-print dagiti Form",
    en: 'Print Forms',
  },
  notCovered: {
    taglish: 'Hindi Saklaw sa Pribado',
    cebuano: "Dili Sakop sa Pribadong Ospital",
    hil: "Indi Sakop sa Pribado nga Ospital",
    war: "Diri Sakop ha Pribado nga Ospital",
    ilocano: "Saan a Sakupen iti Pribado nga Ospital",
    en: "What's NOT Covered",
  },
  rights: {
    taglish: 'May Karapatan Ka sa Batas',
    cebuano: "Mga Katungod Sumala sa Balaod",
    hil: "Mga Kinamatarong Suno sa Layi",
    war: "Mga Katungod Sumala han Balaod",
    ilocano: "Dagiti Kalintegan Sigun iti Linteg",
    en: "Your Statutory Rights (What's In)",
  },
  detentionDescription: {
    taglish: 'Sa ilalim ng Seksyon 2 ng RA 9439 (Anti-Hospital Detention Act), para lang sa kwalipikadong pasyenteng hindi nanatili sa private room ang proteksyon laban sa pagpigil na makalabas o hindi pagbigay ng medical at discharge documents dahil sa hindi pa bayad na bill. Para makalabas sa ilalim ng batas na ito, kailangang pumirma ng Promissory Note para sa natitirang bayarin na may sangla o garantiya ng co-maker. Kumpirmahin sa billing ng ospital kung sakop ang discharge ng pasyente at kung ano ang mga kondisyon.',
    cebuano: "Ubos sa Seksyon 2 sa RA 9439 (Anti-Hospital Detention Act), ang proteksyon batok sa pagpugong sa paggawas sa pasyente o sa dili paghatag sa mga dokumentong medikal ug pang-discharge tungod sa wala pa mabayring bill para lang sa kwalipikadong pasyente nga wala magpabilin sa pribadong kuwarto. Aron makagawas ubos niini nga balaod, kinahanglang mopirma og Promissory Note para sa nahibiling bayranan nga adunay prenda o garantiya sa co-maker. Kumpirmaha sa billing sa ospital kon sakop ang pag-discharge sa pasyente ug unsay mga kondisyon.",
    hil: "Sa idalom sang Seksyon 2 sang RA 9439 (Anti-Hospital Detention Act), ang proteksyon batok sa pagpugong sa pasyente nga magguwa ukon sa indi paghatag sang medikal nga mga dokumento kag mga papeles para sa discharge tungod sa wala pa mabayran nga bill para lamang sa kwalipikado nga pasyente nga wala nagpabilin sa pribado nga kuwarto. Agod makaguwa sa idalom sini nga layi, kinahanglan magpirma sang Promissory Note para sa nabilin nga balayran nga may prenda ukon garantiya sang co-maker. Kumpirmaha sa billing sang ospital kon sakop ang pag-discharge sang pasyente kag kon ano ang mga kondisyon.",
    war: "Sumala ha Seksyon 2 han RA 9439 (Anti-Hospital Detention Act), an proteksyon kontra ha pagpugong ha paggawas han pasyente o ha diri paghatag han medikal nga mga dokumento ngan mga papeles para ha discharge tungod hin waray pa mabayri nga bill para la ha kwalipikado nga pasyente nga waray mag-ukoy ha pribado nga kwarto. Basi makagawas ilarom hini nga balaod, kinahanglan pumirma hin Promissory Note para ha nabilin nga bayranon nga may prenda o garantiya tikang ha co-maker. Pakianhi an billing han ospital kon sakop an pag-discharge han pasyente ngan kon ano an mga kondisyon.",
    ilocano: "Iti Seksion 2 ti RA 9439 (Anti-Hospital Detention Act), ti proteksion manipud iti pananglapped iti iruruar ti pasiente wenno iti di panangted kadagiti medikal a dokumento ken papeles para iti discharge gapu iti saan pay a nabayadan a bill ket para laeng iti kualipikado a pasiente a saan a nagtalinaed iti pribado a kuarto. Tapno makarumuar iti babaen daytoy a linteg, masapul a pirmaan ti Promissory Note para iti nabati a bayadan nga addaan iti sangla wenno garantiya ti co-maker. Kumpirmaen iti billing ti ospital no sakupen ti panag-discharge ti pasiente ken no ania dagiti kondisyon.",
    en: 'Under Section 2 of RA 9439 (Anti-Hospital Detention Act), protection against detention or withholding of medical and discharge documents over unpaid bills applies only to eligible patients who did not stay in a private room. To be released under this law, a Promissory Note for the unpaid balance must be executed, secured by a mortgage or a co-maker’s guarantee. Confirm with hospital billing whether this applies to the patient’s discharge and what terms apply.',
  },
  packetTitle: {
    taglish: 'Kailangan ng Pisikal na Papel sa Social Worker Desk?',
    cebuano: "Kinahanglan og mga Papel para sa Social Worker sa Ospital?",
    hil: "Kinahanglan sang mga Papel para sa Social Worker sa Ospital?",
    war: "Kinahanglan hin mga Papel para ha Social Worker han Ospital?",
    ilocano: "Masapul Dagiti Papel para iti Social Worker iti Ospital?",
    en: 'Physical Forms Needed at the Hospital Desk?',
  },
  packetDescription: {
    taglish: 'I-print ang pre-filled na Malasakit Unified Intake Sheet at DSWD AICS Certificate of Eligibility para may dalang kumpletong papel sa social worker.',
    cebuano: "I-print ang napun-an nang Malasakit Unified Intake Sheet ug DSWD AICS Certificate of Eligibility aron kompleto ang dad-on sa social worker.",
    hil: "I-print ang napun-an na nga Malasakit Unified Intake Sheet kag DSWD AICS Certificate of Eligibility agod kompleto ang dal-on sa social worker.",
    war: "I-print an napun-an na nga Malasakit Unified Intake Sheet ngan DSWD AICS Certificate of Eligibility basi kompleto an dad-on ha social worker.",
    ilocano: "I-print ti Malasakit Unified Intake Sheet ken DSWD AICS Certificate of Eligibility a nagsuratanen tapno kompleto ti iyeg iti social worker.",
    en: 'Download and print pre-filled Malasakit Unified Intake Sheets and DSWD AICS Certificates ready for social worker desks.',
  },
  printPacket: {
    taglish: 'Mag-print ng Malasakit & DSWD Forms',
    cebuano: "I-print ang Malasakit ug DSWD Forms (PDF)",
    hil: "I-print ang mga Form sang Malasakit kag DSWD (PDF)",
    war: "I-print an mga Porma han Malasakit ngan DSWD (PDF)",
    ilocano: "I-print dagiti Form ti Malasakit ken DSWD (PDF)",
    en: 'Print Malasakit & DSWD Forms (PDF)',
  },
  searchHint: {
    taglish: 'Subukang mag-search gamit ang ibang salita (hal. PhilHealth, PCSO, Malasakit, DSWD, gamot).',
    cebuano: "Sulayi ang ubang pulong sama sa PhilHealth, PCSO, Malasakit, DSWD, o tambal.",
    hil: "Tilawi ang iban nga pulong pareho sang PhilHealth, PCSO, Malasakit, DSWD, ukon bulong.",
    war: "Sarihi an iba nga pulong sugad han PhilHealth, PCSO, Malasakit, DSWD, o bulong.",
    ilocano: "Padasen ti sabali a sao kas iti PhilHealth, PCSO, Malasakit, DSWD, wenno agas.",
    en: 'Try searching for other terms like PhilHealth, PCSO, Malasakit, DSWD, or medicines.',
  },
  showAll: {
    taglish: 'Ipakita ang lahat ng hakbang',
    cebuano: "Ipakita ang tanang lakang",
    hil: "Ipakita ang tanan nga tikang",
    war: "Ipakita an ngatanan nga lakang",
    ilocano: "Ipakita amin a tukad",
    en: 'Show all steps',
  },
  pcsoOpen: {
    taglish: 'Bukas ang online submission portal ngayon hanggang 12:00 PM.',
    cebuano: "Abli ang online portal karon hangtod alas 12:00 sa udto.",
    hil: "Bukás ang online portal subong tubtob alas 12:00 sang udto.",
    war: "Kumpirmaha ha opisyal nga portal han PCSO kon abri yana an pagpasa hin aplikasyon.",
    ilocano: "Lukat ti online portal ita agingga iti alas 12:00 ti pangaldaw.",
    en: 'Online submission portal is open today until 12:00 PM.',
  },
  pcsoHours: {
    taglish: 'Lunes hanggang Biyernes, 7:00 AM - 12:00 PM ang filing window.',
    cebuano: "Modawat og online nga aplikasyon gikan Lunes hangtod Biyernes, alas 7:00 sa buntag hangtod alas 12:00 sa udto.",
    hil: "Nagabaton sang online nga aplikasyon halin Lunes tubtob Biyernes, alas 7:00 sang aga tubtob alas 12:00 sang udto.",
    war: "Kitaa ha opisyal nga portal han PCSO an presente nga mga adlaw ngan oras han pagpasa. Mahimo magsara an pila kon maabot an limitasyon han mga aplikasyon.",
    ilocano: "Umawat iti online nga aplikasion manipud Lunes agingga Biernes, alas 7:00 ti bigat agingga alas 12:00 ti pangaldaw.",
    en: 'Weekdays 7:00 AM - 12:00 PM online submission window.',
  },
  requestLetter: {
    taglish: 'Pre-Formatted na Sulat ng Kahilingan:',
    cebuano: "Andam nga Sulat sa Pagpangayo og Tabang:",
    hil: "Nahanda nga Sulat sa Pagpangayo sang Bulig:",
    war: "Andam nga Surat ha Paghangyo hin Bulig:",
    ilocano: "Nakasagana a Surat ti Panagkiddaw iti Tulong:",
    en: 'Pre-Formatted Justification Letter:',
  },
  copyLetter: {
    taglish: 'Kopyahin ang Sulat',
    cebuano: "Kopyaha ang Sulat",
    hil: "Kopyaha ang Sulat",
    war: "Kopyaha an Surat",
    ilocano: "Kopiaen ti Surat",
    en: 'Copy Letter',
  },
  cooldownHint: {
    taglish: 'Tandaan: Ang tulong medikal sa pamamagitan ng Guarantee Letter ay maaari lamang ma-avail kada 90 araw para sa parehong pasyente.',
    cebuano: "Hinumdomi: Kinahanglan maghulat og 90 ka adlaw sa dili pa mangayo pag-usab og Guarantee Letter sa Senado para sa mao rang pasyente.",
    hil: "Dumduma: Kinahanglan maghulat sang 90 ka adlaw antes mangayo liwat sang Guarantee Letter sa Senado para sa amo man nga pasyente.",
    war: "Hinumdumi: Kinahanglan maghulat hin 90 ka adlaw antes maghangyo utro hin Guarantee Letter ha Senado para ha amo la gihapon nga pasyente.",
    ilocano: "Laglagipen: Masapul nga aguray iti 90 nga aldaw sakbay nga agkiddaw manen iti Guarantee Letter iti Senado para iti isu met laeng a pasiente.",
    en: 'Note: Senate medical assistance Guarantee Letters require a 90-day cooldown between requests for the same patient.',
  },
  paceHint: {
    taglish: 'Tanggapan ng Pangulo (Malacañang) para sa malalaking deficit sa operasyon at ICU na lumagpas sa limit ng Malasakit at PCSO. Ipadala ang requirements sa pace@op.gov.ph o dalhin sa Malacañang PACe Desk.',
    cebuano: "Ang Tanggapan sa Presidente (Malacañang) modawat og hangyo para sa dagkong kulang sa bayranan sa operasyon ug ICU nga molapas sa limitasyon sa Malasakit ug PCSO. Isumite ang dokumento sa pace@op.gov.ph o sa Malacañang PACe Desk.",
    hil: "Ang Tanggapan sang Presidente (Malacañang) nagabaton sang pangabay para sa daku nga kulang sa balayran sa operasyon kag ICU nga nagasobra sa limitasyon sang Malasakit kag PCSO. Ipasa ang mga dokumento sa pace@op.gov.ph ukon sa Malacañang PACe Desk.",
    war: "Pakianhi an Tanggapan han Presidente (Malacañang) parte han PACe kon may dako nga nabilin nga bayranon ha operasyon o ICU katapos han bulig han Malasakit ngan PCSO. Mahimo magpasa han mga dokumento ha pace@op.gov.ph o ha Malacañang PACe Desk.",
    ilocano: "Ti Opisina ti Presidente (Malacañang) umawat iti kiddaw para iti dakkel a kurang iti bayadan ti operasion ken ICU a lumabes iti limitasion ti Malasakit ken PCSO. Ipasa dagiti dokumento iti pace@op.gov.ph wenno iti Malacañang PACe Desk.",
    en: 'Office of the President (Malacañang) lifeline for catastrophic surgical deficits and ICU balances exceeding Malasakit and PCSO limits. Submit to pace@op.gov.ph or at the Malacañang PACe Desk.',
  },
  pcsoAssistant: {
    taglish: 'Buksan ang PCSO Assistant',
    cebuano: "Ablihi ang Giya sa PCSO",
    hil: "Buksa ang Giya sa PCSO",
    war: "Abrihi an Giya ha PCSO",
    ilocano: "Lukatan ti Giya iti PCSO",
    en: 'Open PCSO Assistant',
  },
  pcsoPortal: {
    taglish: 'Buksan ang external portal (pcso.gov.ph)',
    cebuano: "Ablihi ang portal sa pcso.gov.ph",
    hil: "Buksa ang portal sa pcso.gov.ph",
    war: "Abrihi an portal ha pcso.gov.ph",
    ilocano: "Lukatan ti portal iti pcso.gov.ph",
    en: 'Open external portal (pcso.gov.ph)',
  },
  senateHelper: {
    taglish: 'Buksan ang Senate Helper',
    cebuano: "Ablihi ang Giya sa Senado",
    hil: "Buksa ang Giya sa Senado",
    war: "Abrihi an Giya ha Senado",
    ilocano: "Lukatan ti Giya iti Senado",
    en: 'Open Senate Helper',
  },
  senatePortal: {
    taglish: 'Buksan ang external portal (assist.senate.gov.ph)',
    cebuano: "Ablihi ang portal sa assist.senate.gov.ph",
    hil: "Buksa ang portal sa assist.senate.gov.ph",
    war: "Abrihi an portal ha assist.senate.gov.ph",
    ilocano: "Lukatan ti portal iti assist.senate.gov.ph",
    en: 'Open external portal (assist.senate.gov.ph)',
  },
  paceTools: {
    taglish: 'Buksan ang PACe Toolkit',
    cebuano: "Ablihi ang Giya sa PACe",
    hil: "Buksa ang Giya sa PACe",
    war: "Abrihi an Giya ha PACe",
    ilocano: "Lukatan ti Giya iti PACe",
    en: 'Open PACe Toolkit',
  },
  paceEmail: {
    taglish: 'Email sa pace@op.gov.ph',
    cebuano: "Pag-email sa pace@op.gov.ph",
    hil: "Mag-email sa pace@op.gov.ph",
    war: "Pag-email ha pace@op.gov.ph",
    ilocano: "Ag-email iti pace@op.gov.ph",
    en: 'Email pace@op.gov.ph',
  },
  browseDesks: {
    taglish: 'Tingnan ang Direktoryo ng Malasakit',
    cebuano: "Tan-awa ang Direktoryo sa Malasakit",
    hil: "Tan-awa ang Direktoryo sang Malasakit",
    war: "Kitaa an Direktoryo han Malasakit",
    ilocano: "Kitaen ti Direktorio ti Malasakit",
    en: 'Browse Malasakit Desks',
  },
  printDswd: {
    taglish: 'Mag-print ng DSWD Forms',
    cebuano: "I-print ang mga Form sa DSWD",
    hil: "I-print ang mga Form sang DSWD",
    war: "I-print an mga Porma han DSWD",
    ilocano: "I-print dagiti Form ti DSWD",
    en: 'Print DSWD Forms',
  },
  documentsHeading: {
    taglish: 'Listahan ng mga Kailangang Dokumento',
    cebuano: "Lista sa mga Gikinahanglang Dokumento",
    hil: "Listahan sang mga Kinahanglan nga Dokumento",
    war: "Lista han mga Kinahanglan nga Dokumento",
    ilocano: "Listaan Dagiti Masapul a Dokumento",
    en: 'Required Documents Checklist',
  },
  documentsHint: {
    taglish: 'Ihanda at i-scan ang mga dokumentong ito upang mabilis na maaprubahan ang inyong mga Guarantee Letter sa bawat ahensya.',
    cebuano: "Andama ug i-scan ang mga dokumento aron mas sayon maproseso ang hangyo og Guarantee Letter sa matag ahensiya.",
    hil: "Ihanda kag i-scan ang mga dokumento agod mas mahapos maproseso ang pangabay sang Guarantee Letter sa tagsa ka ahensya.",
    war: "Iandam ngan i-scan ini nga mga dokumento basi masayon maproseso an hangyo hin Guarantee Letter ha tagsa nga ahensya.",
    ilocano: "Isagana ken i-scan dagiti dokumento tapno nalaklaka a maproseso ti kiddaw iti Guarantee Letter iti tunggal ahensia.",
    en: 'Prepare and scan these documents to expedite Guarantee Letter processing across all assigned agencies.',
  },
  ready: {
    taglish: 'Handa na',
    cebuano: "Andam na",
    hil: "Handa na",
    war: "Andam na",
    ilocano: "Nakasagana",
    en: 'Ready',
  },
  required: {
    taglish: 'Kailangan',
    cebuano: "Kinahanglan",
    hil: "Kinahanglan",
    war: "Kinahanglan",
    ilocano: "Masapul",
    en: 'Required',
  },
  printPdf: {
    taglish: 'I-print ang mga Form (PDF)',
    cebuano: "I-print ang mga Form (PDF)",
    hil: "I-print ang mga Form (PDF)",
    war: "I-print an mga Porma (PDF)",
    ilocano: "I-print dagiti Form (PDF)",
    en: 'Print Forms (PDF)',
  },
  conditionGuidance: {
    taglish: "Gabay sa tulong ayon sa sakit",
    cebuano: "Giya sa tabang base sa sakit",
    hil: "Giya sa bulig suno sa balatian",
    war: "Giya ha bulig sumala han sakit",
    ilocano: "Giya iti tulong sigun iti sakit",
    en: "Condition-specific assistance guidance",
  },
  transferHeading: {
    taglish: "Emergency-to-Public Transfer Protocol (Zero-Bankruptcy Route)",
    cebuano: "Giya sa Emerhensiyang Pagbalhin sa Pampublikong Ospital",
    hil: "Giya sa Emerhensya nga Pagsaylo sa Pampubliko nga Ospital",
    war: "Giya ha Pagbalhin ha Publiko nga Ospital kon may Emerhensiya",
    ilocano: "Giya iti Emerhensia a Panagakar iti Publiko nga Ospital",
    en: "Emergency-to-Public Transfer Protocol (Zero-Bankruptcy Route)",
  },
  sequenceReady: {
    taglish: "OPTIMIZED SEQUENCE READY",
    cebuano: "ANDAM NA ANG MGA LAKANG",
    hil: "NAHANDA NA ANG MGA TIKANG",
    war: "ANDAM NA AN MGA LAKANG",
    ilocano: "NAKASAGANAN DAGITI TUKAD",
    en: "OPTIMIZED SEQUENCE READY",
  },
  estimate: {
    taglish: "Estimated Bill Reduction",
    cebuano: "Gibanabanang Bawas sa Bayranan",
    hil: "Ginabulubanta nga Bawas sa Balayran",
    war: "Ginbabanabana nga Iban ha Bayranon",
    ilocano: "Napatta a Maikkat iti Bayadan",
    en: "Estimated Bill Reduction",
  },
  seniorPwd: {
    taglish: "Senior/PWD 20%",
    cebuano: "20% nga Diskwento sa Senior/PWD",
    hil: "20% nga Diskwento sang Senior/PWD",
    war: "20% nga Diskwento han Senior/PWD",
    ilocano: "20% a Diskuento ti Senior/PWD",
    en: "Senior/PWD 20%",
  },
  cashLabel: {
    taglish: "DSWD AICS (Cash)",
    cebuano: "DSWD AICS (Kuwarta)",
    hil: "DSWD AICS (Kuwarta)",
    war: "DSWD AICS (Bulig)",
    ilocano: "DSWD AICS (Kuarta)",
    en: "DSWD AICS (Cash)",
  },
  clearSearch: {
    taglish: "Burahin ang hinahanap",
    cebuano: "Papasa ang gipangita",
    hil: "Dulaa ang ginapangita",
    war: "Limpyohi an ginbibiling",
    ilocano: "Ikkaten ti sapsapulen",
    en: "Clear search",
  },
  filterAll: {
    taglish: "Lahat",
    cebuano: "Tanan",
    hil: "Tanan",
    war: "Ngatanan",
    ilocano: "Amin",
    en: "All",
  },
  filterSenate: {
    taglish: "Senado",
    cebuano: "Senado",
    hil: "Senado",
    war: "Senado",
    ilocano: "Senado",
    en: "Senate",
  },
  filterDswd: {
    taglish: "DSWD (Gamot)",
    cebuano: "DSWD (Tambal)",
    hil: "DSWD (Bulong)",
    war: "DSWD (Bulong)",
    ilocano: "DSWD (Agas)",
    en: "DSWD (Medicine)",
  },
  matchedFacility: {
    taglish: "Matched Facility",
    cebuano: "Nakit-an nga Pasilidad",
    hil: "Nakita nga Pasilidad",
    war: "Nakit-an nga Pasilidad",
    ilocano: "Nasarakan a Pasilidad",
    en: "Matched Facility",
  },
  protocol: {
    taglish: "Protocol Playbook",
    cebuano: "Mga Lakang",
    hil: "Mga Tikang",
    war: "Mga Lakang",
    ilocano: "Dagiti Tukad",
    en: "Protocol Playbook",
  },
  noDeskTitle: {
    taglish: "Walang Malasakit Center desk sa pribado:",
    cebuano: "Walay Malasakit Center desk sa pribadong ospital:",
    hil: "Wala sing Malasakit Center desk sa pribado nga ospital:",
    war: "Waray Malasakit Center desk ha pribado nga ospital:",
    ilocano: "Awan ti Malasakit Center desk iti pribado nga ospital:",
    en: "No Malasakit Center desk in private hospitals:",
  },
  noDeskDesc: {
    taglish: "Ayon sa RA 11463, eksklusibo lamang ang mga Malasakit Center desks sa mga pampublikong ospital ng DOH at LGU.",
    cebuano: "Sumala sa RA 11463, naa ra sa pampublikong ospital sa DOH ug LGU ang mga Malasakit Center desk.",
    hil: "Suno sa RA 11463, sa mga pampubliko nga ospital sang DOH kag LGU lamang may Malasakit Center desk.",
    war: "Sumala han RA 11463, ha mga publiko nga ospital la han DOH ngan LGU may Malasakit Center desk.",
    ilocano: "Sigun iti RA 11463, adda laeng dagiti Malasakit Center desk iti publiko nga ospital ti DOH ken LGU.",
    en: "Under RA 11463, Malasakit Center desks are located only in public DOH and LGU hospitals.",
  },
  noNbbTitle: {
    taglish: "Walang No-Balance-Billing (NBB):",
    cebuano: "Dili obligado ang No Balance Billing (NBB):",
    hil: "Indi obligado ang No Balance Billing (NBB):",
    war: "Diri obligado an No Balance Billing (NBB):",
    ilocano: "Saan nga obligado ti No Balance Billing (NBB):",
    en: "No Balance Billing (NBB) is not mandatory:",
  },
  noNbbDesc: {
    taglish: "Hindi mandatory ang zero balance sa private rooms (semi-private, private, suite) o private accommodations.",
    cebuano: "Dili kinahanglan nga zero ang balanse sa pribadong lawak sama sa semi-private, private, o suite.",
    hil: "Indi kinahanglan nga zero ang balanse sa pribado nga kuwarto pareho sang semi-private, private, ukon suite.",
    war: "Diri kinahanglan maubos an balanse ha pribado nga kwarto sugad han semi-private, private, o suite.",
    ilocano: "Saan a masapul nga awan ti bayadan iti pribado a kuarto, kas iti semi-private, private, wenno suite.",
    en: "Private rooms (semi-private, private, suites) or private accommodations do not require a zero balance.",
  },
  professionalFeesTitle: {
    taglish: "Hiwalay ang singil ng doktor (PF):",
    cebuano: "Bulag ang bayad sa doktor (PF):",
    hil: "Separado ang bayad sa doktor (PF):",
    war: "Separado an bayad ha doktor (PF):",
    ilocano: "Naisina ti bayad iti doktor (PF):",
    en: "Doctors charge professional fees (PF) separately:",
  },
  professionalFeesDesc: {
    taglish: "Ang Professional Fees ng mga private attending physician ay hiwalay sa hospital bill at madalas hindi sakop ng government GLs maliban kung may espesyal na waiver.",
    cebuano: "Lahi sa bayranan sa ospital ang bayad sa doktor. Kasagaran wala kini masakop sa GL sa gobyerno gawas kon may espesyal nga waiver.",
    hil: "Lain sa balayran sa ospital ang bayad sa doktor. Masami indi ini sakop sang GL sang gobyerno luwas kon may espesyal nga waiver.",
    war: "Lain ha bayranon han ospital an bayad ha doktor. Kasagaran diri ini sakop han GL han gobyerno, gawas kon may espesyal nga permiso.",
    ilocano: "Naisina iti bayadan ti ospital ti bayad iti mangag-agas a doktor. Masansan a saan a sakupen ti GL ti gobierno malaksid no adda espesial a waiver.",
    en: "Attending physicians’ fees are separate from the hospital bill. Government GLs often exclude them unless a special waiver applies.",
  },
  caseRatesTitle: {
    taglish: "PhilHealth Case Rates:",
    cebuano: "Mga Case Rate sa PhilHealth:",
    hil: "Mga Case Rate sang PhilHealth:",
    war: "Mga Case Rate han PhilHealth:",
    ilocano: "Dagiti Case Rate ti PhilHealth:",
    en: "PhilHealth Case Rates:",
  },
  caseRatesDesc: {
    taglish: "Itanong sa billing desk ang case rate sa bill. Hindi ibinabawas dito ang hindi kumpirmadong preset. Ang Senior at PWD relief ang unang kinukuwenta.",
    cebuano: "Pangutan-a ang billing desk sa case rate sa bill. Dili ibawas dinhi ang wala nakumpirma nga preset. Una kuwentahon ang Senior ug PWD relief.",
    hil: "Pamangkuta ang billing desk sang case rate sa bill. Indi ibuhin diri ang wala nakumpirma nga preset. Una kuwentahon ang Senior kag PWD relief.",
    war: "Pakiana ha billing desk an case rate ha bill. Diri ibabawas dinhi an diri pa nakumpirma nga preset. Una kuwentahon an Senior ngan PWD relief.",
    ilocano: "Saludsodem ti billing desk ti case rate iti bill. Saan a maikkat ditoy ti saan a napasingkedan a preset. Umuna a makuenta ti Senior ken PWD relief.",
    en: "Ask the billing desk for the case rate on the bill. This estimate does not deduct an unverified preset. Senior and PWD relief is calculated first.",
  },
  seniorDiscountTitle: {
    taglish: "Senior/PWD 20% + 12% VAT Exemption:",
    cebuano: "20% nga Diskwento sa Senior/PWD ug 12% nga Eksemsiyon sa VAT:",
    hil: "20% nga Diskwento sang Senior/PWD kag 12% nga Eksemsiyon sa VAT:",
    war: "20% nga Diskwento han Senior/PWD ngan 12% nga Eksemsiyon ha VAT:",
    ilocano: "20% a Diskuento ti Senior/PWD ken 12% nga Eksemsion iti VAT:",
    en: "Senior/PWD 20% + 12% VAT Exemption:",
  },
  seniorDiscountDesc: {
    taglish: "MANDATORY BY LAW (RA 9994 / RA 10754) sa room, laboratory, diagnostic tests, gamot, at doktor Professional Fees (PF).",
    cebuano: "Gitakda sa balaod (RA 9994 / RA 10754) para sa lawak, laboratoryo, eksaminasyon, tambal, ug bayad sa doktor (PF).",
    hil: "Ginapatuman sang layi (RA 9994 / RA 10754) sa kuwarto, laboratoryo, eksaminasyon, bulong, kag bayad sa doktor (PF).",
    war: "Iginpapatuman han balaod (RA 9994 / RA 10754) ha kwarto, laboratoryo, eksaminasyon, bulong, ngan bayad ha doktor (PF).",
    ilocano: "Kasapulan sigun iti linteg (RA 9994 / RA 10754) para iti kuarto, laboratorio, eksamen, agas, ken bayad iti doktor (PF).",
    en: "Required by law (RA 9994 / RA 10754) for rooms, laboratory and diagnostic tests, medicines, and doctors’ professional fees (PF).",
  },
  pcsoGlTitle: {
    taglish: "PCSO Guarantee Letter:",
    cebuano: "PCSO Guarantee Letter:",
    hil: "PCSO Guarantee Letter:",
    war: "PCSO Guarantee Letter:",
    ilocano: "PCSO Guarantee Letter:",
    en: "PCSO Guarantee Letter:",
  },
  pcsoGlDesc: {
    taglish: "Kung aprubado ang Guarantee Letter, kumpirmahin sa PCSO at sa billing ng ospital kung kasali ang pasilidad sa programa at kung aling mga bayarin ang sakop ng liham.",
    cebuano: "Kon aprobahan ang Guarantee Letter, kumpirmaha sa PCSO ug sa billing sa ospital kon apil ang pasilidad sa programa ug unsang mga bayranan ang sakop sa sulat.",
    hil: "Kon maaprubahan ang Guarantee Letter, kumpirmaha sa PCSO kag sa billing sang ospital kon kabahin ang pasilidad sa programa kag kon ano nga mga balayran ang sakop sang sulat.",
    war: "Kon maaprubahan an Guarantee Letter, pakianhi an PCSO ngan an billing han ospital kon kasali an pasilidad ha programa ngan kon ano nga mga bayranon an sakop han surat.",
    ilocano: "No maaprobaran ti Guarantee Letter, kumpirmaen iti PCSO ken iti billing ti ospital no makipaset ti pasilidad iti programa ken no ania dagiti bayadan a saklaw ti surat.",
    en: "If a Guarantee Letter is approved, confirm with PCSO and hospital billing that the facility participates in the program and which specific charges the letter covers.",
  },
  paceGlTitle: {
    taglish: "PACe Malacañang & Senate GL:",
    cebuano: "GL sa PACe Malacañang ug Senado:",
    hil: "GL sang PACe Malacañang kag Senado:",
    war: "GL tikang ha PACe Malacañang ngan Senado:",
    ilocano: "GL ti PACe Malacañang ken Senado:",
    en: "PACe Malacañang & Senate GL:",
  },
  paceGlDesc: {
    taglish: "Maaring mag-isyu ng Guarantee Letter para sa malalaking deficit (₱50k+) kung accredited ang pribadong pasilidad.",
    cebuano: "Mahimong mag-isyu og Guarantee Letter para sa dakong kulang (₱50k+) kon akreditado ang pribadong pasilidad.",
    hil: "Mahimo mag-isyu sang Guarantee Letter para sa daku nga kulang (₱50k+) kon akreditado ang pribado nga pasilidad.",
    war: "Mahimo maghatag hin Guarantee Letter para ha dako nga nabilin nga bayranon kon akreditado an pribado nga pasilidad, depende ha pagsusi.",
    ilocano: "Mabalin a mangipaay iti Guarantee Letter para iti dakkel a kurang (₱50k+) no akreditado ti pribado a pasilidad.",
    en: "They may issue a Guarantee Letter for large balances (₱50k+) if the private facility is accredited.",
  },
  dswdCashTitle: {
    taglish: "DSWD AICS Direct Cash:",
    cebuano: "Tabang nga Kuwarta sa DSWD AICS:",
    hil: "Bulig nga Kuwarta sang DSWD AICS:",
    war: "Bulig han DSWD AICS:",
    ilocano: "Tulong a Kuarta ti DSWD AICS:",
    en: "DSWD AICS Direct Cash:",
  },
  dswdCashDesc: {
    taglish: "Outright cash para sa mga mamahaling gamot na kailangang bilhin sa labas na generic pharmacies.",
    cebuano: "Direktang tabang para sa mahal nga tambal nga paliton sa generic nga botika sa gawas.",
    hil: "Direkta nga bulig para sa mahal nga bulong nga kinahanglan baklon sa generic nga botika sa guwa.",
    war: "Pakiana parte han bulig para ha mahal nga bulong nga kinahanglan paliton ha botika ha gawas.",
    ilocano: "Direkta a tulong para iti nangina nga agas a masapul a gatangen iti generic a botika iti ruar.",
    en: "Direct assistance for costly medicines that need to be bought at an outside generic pharmacy.",
  },
  detentionTitle: {
    taglish: "Proteksyon sa ilalim ng RA 9439 (Anti-Hospital Detention Act)",
    cebuano: "Proteksiyon Sumala sa RA 9439 (Anti-Hospital Detention Act)",
    hil: "Proteksyon Suno sa RA 9439 (Anti-Hospital Detention Act)",
    war: "Proteksyon Sumala han RA 9439 (Anti-Hospital Detention Act)",
    ilocano: "Proteksion Sigun iti RA 9439 (Anti-Hospital Detention Act)",
    en: "Protection under RA 9439 (Anti-Hospital Detention Act)",
  },
  philippineTime: {
    taglish: "Philippine Standard Time (GMT+8)",
    cebuano: "Oras sa Pilipinas (GMT+8)",
    hil: "Oras sa Pilipinas (GMT+8)",
    war: "Oras ha Pilipinas (GMT+8)",
    ilocano: "Oras ti Pilipinas (GMT+8)",
    en: "Philippine Standard Time (GMT+8)",
  },
  activeQueue: {
    taglish: "Queue Active",
    cebuano: "Abli ang Pila",
    hil: "Abli ang Pila",
    war: "Susiha kon Abri an Pila",
    ilocano: "Lukat ti Pilia",
    en: "Queue Active",
  },
  closedQueue: {
    taglish: "Standby",
    cebuano: "Hulat sa Pag-abli",
    hil: "Hulat sa Pagbukas",
    war: "Kitaa an Oras han Pila",
    ilocano: "Aguray iti Pannakalukat",
    en: "Standby",
  },
  loading: {
    taglish: "Loading...",
    cebuano: "Nag-load...",
    hil: "Nagakarga...",
    war: "Nagkakarga...",
    ilocano: "Agkarkarga...",
    en: "Loading...",
  },
  singlePdf: {
    taglish: "2.0MB Single-PDF Checklist",
    cebuano: "Lista para sa Usa ka PDF nga Dili Molapas og 2.0MB",
    hil: "Listahan para sa Isa ka PDF nga Indi Magsobra sa 2.0MB",
    war: "Lista para ha Usa la nga PDF nga Diri Malabaw hin 2.0MB",
    ilocano: "Listaan para iti Maysa a PDF a Di Lumabes iti 2.0MB",
    en: "2.0MB Single-PDF Checklist",
  },
  abstract: {
    taglish: "Original Medical Abstract (Signed with PRC License No.)",
    cebuano: "Orihinal nga Medical Abstract (may Pirma ug PRC License No.)",
    hil: "Orihinal nga Medical Abstract (may Pirma kag PRC License No.)",
    war: "Orihinal nga Medical Abstract (Pinirmahan ngan may PRC License No.)",
    ilocano: "Orihinal a Medical Abstract (Nakapirma ken Addaan PRC License No.)",
    en: "Original Medical Abstract (Signed with PRC License No.)",
  },
  soa: {
    taglish: "Statement of Account (Net of PhilHealth & Discounts)",
    cebuano: "Statement of Account (Human sa Bawas sa PhilHealth ug Diskwento)",
    hil: "Statement of Account (Pagkatapos sang Bawas sang PhilHealth kag Diskwento)",
    war: "Statement of Account (Katapos han Iban han PhilHealth ngan mga Diskwento)",
    ilocano: "Statement of Account (Kalpasan ti Maikkat iti PhilHealth ken Diskuento)",
    en: "Statement of Account (Net of PhilHealth & Discounts)",
  },
  governmentId: {
    taglish: "Valid Government ID ng Pasyente at Kinatawan",
    cebuano: "Balidong ID sa Gobyerno sa Pasyente ug Representante",
    hil: "Balido nga ID sang Gobyerno sang Pasyente kag Representante",
    war: "Balido nga ID han Gobyerno han Pasyente ngan Representante",
    ilocano: "Balido nga ID ti Gobierno ti Pasiente ken Mangibagi",
    en: "Valid Government IDs for the Patient and Representative",
  },
  authorization: {
    taglish: "Signed Authorization Letter & Katunayan ng Relasyon",
    cebuano: "Pinirmahang Authorization Letter ug Pamatuod sa Relasyon",
    hil: "Ginpirmahan nga Authorization Letter kag Pamatuod sang Relasyon",
    war: "Pinirmahan nga Authorization Letter ngan Pamatuod han Relasyon",
    ilocano: "Napirmaan nga Authorization Letter ken Pammaneknek ti Pannakaikayamet",
    en: "Signed Authorization Letter & Proof of Relationship",
  },
  cooldownLabel: {
    taglish: "90-Day Cooldown Policy",
    cebuano: "90 ka Adlaw nga Paghulat",
    hil: "90 ka Adlaw nga Paghulat",
    war: "90 ka Adlaw nga Paghulat",
    ilocano: "90 nga Aldaw a Panaguray",
    en: "90-Day Cooldown Policy",
  },
  paceGuide: {
    taglish: "Malacañang Transmittal Guide",
    cebuano: "Giya sa Pagsumite sa Malacañang",
    hil: "Giya sa Pagpasa sa Malacañang",
    war: "Giya ha Pagpasa ha Malacañang",
    ilocano: "Giya iti Panangipasa iti Malacañang",
    en: "Malacañang Transmittal Guide",
  },
  paceBill: {
    taglish: "Bills ₱50,000+ / ICU / Implants",
    cebuano: "Bayranan ₱50,000+ / ICU / Implants",
    hil: "Balayran ₱50,000+ / ICU / Implants",
    war: "Dako nga Nabilin nga Bayranon / ICU / Mga Implant",
    ilocano: "Bayadan ₱50,000+ / ICU / Implants",
    en: "Bills ₱50,000+ / ICU / Implants",
  },
  targetExpense: {
    taglish: "Target Expense:",
    cebuano: "Gasto nga Gipangayuan og Tabang:",
    hil: "Gasto nga Ginapangayuan sang Bulig:",
    war: "Gastos nga Ginpapangaroan hin Bulig:",
    ilocano: "Gastos a Pagkiddawan iti Tulong:",
    en: "Target Expense:",
  },
} satisfies Record<string, Record<Language, string>>;

interface TriageStep3RoadmapProps {
  setBannerError: React.Dispatch<React.SetStateAction<string | null>>;
  patient: PatientProfile;
  representative: RepresentativeProfile;
  medicalCase: MedicalCase;
  documents: StoredDocument[];
  language: Language;
  onNavigateToTab: (tab: string) => void;
  onOpenPrintForm?: (form?: MedicalPrintableForm) => void;
  writesBlocked?: boolean;
  stepMotionClass: string;
  navigateToStep: (step: number) => void;
  triageResult: TriageResult;
  roadmapSearchQuery: string;
  setRoadmapSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setActiveModal: React.Dispatch<React.SetStateAction<'pcso' | 'senate' | 'pace' | 'lgu_congressional' | 'infographic' | 'transfer_rights' | null>>;
  localApplications: ApplicationRecord[];
  handleSaveApplications: (apps: ApplicationRecord[]) => Promise<void>;
}

interface SpecialtyBenefitGuidanceCardsProps {
  category: EmergencyCategory;
  diagnosis: string;
  region: string;
  province: string;
  language: Language;
}

export function SpecialtyBenefitGuidanceCards({
  category,
  diagnosis,
  region,
  province,
  language,
}: SpecialtyBenefitGuidanceCardsProps) {
  const cancerCase = category === 'chemotherapy' || /\b(cancer|carcinoma|neoplasm|leukemia|leukaemia|lymphoma)\b/i.test(diagnosis);
  const dialysisCase = category === 'dialysis' || /\b(hemodialysis|haemodialysis|peritoneal dialysis|dialysis|capd|apd|pd first)\b/i.test(diagnosis);
  const highCostTest = category === 'laboratory_diagnostics' || /\b(ct|mri|pet|imaging|diagnostic scan|diagnostic imaging)\b/i.test(diagnosis);
  const matchedZBenefit = matchPhilHealthZBenefit(diagnosis);
  const revisedZCase = Boolean(matchedZBenefit && (REVISED_Z_PACKAGE_IDS as readonly string[]).includes(matchedZBenefit.id));
  const accessSites = cancerCase
    ? getCancerAssistanceFundSitesForLocation({ region, province }).slice(0, 3)
    : [];

  if (!cancerCase && !dialysisCase && !highCostTest && !revisedZCase) return null;

  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-2" aria-label={copy.conditionGuidance[language]}>
      {(cancerCase || revisedZCase) && (
        <section className="min-w-0 rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2">
          <h3 className="text-sm font-bold text-blue-950">PhilHealth Z-Benefit</h3>
          <p className="text-xs leading-relaxed text-blue-950">
            {matchedZBenefit
              ? `${zPackageAdvisoryText(matchedZBenefit)} ${copy.cancerMatched[language]}`
              : copy.cancerUnmatched[language]}
          </p>
        </section>
      )}

      {cancerCase && (
        <section className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 space-y-2">
          <h3 className="text-sm font-bold text-emerald-950">DOH Cancer Assistance Fund (CAF)</h3>
          <p className="text-xs leading-relaxed text-emerald-950">
            {`${CANCER_ASSISTANCE_FUND.annualAssistanceLimitLabel} ${copy.caf[language]}`}
          </p>
          {accessSites.length > 0 && (
            <p className="text-xs leading-relaxed text-emerald-950">
              {copy.regionalSites[language]}{' '}
              {accessSites.map((site) => site.hospitalName).join(', ')}
            </p>
          )}
          <a
            href={CANCER_ASSISTANCE_FUND.accessSiteLocatorUrl}
            target="_blank"
            rel="noreferrer"
            className="min-h-[44px] w-fit inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-emerald-950 underline underline-offset-2 focus-ring"
          >
            {copy.dohLocator[language]}
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          {accessSites.length === 0 && (
            <p className="text-xs leading-relaxed text-emerald-950">
              {copy.noCafSites[language]}
            </p>
          )}
        </section>
      )}

      {dialysisCase && (
        <section className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2">
          <h3 className="text-sm font-bold text-amber-950">{copy.dialysisBenefits[language]}</h3>
          <p className="text-xs leading-relaxed text-amber-950">
            {dialysisSessionKind(diagnosis) === 'peritoneal'
              ? `${copy.pdVariable[language]} ${peritonealDialysisPackage(diagnosis)?.name ?? 'Peritoneal dialysis'}. The benefits-table figure is an overview, not a confirmed current package term. ${copy.pdItems[language]}`
              : dialysisSessionKind(diagnosis) === 'hemodialysis'
                ? copy.hemodialysis[language]
                : copy.pdRate[language]}
          </p>
          {dialysisSessionKind(diagnosis) === 'hemodialysis' && (
            <p className="text-xs leading-relaxed text-amber-950">
              {copy.dialysisSupplies[language]}
            </p>
          )}
        </section>
      )}

      {highCostTest && (
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 space-y-2">
          <h3 className="text-sm font-bold text-slate-900">{copy.testQuotations[language]}</h3>
          <p className="text-xs leading-relaxed text-slate-700">
            {copy.testQuoteHint[language]}
          </p>
        </section>
      )}
    </div>
  );
}

export function TriageStep3Roadmap({
  setBannerError,
  patient,
  representative,
  medicalCase,
  documents,
  language,
  onNavigateToTab,
  onOpenPrintForm,
  writesBlocked = false,
  stepMotionClass,
  navigateToStep,
  triageResult,
  roadmapSearchQuery,
  setRoadmapSearchQuery,
  setActiveModal,
  localApplications,
  handleSaveApplications,
}: TriageStep3RoadmapProps) {
  const t = translations[language];
  const isFuneralOnlyCase = medicalCase.category === 'burial_funeral'
    && !medicalCase.hospitalName.trim()
    && medicalCase.totalHospitalBill <= 0;
  // Justification Letter Copy State in Step 3
  const [copiedJustification, setCopiedJustification] = useState<boolean>(false);

  // Philippine Standard Time & Queue Window Tracking
  const [phTime, setPhTime] = useState<string>('');
  const [isMorningQueueWindow, setIsMorningQueueWindow] = useState<boolean>(false);

  useEffect(() => {
    if (isFuneralOnlyCase) return;
    const updateTime = () => {
      const now = new Date();
      const options: Intl.DateTimeFormatOptions = {
        timeZone: 'Asia/Manila',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      };
      setPhTime(new Intl.DateTimeFormat('en-US', options).format(now));

      const manilaHour = parseInt(
        new Intl.DateTimeFormat('en-US', {
          timeZone: 'Asia/Manila',
          hour: 'numeric',
          hour12: false,
        }).format(now),
        10
      );
      const manilaDay = new Date(
        now.toLocaleString('en-US', { timeZone: 'Asia/Manila' })
      ).getDay();
      const isWeekday = manilaDay >= 1 && manilaDay <= 5;
      setIsMorningQueueWindow(isWeekday && manilaHour >= 7 && manilaHour < 12);
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [isFuneralOnlyCase]);

  // Step 3 In-Situ Hospital Desk Matching
  const matchedMalasakitCenter = React.useMemo(() => {
    if (!medicalCase.hospitalName || !medicalCase.hospitalName.trim()) return null;
    const target = medicalCase.hospitalName.toLowerCase().trim();

    // 1. Exact or startsWith match
    let found = MALASAKIT_CENTERS_DIRECTORY.find(
      (c) => c.hospitalName.toLowerCase() === target || target.startsWith(c.hospitalName.toLowerCase())
    );
    if (found) return found;

    // 2. Substring / clean name match
    found = MALASAKIT_CENTERS_DIRECTORY.find((c) => {
      const cName = c.hospitalName.toLowerCase();
      const cleanC = cName.replace(/\s*\([^)]*\)/g, '').trim();
      return cName.includes(target) || (cleanC.length > 3 && target.includes(cleanC));
    });
    if (found) return found;

    // 3. Alias or acronym match
    found = MALASAKIT_CENTERS_DIRECTORY.find((c) => {
      if (c.aliases?.some((a) => target.includes(a.toLowerCase()) || a.toLowerCase().includes(target))) {
        return true;
      }
      const match = c.hospitalName.match(/\(([^)]+)\)/);
      if (match && match[1]) {
        const acronym = match[1].toLowerCase();
        if (target.includes(acronym)) return true;
      }
      return false;
    });
    return found || null;
  }, [medicalCase.hospitalName]);

  // Step 3 Feedback & Actions State
  const [copiedCenterPhone, setCopiedCenterPhone] = useState<boolean>(false);

  const handleCopyCenterPhone = (phone: string) => {
    navigator.clipboard.writeText(phone);
    setCopiedCenterPhone(true);
    setTimeout(() => setCopiedCenterPhone(false), 2000);
  };

  const medicalShareText = buildMedicalShareText(projectMedicalShareInput(patient, medicalCase), language);

  // Pre-formatted Senate justification generator
  const patientFullName = `${patient.firstName} ${patient.middleName} ${patient.lastName}`.trim();
  const representativeName = representative.isPatientHimself
    ? patientFullName
    : representative.fullName;

  const formatRelationshipForLetter = (raw: string, isSelf: boolean, lang: 'tl' | 'en') => {
    if (isSelf) return lang === 'tl' ? 'sarili' : 'myself';
    if (!raw || raw === 'Iba pa / Other') return lang === 'tl' ? 'kapamilya' : 'relative';
    if (raw.includes(' / ')) {
      const [tl, en] = raw.split(' / ');
      return lang === 'tl' ? tl.toLowerCase() : en.toLowerCase();
    }
    return raw;
  };

  const relationshipLabelTl = formatRelationshipForLetter(
    representative.relationshipToPatient,
    representative.isPatientHimself,
    'tl'
  );
  const relationshipLabelEn = formatRelationshipForLetter(
    representative.relationshipToPatient,
    representative.isPatientHimself,
    'en'
  );

  const billCheckNote = savedPhilHealthNeedsBillCheck(medicalCase) ? PHILHEALTH_BILL_CHECK_NOTE : '';
  const remainingBalance = amountThenBillCheck(medicalCase.netRemainingBalance.toLocaleString(), billCheckNote);
  const formalJustificationTl = `Ako po si ${representativeName}, lumalapit sa Kagalang-galang na Senado ng Pilipinas upang humingi ng tulong medikal sa pamamagitan ng Guarantee Letter (GL) para sa aking ${relationshipLabelTl} na si ${patientFullName}. Siya po ay kasalukuyang sumasailalim sa gamutan sa ${
    medicalCase.hospitalName || 'ospital'
  } dahil sa ${medicalCase.diagnosis || 'sakit'}. Ang aming natitirang babayarin matapos ang PhilHealth deduction ay humigit-kumulang ₱${remainingBalance} Dahil po sa kakapusan sa pananalapi, labis po kaming umaasa sa inyong tanggapan upang maibsan ang aming bayarin. Maraming salamat po sa inyong malasakit.`;

  const formalJustificationEn = `I am writing to formally request medical assistance via a Guarantee Letter (GL) from the Senate Public Assistance Office on behalf of my ${relationshipLabelEn}, ${patientFullName}. The patient is currently receiving treatment at ${
    medicalCase.hospitalName || 'the hospital'
  } for ${medicalCase.diagnosis || 'medical condition'}. Our remaining balance after PhilHealth case rate deductions stands at ₱${remainingBalance} Given our limited household financial resources, any assistance granted will go a long way in ensuring continued medical care. Thank you very much for your public service.`;

  const knownRelationship = RELATIONSHIP_OPTIONS.find((option) => option === representative.relationshipToPatient);
  const regionalRelationship = (lang: 'cebuano' | 'hil' | 'war' | 'ilocano', self: string, relative: string) => {
    if (representative.isPatientHimself) return self;
    if (knownRelationship === 'Iba pa / Other' || !representative.relationshipToPatient) return relative;
    return knownRelationship ? getRelationshipLabel(knownRelationship, lang).toLowerCase() : representative.relationshipToPatient;
  };
  const formalJustificationCeb = `Ako si ${representativeName}. Matinahurong nangayo ko og medikal nga tabang pinaagi sa Guarantee Letter (GL) gikan sa Senado sa Pilipinas para sa akong ${regionalRelationship('cebuano', 'kaugalingon', 'paryente')} nga si ${patientFullName}. Gitambalan siya karon sa ${medicalCase.hospitalName || 'ospital'} tungod sa ${medicalCase.diagnosis || 'sakit'}. Ang nahibiling bayranan human sa bawas sa PhilHealth kay mga ₱${remainingBalance} Tungod sa kakulang sa kuwarta sa among pamilya, dakong tabang ang bisan unsang suporta nga ikahatag sa inyong opisina. Daghang salamat sa inyong pag-atiman.`;
  const formalJustificationHil = `Ako si ${representativeName}. Matinahuron ako nga nagapangayo sang bulig medikal paagi sa Guarantee Letter (GL) halin sa Senado sang Pilipinas para sa akon ${regionalRelationship('hil', 'kaugalingon', 'paryente')} nga si ${patientFullName}. Ginabulong siya subong sa ${medicalCase.hospitalName || 'ospital'} tungod sa ${medicalCase.diagnosis || 'balatian'}. Ang nabilin nga balayran pagkatapos sang bawas sang PhilHealth mga ₱${remainingBalance} Tungod sa kakulang sang kuwarta sang amon pamilya, daku nga bulig ang bisan ano nga suporta nga mahatag sang inyo opisina. Madamo gid nga salamat sa inyo pag-atipan.`;
  const formalJustificationWar = `Ako hi ${representativeName}. Matinahuron nga naghahangyo ako hin bulig medikal pinaagi hin Guarantee Letter (GL) tikang ha Senado han Pilipinas para ha akon ${regionalRelationship('war', 'kalugaringon', 'paryente')} nga hi ${patientFullName}. Gintatambal hiya yana ha ${medicalCase.hospitalName || 'ospital'} tungod han ${medicalCase.diagnosis || 'sakit'}. An nabilin nga bayranon katapos ibanan han PhilHealth ngan han iba pa nga nailista nga ibanan mga ₱${remainingBalance} Tungod han kakulang han kwarta han amon pamilya, dako nga bulig an bisan ano nga suporta nga maihahatag han iyo opisina. Damo nga salamat han iyo pag-ataman.`;
  const formalJustificationIlo = `Siak ni ${representativeName}. Sipapakumbaba nga agkiddawak iti tulong medikal babaen iti Guarantee Letter (GL) manipud iti Senado ti Pilipinas para iti ${regionalRelationship('ilocano', 'bagik', 'kabagiak')} a ni ${patientFullName}. Agpapaagas ita iti ${medicalCase.hospitalName || 'ospital'} gapu iti ${medicalCase.diagnosis || 'sakit'}. Ti nabati a bayadan kalpasan ti maikkat ti PhilHealth ket agarup ₱${remainingBalance} Gapu iti kurang a kuarta ti pamiliami, dakkel a tulong ti aniaman a suporta a mabalin nga ited ti opisinayo. Agyamankami unay iti panangaywanyo.`;

  const justification = { taglish: formalJustificationTl, cebuano: formalJustificationCeb, hil: formalJustificationHil, war: formalJustificationWar, ilocano: formalJustificationIlo, en: formalJustificationEn }[language];

  const copyJustification = () => {
    navigator.clipboard.writeText(justification);
    setCopiedJustification(true);
    setTimeout(() => setCopiedJustification(false), 2000);
  };

  const sharedFamilyContext = {
    province: patient.address.province,
    cityMunicipality: patient.address.cityMunicipality,
    barangay: patient.address.barangay,
    region: patient.address.region,
    is4Ps: patient.is4PsBeneficiary,
    isPWD: patient.isPWD,
    isOFW: patient.isOFWOrDependent,
    isSoloParent: patient.isSoloParent ?? false,
    isSeniorCitizen: patient.isSeniorCitizen,
    monthlyIncome: patient.monthlyHouseholdIncome,
    sourcePillar: 'medical' as const,
  };
  const isMedicalSicknessCase = ['hospitalization', 'surgery_implants', 'dialysis', 'chemotherapy'].includes(medicalCase.category);
  const showEducationBridge = medicalCase.category === 'burial_funeral' || patient.is4PsBeneficiary || patient.isSoloParent || patient.socioeconomicClass === 'indigent';

  const emergencyGuides = (
    <MedicalEmergencyGuidesCard
      patient={patient}
      representative={representative}
      medicalCase={medicalCase}
      documents={documents}
      language={language}
      onOpenPrintForm={onOpenPrintForm}
      writesBlocked={writesBlocked}
    />
  );
  const bridgeCards = (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {shouldShowBurialGuide(medicalCase) && <CrossPillarBridgeCard pillar="worker"
        title={copy.funeralTitle[language]}
        description={copy.funeralSummary[language]}
        benefit={copy.funeralBenefit[language]}
        href="/manggagawa?scenario=funeral&bridge=1" context={sharedFamilyContext} language={language} />}
      {isMedicalSicknessCase && <CrossPillarBridgeCard pillar="worker"
        title={copy.sicknessTitle[language]}
        description={copy.sicknessSummary[language]}
        benefit={copy.sicknessBenefit[language]}
        href="/manggagawa?scenario=sickness&bridge=1" context={sharedFamilyContext} language={language} />}
      {patient.isOFWOrDependent && <CrossPillarBridgeCard pillar="worker"
        title={'OWWA Welfare Assistance Program (WAP)'}
        description={copy.owwaSummary[language]}
        benefit={copy.owwaBenefit[language]}
        href="/manggagawa?scenario=sickness&bridge=1" context={sharedFamilyContext} language={language} />}
      {showEducationBridge && <CrossPillarBridgeCard pillar="education"
        title={medicalCase.category === 'burial_funeral'
          ? copy.bereavedEducation[language]
          : copy.scholarshipTitle[language]}
        description={medicalCase.category === 'burial_funeral'
          ? copy.bereavedSummary[language]
          : copy.scholarshipSummary[language]}
        benefit={medicalCase.category === 'burial_funeral'
          ? copy.bereavedBenefit[language]
          : copy.scholarshipBenefit[language]}
        href="/edukasyon?bridge=1" context={sharedFamilyContext} language={language} />}
    </div>
  );
  const editDetailsButton = (
    <button
      type="button"
      onClick={() => {
        navigateToStep(2);
        setBannerError(null);
      }}
      className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring press-feedback w-full sm:w-auto"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{copy.edit[language]}</span>
    </button>
  );

  if (isFuneralOnlyCase) {
    return (
      <div className={`space-y-6 ${stepMotionClass}`}>
        {emergencyGuides}
        <ShareChecklistCard text={buildBurialShareText(language)} language={language} idPrefix="medical-share" />
        {bridgeCards}
        {editDetailsButton}
      </div>
    );
  }

  return (
        <div className={`space-y-6 ${stepMotionClass}`}>
          <QuickStartActionCard pillar="medical" language={language} scenario={medicalCase.category}
            organizationName={medicalCase.hospitalName} isPrivateHospital={medicalCase.hospitalType === 'private'}
            hasMalasakitCenter={medicalCase.hasMalasakitCenter} />
          {emergencyGuides}
          <PlainLanguageGlossaryCard pillar="medical" language={language} />

          {/* Summary Box */}
          <div className="bg-white border border-[#E2DFD6] rounded-2xl p-6 shadow-xs space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-950 border border-emerald-200 inline-block">
                    {copy.sequenceReady[language]}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveModal('infographic')}
                    className="min-h-[44px] px-3 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-950 font-bold text-xs border border-blue-200 shadow-2xs inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-ring"
                  >
                    <Layers className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                    <span>{copy.infographic[language]}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModal('lgu_congressional')}
                    className="min-h-[44px] px-3 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-950 font-bold text-xs border border-emerald-200 shadow-2xs inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-ring"
                  >
                    <Building2 className="w-4 h-4 text-emerald-800" aria-hidden="true" />
                    <span>{copy.lguAssistant[language]}</span>
                  </button>
                </div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  {medicalCase.hospitalType === 'private'
                    ? medicalCase.privateStrategy === 'transfer_referral'
                      ? copy.transferHeading[language]
                      : copy.privateRoadmap[language]
                    : copy.publicRoadmap[language]}
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl mt-1 leading-relaxed">
                  {engineCopy[language] === 'tl' ? triageResult.recommendedOrderSummaryTl : triageResult.recommendedOrderSummaryEn}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 shrink-0">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  {copy.estimate[language]}
                </div>
                <div className="tabular-nums text-lg font-bold text-emerald-800 mt-0.5">
                  {triageResult.estimatedCoverageRange}
                </div>
              </div>
            </div>

            {/* Official Assistance Stacking Sequence Architecture Display */}
            <div className="pt-5 border-t border-[#E2DFD6] space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  {copy.sequenceHeading[language]}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="min-w-0 space-y-2 relief-pillar motion-reduce:animate-none motion-reduce:delay-0" style={{ animationDelay: '0ms' }}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      1
                    </span>
                    <span className="text-xs font-bold text-slate-900">PhilHealth</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    {copy.philhealthSequence[language]}
                  </p>
                </div>

                <div className="min-w-0 space-y-2 relief-pillar motion-reduce:animate-none motion-reduce:delay-0" style={{ animationDelay: '50ms' }}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      2
                    </span>
                    <span className="text-xs font-bold text-slate-900">{copy.seniorPwd[language]}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    {copy.discountSequence[language]}
                  </p>
                </div>

                <div className="min-w-0 space-y-2 relief-pillar motion-reduce:animate-none motion-reduce:delay-0" style={{ animationDelay: '100ms' }}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      3
                    </span>
                    <span className="text-xs font-bold text-slate-900">Malasakit Center</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    {copy.malasakitSequence[language]}
                  </p>
                </div>

                <div className="min-w-0 space-y-2 relief-pillar motion-reduce:animate-none motion-reduce:delay-0" style={{ animationDelay: '150ms' }}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      4
                    </span>
                    <span className="text-xs font-bold text-slate-900">PCSO / PACe</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    {copy.glSequence[language]}
                  </p>
                </div>

                <div className="min-w-0 space-y-2 relief-pillar motion-reduce:animate-none motion-reduce:delay-0" style={{ animationDelay: '200ms' }}>
                  <div className="flex items-center gap-1.5">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      5
                    </span>
                    <span className="text-xs font-bold text-slate-900">{copy.cashLabel[language]}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed font-normal">
                    {copy.cashSequence[language]}
                  </p>
                </div>
              </div>
            </div>

            <SpecialtyBenefitGuidanceCards
              category={medicalCase.category}
              diagnosis={medicalCase.diagnosis}
              region={patient.address.region}
              province={patient.address.province}
              language={language}
            />

            {/* Admission Status Operational Guidance Banner */}
            {triageResult.admissionStatusGuidance && (
              <div className="p-4 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] text-xs text-slate-800 flex items-start gap-3 shadow-2xs">
                <ShieldCheck className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold uppercase tracking-wider text-blue-900 block text-xs">
                    {engineCopy[language] === 'tl' ? triageResult.admissionStatusGuidance.titleTl : triageResult.admissionStatusGuidance.titleEn}
                  </span>
                  <p className="leading-relaxed font-medium">
                    {engineCopy[language] === 'tl' ? triageResult.admissionStatusGuidance.adviceTl : triageResult.admissionStatusGuidance.adviceEn}
                  </p>
                </div>
              </div>
            )}

            {/* Instant Roadmap Search & Filter Bar */}
            <div className="space-y-2">
              <div className="relative">
                <label htmlFor="roadmap-search" className="sr-only">
                  {t.roadmapSearchPlaceholder}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="roadmap-search"
                    type="text"
                    autoComplete="off"
                    value={roadmapSearchQuery}
                    onChange={(e) => setRoadmapSearchQuery(e.target.value)}
                    placeholder={t.roadmapSearchPlaceholder}
                    className="w-full h-11 min-h-11 pl-10 pr-10 py-2.5 rounded-xl border border-[#E2DFD6] text-xs sm:text-sm bg-white text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                  {roadmapSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setRoadmapSearchQuery('')}
                      className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 rounded-lg focus-ring cursor-pointer"
                      aria-label={copy.clearSearch[language]}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* 1-Tap Quick Filter Chips for Non-Tech & Senior Users */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  {copy.filters[language]}
                </span>
                {[
                  { label: copy.filterAll[language], query: '' },
                  { label: 'PhilHealth', query: 'PhilHealth' },
                  { label: 'Malasakit', query: 'Malasakit' },
                  { label: 'PCSO', query: 'PCSO' },
                  { label: copy.filterSenate[language], query: 'Senado' },
                  { label: copy.filterDswd[language], query: 'DSWD' },
                  { label: 'PACe', query: 'PACe' },
                ].map((chip) => {
                  const isActive =
                    chip.query === '' ? !roadmapSearchQuery : roadmapSearchQuery.toLowerCase() === chip.query.toLowerCase();
                  return (
                    <button
                      key={chip.label}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setRoadmapSearchQuery(chip.query)}
                      className={`min-h-[44px] px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer focus-ring ${
                        isActive
                          ? 'bg-blue-900 text-white border-blue-900 shadow-2xs'
                          : 'bg-white hover:bg-stone-50 text-slate-700 border-[#E2DFD6]'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Critical Warnings if any */}
            {triageResult.criticalWarningsEn.length > 0 && (
              <div className="border-t border-slate-200 pt-3 space-y-2">
                {(engineCopy[language] === 'tl' ? triageResult.criticalWarningsTl : triageResult.criticalWarningsEn
                ).map((w, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Public vs. Private Hospital Customization Card */}
          {medicalCase.hospitalType !== 'private' ? (
            /* PUBLIC HOSPITALS (DOH / LGU): In-Situ Malasakit Center Desk Card */
            matchedMalasakitCenter ? (
              <div className="bg-white rounded-2xl border border-[#E2DFD6] p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-900 text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <Building className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {copy.onsiteDesk[language]}
                        </h3>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300">
                          {copy.matchedFacility[language]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 font-medium">
                        {matchedMalasakitCenter.hospitalType}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block text-xs">
                      {matchedMalasakitCenter.hospitalName}
                    </span>
                    <div className="flex items-start gap-1.5 text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-blue-900 shrink-0 mt-0.5" />
                      <span>{matchedMalasakitCenter.address} ({matchedMalasakitCenter.provinceOrCity})</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <span className="font-bold text-slate-900 block text-xs">
                      {copy.hours[language]}
                    </span>
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Clock className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                      <span>{matchedMalasakitCenter.operatingHours}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={`tel:${parseDialableNumber(matchedMalasakitCenter.contactNumber)}`}
                    className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                  >
                    <Phone className="w-4 h-4" />
                    <span>
                      {`${copy.callDesk[language]} ${matchedMalasakitCenter.contactNumber}`}
                    </span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopyCenterPhone(matchedMalasakitCenter.contactNumber)}
                    className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                  >
                    {copiedCenterPhone ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span>{copy.copied[language]}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-slate-600" />
                        <span>{copy.copyPhone[language]}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigateToTab('print_forms')}
                    className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-blue-900 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                  >
                    <Printer className="w-4 h-4 text-blue-900" />
                    <span>{copy.printMalasakit[language]}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Building className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>
                    {({
                       taglish: `Magtungo sa Medical Social Services ng ${medicalCase.hospitalName || 'ospital'} para sa DOH-MAIP zero-billing evaluation.`,
                       cebuano: `Adto sa Medical Social Services sa ${medicalCase.hospitalName || 'ospital'} aron masusi sa DOH-MAIP kon mahimong walay mabiling bayranan.`,
                       hil: `Kadto sa Medical Social Services sang ${medicalCase.hospitalName || 'ospital'} agod mausisa sang DOH-MAIP kon mahimo nga wala sing mabilin nga balayran.`,
                       war: `Kadto ha Medical Social Services han ${medicalCase.hospitalName || 'ospital'} basi masusi han DOH-MAIP kon may bulig para ha nabilin nga bayranon.`,
                       ilocano: `Mapan iti Medical Social Services ti ${medicalCase.hospitalName || 'ospital'} tapno sukimaten ti DOH-MAIP no mabalin nga awan ti mabati a bayadan.`,
                       en: `Visit the Medical Social Services of ${medicalCase.hospitalName || 'the hospital'} for DOH-MAIP zero-billing evaluation.`,
                     } satisfies Record<Language, string>)[language]}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('malasakit')}
                  className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring shrink-0 self-start sm:self-auto"
                >
                  <span>{copy.malasakitDirectory[language]}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )
          ) : medicalCase.privateStrategy === 'transfer_referral' ? (
            /* PRIVATE HOSPITALS (transfer_referral): 5-Stage Inter-Hospital Transfer Playbook */
            <div className="bg-white rounded-2xl border border-[#E2DFD6] p-6 shadow-xs space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900">
                    {transferPlaybookCopy.title[language]}
                  </h3>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-950 border border-emerald-300">
                    {copy.protocol[language]}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {transferPlaybookCopy.description[language]}
                </p>
              </div>

              <div className="space-y-4">
                {/* Stage 1 */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      1
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      {transferPlaybookCopy.stabilizationTitle[language]}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pl-8">
                    {transferPlaybookCopy.stabilization[language]}
                  </p>
                </div>

                {/* Stage 2 */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      2
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      {transferPlaybookCopy.recordsTitle[language]}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pl-8">
                    {transferPlaybookCopy.records[language]}
                  </p>
                </div>

                {/* Stage 3 */}
                <div className="p-4 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] text-slate-800 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      3
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {t.transferHotline}
                      </h4>
                      <p className="text-xs text-slate-600">
                        {t.transferDeskHint}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1 pl-8">
                    {transferReferralHospitals.map((target, idx) => (
                      <div key={idx} className="p-3 bg-white rounded-xl border border-slate-200 space-y-1.5 flex flex-col justify-between">
                        <div>
                          <div className="font-bold text-xs text-slate-900 leading-tight">{target.name}</div>
                          <div className="text-xs text-slate-500 font-normal">{target.description[language]}</div>
                          <div className="text-xs font-mono font-bold text-blue-900 mt-1">{target.phone}</div>
                        </div>
                        <div className="pt-1 flex items-center gap-1.5">
                          <a
                            href={`tel:${parseDialableNumber(target.phone)}`}
                            className="min-h-[44px] h-11 px-3 py-2 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs shadow-2xs transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer focus-ring flex-1"
                          >
                            <Phone className="w-3.5 h-3.5 text-blue-900" />
                            <span>{transferPlaybookCopy.call[language]}</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Stage 4 */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      4
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      {transferPlaybookCopy.transportTitle[language]}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pl-8">
                    {transferPlaybookCopy.transport[language]}
                  </p>
                </div>

                {/* Stage 5 */}
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      5
                    </span>
                    <h4 className="text-sm font-bold text-emerald-950">
                      {transferPlaybookCopy.registerTitle[language]}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed pl-8">
                    {transferPlaybookCopy.register[language]}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* PRIVATE HOSPITALS (gl_stacking): Gabay sa Pribadong Ospital (What's In & What's Out) Card */
            <div className="bg-white rounded-2xl border border-[#E2DFD6] p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      {copy.privateGuide[language]}
                    </h3>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-950 border border-blue-200">
                      RA 11463 & RA 9439
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {copy.privateGuideDescription[language]}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveModal('transfer_rights')}
                    className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                  >
                    <Ambulance className="w-4 h-4 text-emerald-700" />
                    <span>{copy.transferGuide[language]}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateToTab('print_forms')}
                    className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-blue-900 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                  >
                    <Printer className="w-4 h-4 text-blue-900" />
                    <span>{copy.print[language]}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* ❌ Hindi Saklaw */}
                <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-rose-900 font-bold text-xs uppercase tracking-wider">
                    <span className="w-5 h-5 rounded-full bg-rose-200 text-rose-800 flex items-center justify-center text-xs">✕</span>
                    <span>{copy.notCovered[language]}</span>
                  </div>
                  <ul className="text-xs text-slate-700 space-y-2 leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.noDeskTitle[language]}</strong> {copy.noDeskDesc[language]}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.noNbbTitle[language]}</strong> {copy.noNbbDesc[language]}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-rose-600 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.professionalFeesTitle[language]}</strong> {copy.professionalFeesDesc[language]}
                      </span>
                    </li>
                  </ul>
                </div>

                {/* ✅ May Karapatan */}
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs uppercase tracking-wider">
                    <span className="w-5 h-5 rounded-full bg-emerald-200 text-emerald-800 flex items-center justify-center text-xs">✓</span>
                    <span>{copy.rights[language]}</span>
                  </div>
                  <ul className="text-xs text-slate-700 space-y-2 leading-relaxed">
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums text-emerald-700 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.seniorDiscountTitle[language]}</strong> {copy.seniorDiscountDesc[language]}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums text-emerald-700 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.caseRatesTitle[language]}</strong> {copy.caseRatesDesc[language]}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums text-emerald-700 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.pcsoGlTitle[language]}</strong> {copy.pcsoGlDesc[language]}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums text-emerald-700 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.paceGlTitle[language]}</strong> {copy.paceGlDesc[language]}
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="tabular-nums text-emerald-700 font-bold shrink-0">•</span>
                      <span>
                        <strong>{copy.dswdCashTitle[language]}</strong> {copy.dswdCashDesc[language]}
                      </span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* 🛡️ Proteksyon: Promissory Note Literacy under RA 9439 */}
              <div className="p-4 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] text-xs text-slate-800 flex items-start gap-3 shadow-2xs">
                <ShieldCheck className="w-5 h-5 text-blue-900 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <span className="font-bold uppercase tracking-wider text-blue-900 block text-xs">
                    {copy.detentionTitle[language]}
                  </span>
                  <p className="leading-relaxed">
                    {copy.detentionDescription[language]}
                  </p>
                </div>
              </div>
            </div>
          )}

          <PrintablePacketCallout language={language} title={copy.packetTitle[language]} description={copy.packetDescription[language]} buttonLabel={copy.printPacket[language]} onPrint={() => onNavigateToTab('print_forms')} />

          {/* Stacking Steps List with Consolidated Agency Trackers */}
          <div className="space-y-4">
            {(() => {
              const query = roadmapSearchQuery.trim().toLowerCase();
              const filteredSteps = query
                ? triageResult.steps.filter((s) => {
                    const agencyMatch = s.agencyName.toLowerCase().includes(query);
                    const titleTlMatch = s.actionTitleTl.toLowerCase().includes(query);
                    const titleEnMatch = s.actionTitleEn.toLowerCase().includes(query);
                    const explTlMatch = s.explanationTl.toLowerCase().includes(query);
                    const explEnMatch = s.explanationEn.toLowerCase().includes(query);
                    const targetMatch = (s.targetExpense || '').toLowerCase().includes(query);
                    return agencyMatch || titleTlMatch || titleEnMatch || explTlMatch || explEnMatch || targetMatch;
                  })
                : triageResult.steps;

              if (filteredSteps.length === 0) {
                return (
                  <div className="p-8 text-center bg-white rounded-2xl border border-[#E2DFD6] space-y-2">
                    <p className="text-sm font-bold text-slate-800">
                      {({
                         taglish: `Walang nakitang tulong para sa "${roadmapSearchQuery}"`,
                         cebuano: `Walay nakit-ang lakang sa tabang para sa "${roadmapSearchQuery}"`,
                         hil: `Wala sing nakita nga tikang sa bulig para sa "${roadmapSearchQuery}"`,
                         war: `Waray nakit-an nga lakang ha bulig para ha "${roadmapSearchQuery}"`,
                         ilocano: `Awan ti nasarakan a tukad ti tulong para iti "${roadmapSearchQuery}"`,
                         en: `No assistance steps found matching "${roadmapSearchQuery}"`,
                       } satisfies Record<Language, string>)[language]}
                    </p>
                    <p className="text-xs text-slate-500">
                      {copy.searchHint[language]}
                    </p>
                    <button
                      type="button"
                      onClick={() => setRoadmapSearchQuery('')}
                      className="mt-2 text-xs font-bold text-blue-900 underline cursor-pointer"
                    >
                      {copy.showAll[language]}
                    </button>
                  </div>
                );
              }

              return filteredSteps.map((step) => (
                <div
                  key={step.stepNumber}
                  className="bg-white rounded-2xl border border-[#E2DFD6] p-6 shadow-xs transition-all hover:border-blue-300"
                >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                      #{step.stepNumber}
                    </div>
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
                        {step.agencyName}
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-1">
                        {engineCopy[language] === 'tl' ? step.actionTitleTl : step.actionTitleEn}
                      </h3>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600 pl-11 sm:pl-0">
                    <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <Clock className="w-4 h-4 text-blue-900" />
                      {step.estimatedTime}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed pl-11 font-normal">
                  {engineCopy[language] === 'tl' ? step.explanationTl : step.explanationEn}
                </p>

                {/* Consolidated Tracker: PCSO 7:00 AM Queue Window & 2.0MB Single-PDF Checklist */}
                {step.agencyId === 'pcso_map' && (
                  <div className="pl-11 mt-4 space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                            {copy.philippineTime[language]}
                          </div>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                              isMorningQueueWindow
                                ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                                : 'bg-amber-100 text-amber-950 border-amber-300'
                            }`}
                          >
                            {isMorningQueueWindow ? copy.activeQueue[language] : copy.closedQueue[language]}
                          </span>
                        </div>
                        <div className="text-xl font-bold text-slate-900 mt-1">{phTime || copy.loading[language]}</div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed font-normal">
                          {isMorningQueueWindow
                            ? copy.pcsoOpen[language]
                            : copy.pcsoHours[language]}
                        </p>
                      </div>

                      <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                        <div className="text-xs font-bold uppercase tracking-wider text-emerald-950">
                          {copy.singlePdf[language]}
                        </div>
                        <ul className="text-xs text-slate-700 space-y-1 list-disc list-inside font-normal">
                          <li>{copy.abstract[language]}</li>
                          <li>{copy.soa[language]}</li>
                          <li>{copy.governmentId[language]}</li>
                          <li>{copy.authorization[language]}</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Consolidated Tracker: Senate Assist 90-Day Policy & 1-Click Justification */}
                {step.agencyId === 'senate_assist' && (
                  <div className="pl-11 mt-4 space-y-3">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            {copy.requestLetter[language]}
                          </span>
                          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-950 border border-blue-200">
                            {copy.cooldownLabel[language]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={copyJustification}
                          className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring self-start sm:self-auto"
                        >
                          {copiedJustification ? (
                            <>
                              <Check className="w-4 h-4 text-emerald-600" />
                              <span>{copy.copied[language]}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4 text-slate-600" />
                              <span>{copy.copyLetter[language]}</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-xs text-slate-700 italic bg-white p-3.5 rounded-lg border border-slate-200 leading-relaxed font-normal">
                        &ldquo;{justification}&rdquo;
                      </p>
                      <p className="text-xs text-slate-600 font-normal">
                        {copy.cooldownHint[language]}
                      </p>
                    </div>
                  </div>
                )}

                {/* Consolidated Tracker: PACe Malacañang Transmittal Guide */}
                {step.agencyId === 'pace_op' && (
                  <div className="pl-11 mt-4 space-y-3">
                    <div className="p-4 rounded-xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] text-slate-800 space-y-2">
                      <div className="flex items-center gap-2">
                        <Landmark className="w-4 h-4 text-blue-900" />
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                          {copy.paceGuide[language]}
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-white text-slate-800 border border-[#E2DFD6]">
                          {copy.paceBill[language]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed font-normal">
                        {copy.paceHint[language]}
                      </p>
                    </div>
                  </div>
                )}

                {/* Target Expense & Standardized Action Launchers */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-200 pl-11">
                  <div className="text-xs text-slate-600">
                    <span className="font-bold text-slate-800">{copy.targetExpense[language]}</span>{' '}
                    {step.targetExpense}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* PCSO Actions */}
                    {step.agencyId === 'pcso_map' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveModal('pcso')}
                          className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <HeartHandshake className="w-4 h-4" />
                          <span>{copy.pcsoAssistant[language]}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <a
                          href="https://www.pcso.gov.ph"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <span>{copy.pcsoPortal[language]}</span>
                          <ExternalLink className="w-4 h-4 text-slate-600" />
                        </a>
                      </>
                    )}

                    {/* Senate Actions */}
                    {step.agencyId === 'senate_assist' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveModal('senate')}
                          className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          <span>{copy.senateHelper[language]}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <a
                          href="https://assist.senate.gov.ph"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <span>{copy.senatePortal[language]}</span>
                          <ExternalLink className="w-4 h-4 text-slate-600" />
                        </a>
                      </>
                    )}

                    {/* PACe Actions */}
                    {step.agencyId === 'pace_op' && (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveModal('pace')}
                          className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <Landmark className="w-4 h-4 text-amber-300" />
                          <span>{copy.paceTools[language]}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <a
                          href="mailto:pace@op.gov.ph"
                          className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <span>{copy.paceEmail[language]}</span>
                          <ExternalLink className="w-4 h-4 text-slate-600" />
                        </a>
                      </>
                    )}

                    {/* Malasakit Actions */}
                    {step.agencyId === 'doh_malasakit' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigateToTab('print_forms')}
                          className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <Printer className="w-4 h-4" />
                          <span>{copy.print[language]}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigateToTab('malasakit')}
                          className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                        >
                          <span>{copy.browseDesks[language]}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </>
                    )}

                    {/* DSWD Actions */}
                    {step.agencyId === 'dswd_aics' && (
                      <button
                        type="button"
                        onClick={() => onNavigateToTab('print_forms')}
                        className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                      >
                        <Printer className="w-4 h-4" />
                        <span>{copy.printDswd[language]}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ));
          })()}
        </div>

          {/* Required Documents Checklist with 1-Tap Web Share */}
          {triageResult.allRequiredDocuments && triageResult.allRequiredDocuments.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#E2DFD6] p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-blue-600 shrink-0" />
                    <h3 className="text-base sm:text-lg font-bold text-slate-900">
                      {copy.documentsHeading[language]}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-600 max-w-2xl">
                    {copy.documentsHint[language]}
                  </p>
                </div>
              </div>

              <ShareChecklistCard text={medicalShareText} language={language} idPrefix="medical-share" />

              {/* Checklist Items Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {triageResult.allRequiredDocuments.map((docType) => {
                  const slot = DOCUMENT_SLOTS.find((s) => s.type === docType);
                  const isUploaded = documents.some((d) => d.docType === docType);
                  const regionalDocument = regionalDocuments[docType]?.[language];
                  const title = regionalDocument?.[0] ?? (engineCopy[language] === 'tl' ? slot?.labelTl : slot?.labelEn) ?? docType;
                  const helper = regionalDocument?.[1] ?? (engineCopy[language] === 'tl' ? slot?.helperTl : slot?.helperEn);

                  return (
                    <div
                      key={docType}
                      className={`p-3.5 rounded-xl border transition-all flex items-start gap-3 ${
                        isUploaded
                          ? 'bg-emerald-50/60 border-emerald-200'
                          : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      <div
                        className={
                          isUploaded
                            ? 'w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold bg-emerald-600 text-white'
                            : 'w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold bg-slate-200 text-slate-600'
                        }
                      >
                        {isUploaded ? '✓' : '•'}
                      </div>
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 leading-tight">
                            {title}
                          </span>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              isUploaded
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {isUploaded
                              ? copy.ready[language]
                              : copy.required[language]}
                          </span>
                        </div>
                        {helper && (
                          <p className="text-xs text-slate-500 leading-relaxed font-normal">
                            {helper}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Action Navigation Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/80 p-5 rounded-2xl border border-slate-200">
            {editDetailsButton}

            <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onNavigateToTab('print_forms')}
                className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring w-full sm:w-auto"
              >
                <Printer className="w-4 h-4" />
                <span>{copy.printPdf[language]}</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigateToTab('vault')}
                className="min-h-[44px] h-11 px-4 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring w-full sm:w-auto"
              >
                <span>{t.navVault}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          {bridgeCards}
          <details className="rounded-2xl border border-[#E2DFD6] bg-white">
            <summary className="min-h-[44px] cursor-pointer p-4 font-semibold text-slate-900 focus-ring">{t.medicalToolsOptional}</summary>
            <div className="space-y-4 border-t border-[#E2DFD6] p-4">
              <GenericPrescriptionGuideCard language={language} />
              <GLCooldownTrackerCard medicalCase={medicalCase} applications={localApplications}
                onSaveApplications={handleSaveApplications} language={language} />
              <TreatmentQuotaTrackerCard medicalCase={medicalCase} language={language} />
            </div>
          </details>
        </div>

  );
}
