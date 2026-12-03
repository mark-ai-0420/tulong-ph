import React from 'react';

import { ArrowLeft, Printer, AlertTriangle, X, Phone } from 'lucide-react';
import { PatientProfile, RepresentativeProfile, MedicalCase, StoredDocument, ApplicationRecord } from '@/types/assistance';

import { Language, translations } from '@/lib/i18n';
import { CivicDialog } from '@/components/shared/CivicDialog';
import { PCSOAssistant } from '../PCSOAssistant';
import { SenateAssistant } from '../SenateAssistant';
import { PACEAssistant } from '../PACEAssistant';

import { LGUAndCongressionalAssistant } from '../LGUAndCongressionalAssistant';
import { StackingInfographic } from '../StackingInfographic';

import { parseDialableNumber } from '@/lib/phoneUtils';

const copy = {
  lguTitle: {
    taglish: 'Assistant para sa LGU at Congressional GL',
    cebuano: "Giya sa GL gikan sa LGU ug Kongreso",
    hil: "Giya sa GL halin sa LGU kag Kongreso",
    war: "Giya ha GL tikang ha LGU ngan Kongreso",
    ilocano: "Giya iti GL manipud iti LGU ken Kongreso",
    en: 'LGU and Congressional GL Assistant',
  },
  infographicTitle: {
    taglish: "Limang Hakbang sa Paghingi ng Tulong Medikal",
    cebuano: "Lima ka Lakang sa Pagpangayo og Medikal nga Tabang",
    hil: "Lima ka Tikang sa Pagpangayo sang Bulig Medikal",
    war: "Lima nga Lakang ha Paghangyo hin Bulig Medikal",
    ilocano: "Lima a Tukad iti Panagkiddaw iti Tulong Medikal",
    en: "Five Steps for Seeking Medical Aid",
  },
  pcsoDesc: {
    taglish: 'Live Philippine Time tracker para sa 7:00 AM queue, 2.0MB single-PDF compliance, at opisyal na gabay.',
    cebuano: "Oras sa Pilipinas para sa alas 7:00 sa buntag nga pila, giya sa usa ka PDF nga dili molapas og 2.0MB, ug opisyal nga mga instruksiyon.",
    hil: "Oras sa Pilipinas para sa pila sa alas 7:00 sang aga, giya sa isa ka PDF nga indi magsobra sa 2.0MB, kag opisyal nga mga instruksiyon.",
    war: "Giya ha pag-andam hin usa la nga PDF nga diri malabaw hin 2.0MB. Kitaa an opisyal nga portal han PCSO para ha presente nga oras han pagpasa.",
    ilocano: "Oras ti Pilipinas para iti pilia iti alas 7:00 iti bigat, giya iti maysa a PDF a saan a lumabes iti 2.0MB, ken opisial nga instruksion.",
    en: 'Live Philippine Standard Time tracker for the 7:00 AM queue, 2.0MB PDF compliance, and official guidance.',
  },
  senateDesc: {
    taglish: 'Pre-formatted Guarantee Letter (GL) request letter, 90-day cooldown tracker, at record keeper.',
    cebuano: "Andam nga sulat sa pagpangayo og Guarantee Letter (GL), giya sa 90 ka adlaw nga paghulat, ug talaan sa mga aplikasyon.",
    hil: "Nahanda nga sulat sa pagpangayo sang Guarantee Letter (GL), giya sa 90 ka adlaw nga paghulat, kag listahan sang mga aplikasyon.",
    war: "Andam nga surat ha paghangyo hin Guarantee Letter (GL), giya ha 90 ka adlaw nga paghulat, ngan lista han mga aplikasyon.",
    ilocano: "Nakasagana a surat ti kiddaw iti Guarantee Letter (GL), giya iti 90 nga aldaw a panaguray, ken listaan dagiti aplikasion.",
    en: 'Pre-formatted Guarantee Letter (GL) request letter, 90-day cooldown policy tracker, and record keeper.',
  },
  paceDesc: {
    taglish: 'Pre-formatted na liham sa Pangulo ng Pilipinas, opisyal na requirements, at PACe filing channels para sa malalaking bill.',
    cebuano: "Andam nga sulat para sa Presidente sa Pilipinas, listahan sa mga dokumento, ug mga paagi sa pagsumite sa PACe para sa dagkong bayranan.",
    hil: "Nahanda nga sulat sa Presidente sang Pilipinas, listahan sang mga dokumento, kag mga paagi sa pagpasa sa PACe para sa dalagku nga balayran.",
    war: "Andam nga surat para ha Presidente han Pilipinas, lista han mga dokumento, ngan paagi han pagpasa ha PACe para ha dagko nga bayranon.",
    ilocano: "Nakasagana a surat iti Presidente ti Pilipinas, listaan dagiti dokumento, ken dagiti wagas ti panangipasa iti PACe para iti dadakkel a bayadan.",
    en: 'Pre-formatted request letter to the President, documentary checklist, and direct PACe Malacañang submission channels.',
  },
  lguDesc: {
    taglish: 'Gumawa ng pormal na liham para sa Mayor, Governor, o kinatawan at i-coordinate ang bawat GL sa ospital.',
    cebuano: "Andama ang pormal nga sulat para sa Mayor, Gobernador, o Kinatawan ug ipakigsabot sa ospital ang matag GL.",
    hil: "Ihanda ang pormal nga sulat sa Alkalde, Gobernador, ukon Representante kag ipakig-istorya sa ospital ang tagsa ka GL.",
    war: "Pag-andam hin pormal nga surat para ha Alkalde, Gobernador, o Representante ngan pakig-istorya ha ospital parte han tagsa nga GL.",
    ilocano: "Isagana ti pormal a surat iti Mayor, Gobernador, wenno Representante ken makitungtong iti ospital maipanggep iti tunggal GL.",
    en: 'Prepare a formal letter for a Mayor, Governor, or Representative and coordinate each GL with the hospital.',
  },
  infographicDesc: {
    taglish: "Karaniwang sinusundan ito ng billing at MSWD ng ospital, depende sa pagsusuri ng inyong kaso.",
    cebuano: "Mao kini ang kasagarang han-ay sa billing ug MSWD sa ospital, depende sa pagsusi sa inyong kaso.",
    hil: "Amo ini ang masami nga ginasunod sang billing kag MSWD sang ospital, depende sa pag-usisa sang inyo kaso.",
    war: "Ini an kasagaran nga ginsusunod han billing ngan MSWD han ospital, depende ha pagsusi han iyo kaso.",
    ilocano: "Daytoy ti gagangay a suroten ti billing ken MSWD ti ospital, depende iti panagsukimat iti kasoyo.",
    en: "Hospital billing and MSWD desks commonly follow this sequence, subject to assessment of your case.",
  },
  back: {
    taglish: 'Bumalik sa Roadmap',
    cebuano: "Balik sa Giya sa Tabang",
    hil: "Balik sa Giya sa Bulig",
    war: "Balik ha Giya ha Bulig",
    ilocano: "Agsubli iti Giya ti Tulong",
    en: 'Back to Roadmap',
  },
  transferAdvisory: {
    taglish: 'Mahalagang Paalala sa Paglipat',
    cebuano: "Hinungdanong Pahimangno sa Pagbalhin",
    hil: "Importante nga Pahanumdom sa Pagsaylo",
    war: "Importante nga Pahinumdom ha Pagbalhin",
    ilocano: "Napateg a Palagip iti Panagakar",
    en: 'Critical Transfer Advisory',
  },
  transferAdvisoryDesc: {
    taglish: 'Ang layunin ng transfer playbook na ito ay mailipat nang ligtas at legal ang pasyente mula sa pribadong ospital patungo sa pampublikong tertiary center bago tuluyang mabaon sa utang (lalo na sa ICU at ventilators). Basahin at sundin ang 5 sunod-sunod na yugto sa ibaba.',
    cebuano: "Kini nga giya alang sa luwas ug legal nga pagbalhin sa pasyente gikan sa pribadong ospital ngadto sa pampublikong tertiary hospital aron malikayan ang dakong utang, ilabi na sa ICU ug paggamit og ventilator. Sunda ang lima ka lakang sa ubos.",
    hil: "Ini nga giya para sa luwas kag legal nga pagsaylo sang pasyente halin sa pribado nga ospital pakadto sa pampubliko nga tertiary hospital agod malikawan ang daku nga utang, ilabi na sa ICU kag paggamit sang ventilator. Sunda ang lima ka tikang sa idalom.",
    war: "Ini nga giya para ha talwas ngan legal nga pagbalhin han pasyente tikang ha pribado nga ospital ngadto ha publiko nga tertiary hospital basi malikyan an dako nga utang, labi na ha ICU ngan paggamit hin ventilator. Sunda an lima nga lakang ha ubos.",
    ilocano: "Daytoy a giya ket para iti natalged ken legal a panagakar ti pasiente manipud iti pribado nga ospital agingga iti publiko a tertiary hospital tapno maliklikan ti dakkel nga utang, nangruna iti ICU ken panagusar iti ventilator. Suroten dagiti lima a tukad iti baba.",
    en: 'This transfer playbook guides safe and lawful inter-hospital transfer from a private hospital to a public tertiary specialty center to stop catastrophic debt accumulation (especially in ICU care). Follow the 5 stages sequentially below.',
  },
  print: {
    taglish: 'I-print ang Pre-Filled Forms',
    cebuano: "I-print ang Napun-an nang mga Form",
    hil: "I-print ang Napun-an na nga mga Form",
    war: "I-print an mga Napun-an na nga Porma",
    ilocano: "I-print dagiti Form a Nagsuratanen",
    en: 'Print Pre-Filled Forms',
  },
  return: {
    taglish: 'Isara at Bumalik',
    cebuano: "Isira ug Balik",
    hil: "Sirad-i kag Balik",
    war: "Isara ngan Balik",
    ilocano: "Irikep ken Agsubli",
    en: 'Close and Return',
  },
  pcsoBadge: {
    taglish: "PCSO MAP DIRECT ASSISTANT",
    cebuano: "GIYA SA PCSO MAP",
    hil: "GIYA SA PCSO MAP",
    war: "GIYA HA PCSO MAP",
    ilocano: "GIYA ITI PCSO MAP",
    en: "PCSO MAP DIRECT ASSISTANT",
  },
  senateBadge: {
    taglish: "SENATE SPAO 90-DAY TRACKER",
    cebuano: "TALAAN SA 90 KA ADLAW SA SENATE SPAO",
    hil: "LISTAHAN SANG 90 KA ADLAW SA SENATE SPAO",
    war: "LISTA HAN 90 KA ADLAW HA SENATE SPAO",
    ilocano: "LISTAAN TI 90 NGA ALDAW ITI SENATE SPAO",
    en: "SENATE SPAO 90-DAY TRACKER",
  },
  lguBadge: {
    taglish: "LGU & CONGRESSIONAL MEDICAL ASSISTANCE",
    cebuano: "MEDIKAL NGA TABANG SA LGU UG KONGRESO",
    hil: "BULIG MEDIKAL SANG LGU KAG KONGRESO",
    war: "BULIG MEDIKAL HAN LGU NGAN KONGRESO",
    ilocano: "TULONG MEDIKAL TI LGU KEN KONGRESO",
    en: "LGU & CONGRESSIONAL MEDICAL ASSISTANCE",
  },
  transferBadge: {
    taglish: "EMERGENCY TRANSFER PROTOCOL (RA 8344 / RA 10932)",
    cebuano: "GIYA SA EMERHENSIYANG PAGBALHIN (RA 8344 / RA 10932)",
    hil: "GIYA SA EMERHENSYA NGA PAGSAYLO (RA 8344 / RA 10932)",
    war: "GIYA HA PAGBALHIN KON MAY EMERHENSIYA (RA 8344 / RA 10932)",
    ilocano: "GIYA ITI EMERHENSIA A PANAGAKAR (RA 8344 / RA 10932)",
    en: "EMERGENCY TRANSFER PROTOCOL (RA 8344 / RA 10932)",
  },
  infographicBadge: {
    taglish: "MALAYANG GABAY NG TULONGPH",
    cebuano: "INDEPENDIYENTENG GIYA SA TULONGPH",
    hil: "INDEPENDIYENTE NGA GIYA SANG TULONGPH",
    war: "INDEPENDYENTE NGA GIYA HAN TULONGPH",
    ilocano: "NAWAYA A GIYA TI TULONGPH",
    en: "INDEPENDENT TULONGPH GUIDE",
  },
  pcsoTitle: {
    taglish: "PCSO Medical Assistance Program (MAP) Assistant",
    cebuano: "Giya sa PCSO Medical Assistance Program (MAP)",
    hil: "Giya sa PCSO Medical Assistance Program (MAP)",
    war: "Giya ha PCSO Medical Assistance Program (MAP)",
    ilocano: "Giya iti PCSO Medical Assistance Program (MAP)",
    en: "PCSO Medical Assistance Program (MAP) Assistant",
  },
  senateTitle: {
    taglish: "Senate Public Assistance Office (SPAO) Tracker",
    cebuano: "Talaan sa Senate Public Assistance Office (SPAO)",
    hil: "Listahan sang Senate Public Assistance Office (SPAO)",
    war: "Lista han Senate Public Assistance Office (SPAO)",
    ilocano: "Listaan ti Senate Public Assistance Office (SPAO)",
    en: "Senate Public Assistance Office (SPAO) Tracker",
  },
} satisfies Record<string, Record<Language, string>>;

export const transferPlaybookCopy = {
  title: {
    taglish: '5-Stage Inter-Hospital Transfer Playbook (Zero-Bankruptcy Route)',
    cebuano: "Lima ka Lakang sa Pagbalhin og Ospital",
    hil: "Lima ka Tikang sa Pagsaylo sang Ospital",
    war: "Lima nga Lakang ha Pagbalhin hin Ospital",
    ilocano: "Lima a Tukad ti Panagakar iti Sabali nga Ospital",
    en: '5-Stage Inter-Hospital Transfer Playbook (Zero-Bankruptcy Route)',
  },
  description: {
    taglish: 'Hakbang-hakbang na gabay para sa ligtas at legal na paglipat mula pribado patungo sa pampublikong specialty hospital upang maiwasan ang nakalulubog na utang sa ICU.',
    cebuano: "Sunod-sunod nga giya sa luwas ug legal nga pagbalhin gikan sa pribado ngadto sa pampublikong specialty hospital aron malikayan ang dakong utang sa ICU.",
    hil: "Sunod-sunod nga giya sa luwas kag legal nga pagsaylo halin sa pribado pakadto sa pampubliko nga specialty hospital agod malikawan ang daku nga utang sa ICU.",
    war: "Sunod-sunod nga giya ha talwas ngan legal nga pagbalhin tikang ha pribado ngadto ha publiko nga espesyal nga ospital basi malikyan an dako nga utang ha ICU.",
    ilocano: "Agsasaruno a giya iti natalged ken legal a panagakar manipud iti pribado agingga iti publiko a specialty hospital tapno maliklikan ti dakkel nga utang iti ICU.",
    en: 'Step-by-step clinical and administrative roadmap for emergency inter-hospital transfer to public tertiary centers to halt runaway private debt.',
  },
  stabilizationTitle: {
    taglish: 'Stage 1: Clinical Stabilization Clearance (RA 8344 / RA 10932)',
    cebuano: "Lakang 1: Sertipiko nga Luwas Ibalhin ang Pasyente (RA 8344 / RA 10932)",
    hil: "Tikang 1: Sertipiko nga Luwas Isaylo ang Pasyente (RA 8344 / RA 10932)",
    war: "Lakang 1: Sertipiko nga Talwas Ibalhin an Pasyente (RA 8344 / RA 10932)",
    ilocano: "Tukad 1: Sertipiko a Natalged nga Iyakar ti Pasiente (RA 8344 / RA 10932)",
    en: 'Stage 1: Clinical Stabilization Clearance (RA 8344 / RA 10932)',
  },
  stabilization: {
    taglish: 'Ayon sa batas (RA 8344 na inamyendahan ng RA 10932), bawal tanggihan o harangin ang pasyente para sa emergency stabilization kahit walang paunang deposito. Humingi sa attending physician ng "Fit to Transfer" certification bago mag-arrange ng biyahe.',
    cebuano: "Sumala sa RA 8344 nga giusab sa RA 10932, dili mahimong balibaran ang pasyente sa emerhensiyang pagtambal aron ma-stabilize, bisag walay deposito. Pangayo og sertipiko nga \"Fit to Transfer\" sa doktor nga nag-atiman sa pasyente sa dili pa mobiyahe.",
    hil: "Suno sa RA 8344 nga gin-amendaran sang RA 10932, indi mahimo nga balibaran ang pasyente sang emerhensya nga pagbulong agod mag-stable bisan wala sing deposito. Mangayo sang sertipiko nga \"Fit to Transfer\" sa doktor nga naga-atipan sa pasyente antes magbiyahe.",
    war: "Sumala han RA 8344 nga ginbag-o han RA 10932, diri puydi balibaran an pasyente hin pagtambal ha emerhensiya basi magin stable bisan waray deposito. Paghangyo hin sertipiko nga \"Fit to Transfer\" ha doktor nga nag-aataman antes bumiyahe.",
    ilocano: "Sigun iti RA 8344 a nabaliwan babaen iti RA 10932, saan a mabalin a pagkedkedan ti pasiente iti emerhensia a panagagas tapno ag-stable uray awan deposito. Agkiddaw iti sertipiko a \"Fit to Transfer\" iti mangag-agas a doktor sakbay a bumiahe.",
    en: 'Under RA 8344 (amended by RA 10932), medical facilities cannot refuse emergency stabilization or demand deposits. Ensure the attending physician formally issues a "Fit to Transfer" certification prior to transit.',
  },
  recordsTitle: {
    taglish: 'Stage 2: Complete Clinical Records & Itemized SOA',
    cebuano: "Lakang 2: Kompletong Rekord sa Pagtambal ug Detalyadong SOA",
    hil: "Tikang 2: Kompleto nga Rekord sa Pagbulong kag Detalyado nga SOA",
    war: "Lakang 2: Kompleto nga Rekord han Pagtambal ngan Detalyado nga SOA",
    ilocano: "Tukad 2: Kompleto a Rekord ti Panagagas ken Detalyado a SOA",
    en: 'Stage 2: Complete Clinical Records & Itemized SOA',
  },
  records: {
    taglish: 'Kunin agad sa billing at medical records ang certified preliminary Statement of Account (SOA), Medical/Clinical Abstract na pirmado ng doktor (may PRC License No.), at kumpletong kopya ng lab/imaging results.',
    cebuano: "Pangayo dayon sa billing ug medical records og sertipikadong Running Bill o Statement of Account (SOA), Medical/Clinical Abstract nga gipirmahan sa doktor (may PRC License No.), ug kompletong kopya sa resulta sa laboratoryo ug imaging.",
    hil: "Mangayo dayon sa billing kag medical records sang sertipikado nga Running Bill ukon Statement of Account (SOA), Medical/Clinical Abstract nga ginpirmahan sang doktor (may PRC License No.), kag kompleto nga kopya sang resulta sa laboratoryo kag imaging.",
    war: "Pangaro dayon ha billing ngan opisina han mga rekord hin sertipikado nga Running Bill o Statement of Account (SOA), Medical/Clinical Abstract nga pinirmahan han doktor (may PRC License No.), ngan kompleto nga kopya han resulta han laboratoryo ngan imaging.",
    ilocano: "Kiddawen iti billing ken medical records ti sertipikado a Running Bill wenno Statement of Account (SOA), Medical/Clinical Abstract a pinirmaan ti doktor (addaan iti PRC License No.), ken kompleto a kopia dagiti resulta ti laboratorio ken imaging.",
    en: 'Secure certified preliminary Statement of Account (SOA), doctor-signed Clinical Abstract with PRC license, and complete diagnostic/imaging results from medical records.',
  },
  call: {
    taglish: 'Tumawag',
    cebuano: "Tawag",
    hil: "Magtawag",
    war: "Tawag",
    ilocano: "Umawag",
    en: 'Call',
  },
  transportTitle: {
    taglish: 'Stage 4: Kumpirmahin ang Discharge Bago Mag-ayos ng Ambulansya',
    cebuano: "Lakang 4: Promissory Note (RA 9439) ug Ambulansiya",
    hil: "Tikang 4: Promissory Note (RA 9439) kag Ambulansya",
    war: "Lakang 4: Promissory Note (RA 9439) ngan Ambulansya",
    ilocano: "Tukad 4: Promissory Note (RA 9439) ken Ambulansia",
    en: 'Stage 4: Confirm Discharge Before Arranging an Ambulance',
  },
  transport: {
    taglish: 'Sa ilalim ng Seksyon 2 ng RA 9439, para lang sa kwalipikadong pasyenteng hindi nanatili sa private room ang discharge gamit ang promissory note. Kailangang may sangla o garantiya ng co-maker ang note para sa natitirang bayarin. Kumpirmahin muna sa billing ng ospital kung naaangkop ito sa discharge ng pasyente bago makipag-ugnayan sa City/Municipal DRRMO o Philippine Red Cross para sa ambulansyang may paramedic.',
    cebuano: "Ubos sa Seksyon 2 sa RA 9439, ang pag-discharge gamit ang promissory note para lang sa kwalipikadong pasyente nga wala magpuyo sa pribadong kuwarto. Kinahanglan og prenda o garantiya sa co-maker ang note para sa nahibiling bayranan. Kumpirmaha una sa billing sa ospital kon magamit kini sa pag-discharge sa pasyente sa dili pa makigsabot sa City/Municipal DRRMO o Philippine Red Cross para sa ambulansiya nga adunay paramedic.",
    hil: "Sa idalom sang Seksyon 2 sang RA 9439, ang pag-discharge paagi sa promissory note para lamang sa kwalipikado nga pasyente nga wala nagpabilin sa pribado nga kuwarto. Kinahanglan nga may prenda ukon garantiya sang co-maker ang note para sa nabilin nga balayran. Kumpirmaha anay sa billing sang ospital kon magamit ini sa pag-discharge sang pasyente antes magpakig-angot sa City/Municipal DRRMO ukon Philippine Red Cross para sa ambulansya nga may paramedic.",
    war: "Sumala ha Seksyon 2 han RA 9439, an pag-discharge pinaagi hin promissory note para la ha kwalipikado nga pasyente nga waray mag-ukoy ha pribado nga kwarto. Kinahanglan nga may prenda o garantiya tikang ha co-maker an note para ha nabilin nga bayranon. Pakianhi anay an billing han ospital kon magagamit ini ha pag-discharge han pasyente antes makig-istorya ha City/Municipal DRRMO o Philippine Red Cross para hin ambulansya nga may paramedic.",
    ilocano: "Iti Seksion 2 ti RA 9439, ti panag-discharge babaen ti promissory note ket para laeng iti kualipikado a pasiente a saan a nagtalinaed iti pribado a kuarto. Masapul a ti note para iti nabati a bayadan ket adda sangla wenno garantiya ti co-maker. Kumpirmaen pay laeng iti billing ti ospital no mabalin daytoy iti panag-discharge ti pasiente sakbay a makitungtong iti City/Municipal DRRMO wenno Philippine Red Cross para iti ambulansia nga addaan paramedic.",
    en: 'Under Section 2 of RA 9439, discharge with a promissory note applies only to eligible patients who did not stay in a private room. The note for the unpaid balance must be secured by a mortgage or a co-maker guarantee. Confirm with hospital billing that this applies to the patient’s discharge before contacting the City/Municipal DRRMO or Philippine Red Cross to arrange a transfer ambulance with a paramedic.',
  },
  registerTitle: {
    taglish: 'Stage 5: Immediate Registration at Public DOH Malasakit Desk for 100% Zero-Billing',
    cebuano: "Lakang 5: Magparehistro sa Malasakit Desk sa Pampublikong Ospital",
    hil: "Tikang 5: Magparehistro sa Malasakit Desk sang Pampubliko nga Ospital",
    war: "Lakang 5: Magparehistro ha Malasakit Desk han Publiko nga Ospital",
    ilocano: "Tukad 5: Agparehistro iti Malasakit Desk iti Publiko nga Ospital",
    en: 'Stage 5: Immediate Registration at Public DOH Malasakit Desk for 100% Zero-Billing',
  },
  register: {
    taglish: 'Pagdating sa pampublikong pasilidad, mag-admit sa charity ward at mag-report agad sa in-hospital Malasakit Center desk dala ang Barangay Indigency. Dito gagamitin ang DOH-MAIP at PCSO allocations para maging 100% Zero-Billing ang lahat ng susunod na gamutan.',
    cebuano: "Pag-admit sa pampublikong ospital, dad-a ang Barangay Indigency sa Malasakit Center desk. Ipa-assess ang kaso para sa DOH-MAIP, PCSO, ug posibilidad nga walay mabiling bayranan.",
    hil: "Pag-admit sa pampubliko nga ospital, dal-a ang Barangay Indigency sa Malasakit Center desk. Ipa-assess ang kaso para sa DOH-MAIP, PCSO, kag posibilidad nga wala sing mabilin nga balayran.",
    war: "Kon na-admit na ha publiko nga ospital, dad-a an Barangay Indigency ha Malasakit Center desk. Ipasusi an kaso para ha DOH-MAIP, PCSO, ngan oportunidad nga waray mabilin nga bayranon.",
    ilocano: "No na-admit iti publiko nga ospital, iyeg ti Barangay Indigency iti Malasakit Center desk. Ipasukimat ti kaso para iti DOH-MAIP, PCSO, ken posibilidad nga awan ti mabati a bayadan.",
    en: 'Upon admission to the public facility, present your Barangay Indigency at the in-hospital Malasakit Center desk to activate DOH-MAIP and PCSO allocations for 100% Zero-Billing.',
  },
  pgh: {
    taglish: "Apex Tertiary / Indigent Ward",
    cebuano: "Tertiary hospital / ward para sa way ikabayad",
    hil: "Tertiary hospital / ward para sa wala sing ikasarang magbayad",
    war: "Tertiary hospital / ward para ha waray ikakabayad",
    ilocano: "Tertiary hospital / ward para iti marigrigat",
    en: "Apex Tertiary / Indigent Ward",
  },
  heart: {
    taglish: "Cardiovascular Surgery & ICU",
    cebuano: "Operasyon sa kasingkasing ug ICU",
    hil: "Operasyon sa tagipusuon kag ICU",
    war: "Operasyon ha Kasingkasing ngan ICU",
    ilocano: "Operasion iti puso ken ICU",
    en: "Cardiovascular Surgery & ICU",
  },
  kidney: {
    taglish: "Dialysis & Renal Emergency",
    cebuano: "Dialysis ug emerhensiya sa kidney",
    hil: "Dialysis kag emerhensya sa bato",
    war: "Dialysis ngan Emerhensiya ha Bato",
    ilocano: "Dialysis ken emerhensia iti bato",
    en: "Dialysis & Renal Emergency",
  },
  lung: {
    taglish: "Critical Respiratory Care",
    cebuano: "Intensibong pag-atiman sa pagginhawa",
    hil: "Intensibo nga pag-atipan sa pagginhawa",
    war: "Intensibo nga Pag-ataman ha Pagginhawa",
    ilocano: "Intensibo a panangaywan iti panaganges",
    en: "Critical Respiratory Care",
  },
  childrens: {
    taglish: "Pediatric ICU & Surgery",
    cebuano: "ICU ug operasyon sa bata",
    hil: "ICU kag operasyon sang bata",
    war: "ICU ngan Operasyon para ha mga Bata",
    ilocano: "ICU ken operasion dagiti ubbing",
    en: "Pediatric ICU & Surgery",
  },
} satisfies Record<string, Record<Language, string>>;

export const transferReferralHospitals = [
  { name: 'Philippine General Hospital (PGH)', phone: '(02) 8554-8400', description: transferPlaybookCopy.pgh },
  { name: 'Philippine Heart Center (PHC)', phone: '(02) 8925-2401', description: transferPlaybookCopy.heart },
  { name: 'National Kidney & Transplant Inst. (NKTI)', phone: '(02) 8981-0300', description: transferPlaybookCopy.kidney },
  { name: 'Lung Center of the Philippines (LCP)', phone: '(02) 8924-6101', description: transferPlaybookCopy.lung },
  { name: 'Philippine Children’s Medical Center (PCMC)', phone: '(02) 8588-9900', description: transferPlaybookCopy.childrens },
];

interface TriageAssistantModalsProps {
  patient: PatientProfile;
  representative: RepresentativeProfile;
  medicalCase: MedicalCase;
  documents: StoredDocument[];
  language: Language;
  onNavigateToTab: (tab: string) => void;
  activeModal: 'pcso' | 'senate' | 'pace' | 'lgu_congressional' | 'infographic' | 'transfer_rights' | null;
  setActiveModal: React.Dispatch<React.SetStateAction<'pcso' | 'senate' | 'pace' | 'lgu_congressional' | 'infographic' | 'transfer_rights' | null>>;
  localApplications: ApplicationRecord[];
  handleSaveApplications: (apps: ApplicationRecord[]) => Promise<void>;
}

export function TriageAssistantModals({
  patient,
  representative,
  medicalCase,
  documents,
  language,
  onNavigateToTab,
  activeModal,
  setActiveModal,
  localApplications,
  handleSaveApplications,
}: TriageAssistantModalsProps) {
  const t = translations[language];

  return (
    <CivicDialog
      open={Boolean(activeModal)}
      onClose={() => setActiveModal(null)}
      titleId="embedded-assistant-title"
      descriptionId="embedded-assistant-desc"
      className="fixed inset-0 m-auto w-[calc(100%_-_24px)] max-w-5xl max-h-[92dvh] rounded-2xl border border-[#E2DFD6] bg-[#FAF9F5] p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/80 overflow-hidden"
    >
      <div className="relative flex flex-col max-h-[92dvh] overflow-hidden">
            {/* High-Contrast Civic Editorial Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-[#E2DFD6] px-5 py-4 sm:px-7 sm:py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                      activeModal === 'pcso'
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                        : activeModal === 'senate'
                        ? 'bg-blue-100 text-blue-950 border-blue-300'
                        : activeModal === 'pace'
                        ? 'bg-amber-100 text-amber-950 border-amber-300'
                        : activeModal === 'lgu_congressional'
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                        : activeModal === 'transfer_rights'
                        ? 'bg-emerald-100 text-emerald-950 border-emerald-300'
                        : 'bg-blue-50 text-blue-900 border-blue-200'
                    }`}
                  >
                    {activeModal === 'pcso'
                      ? copy.pcsoBadge[language]
                      : activeModal === 'senate'
                      ? copy.senateBadge[language]
                      : activeModal === 'pace'
                      ? 'PRESIDENTIAL ACTION CENTER (OP)'
                      : activeModal === 'lgu_congressional'
                      ? copy.lguBadge[language]
                      : activeModal === 'transfer_rights'
                      ? copy.transferBadge[language]
                      : copy.infographicBadge[language]}
                  </span>
                </div>
                <h2 id="embedded-assistant-title" className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                  {activeModal === 'pcso'
                    ? copy.pcsoTitle[language]
                    : activeModal === 'senate'
                    ? copy.senateTitle[language]
                    : activeModal === 'pace'
                    ? ('Presidential Action Center (PACe) - Malacañang')
                    : activeModal === 'lgu_congressional'
                    ? copy.lguTitle[language]
                    : activeModal === 'transfer_rights'
                    ? transferPlaybookCopy.title[language]
                    : copy.infographicTitle[language]}
                </h2>
                <p id="embedded-assistant-desc" className="text-xs sm:text-sm text-slate-600 font-medium">
                  {activeModal === 'pcso'
                    ? copy.pcsoDesc[language]
                    : activeModal === 'senate'
                    ? copy.senateDesc[language]
                    : activeModal === 'pace'
                    ? copy.paceDesc[language]
                    : activeModal === 'lgu_congressional'
                    ? copy.lguDesc[language]
                    : activeModal === 'transfer_rights'
                    ? transferPlaybookCopy.description[language]
                    : copy.infographicDesc[language]}
                </p>
              </div>

              {/* Prominent Back to Roadmap Button */}
              <div className="flex items-center gap-2 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{copy.back[language]}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label={t.closeLabel}
                  className="h-11 min-h-11 min-w-11 inline-flex items-center justify-center p-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer focus-ring shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Embedded Assistant Modal Body */}
            <div className="p-4 sm:p-7 overflow-y-auto flex-1 space-y-6">
              {activeModal === 'pcso' && (
                <PCSOAssistant
                  documents={documents}
                  patient={patient}
                  language={language}
                  onNavigateToVault={() => {
                    setActiveModal(null);
                    onNavigateToTab('print_forms');
                  }}
                />
              )}
              {activeModal === 'senate' && (
                <SenateAssistant
                  patient={patient}
                  representative={representative}
                  medicalCase={medicalCase}
                  applications={localApplications}
                  onSaveApplications={handleSaveApplications}
                  language={language}
                />
              )}
              {activeModal === 'pace' && (
                <PACEAssistant
                  patient={patient}
                  representative={representative}
                  medicalCase={medicalCase}
                  language={language}
                />
              )}
              {activeModal === 'lgu_congressional' && (
                <LGUAndCongressionalAssistant
                  patient={patient}
                  representative={representative}
                  medicalCase={medicalCase}
                  applications={localApplications}
                  onSaveApplications={handleSaveApplications}
                  language={language}
                />
              )}
              {activeModal === 'infographic' && (
                <StackingInfographic
                  language={language}
                  onSelectTab={(tab) => {
                    setActiveModal(null);
                    onNavigateToTab(tab);
                  }}
                />
              )}
              {activeModal === 'transfer_rights' && (
                <div className="space-y-6">
                  {/* Top Civic Advisory Banner */}
                  <div className="p-4.5 rounded-2xl bg-amber-50/90 border border-amber-200/90 shadow-2xs space-y-2">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-xs uppercase tracking-wider">
                      <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>{copy.transferAdvisory[language]}</span>
                    </div>
                    <p className="text-xs text-amber-950 leading-relaxed">
                      {copy.transferAdvisoryDesc[language]}
                    </p>
                  </div>

                  {/* 5 Stages Sequence */}
                  <div className="space-y-4">
                    {/* Stage 1 */}
                    <div className="p-4.5 rounded-2xl bg-white border border-[#E2DFD6] shadow-2xs space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          1
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {transferPlaybookCopy.stabilizationTitle[language]}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed pl-8.5">
                        {transferPlaybookCopy.stabilization[language]}
                      </p>
                    </div>

                    {/* Stage 2 */}
                    <div className="p-4.5 rounded-2xl bg-white border border-[#E2DFD6] shadow-2xs space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          2
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {transferPlaybookCopy.recordsTitle[language]}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed pl-8.5">
                        {transferPlaybookCopy.records[language]}
                      </p>
                    </div>

                    {/* Stage 3 */}
                    <div className="p-4.5 rounded-2xl border border-[#E2DFD6] border-l-4 border-l-blue-900 bg-[#F3F2EC] text-slate-800 shadow-2xs space-y-3">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          3
                        </span>
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{t.transferHotline}</h3>
                          <p className="text-xs text-slate-600">
                            {t.transferDeskHint}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1 pl-8.5">
                        {transferReferralHospitals.map((target, idx) => (
                          <div key={idx} className="p-3 bg-white rounded-xl border border-[#E2DFD6] space-y-2 flex flex-col justify-between shadow-2xs">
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
                    <div className="p-4.5 rounded-2xl bg-white border border-[#E2DFD6] shadow-2xs space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          4
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {transferPlaybookCopy.transportTitle[language]}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed pl-8.5">
                        {transferPlaybookCopy.transport[language]}
                      </p>
                    </div>

                    {/* Stage 5 */}
                    <div className="p-4.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/90 shadow-2xs space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          5
                        </span>
                        <h3 className="text-sm font-bold text-emerald-950">
                          {transferPlaybookCopy.registerTitle[language]}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed pl-8.5">
                        {transferPlaybookCopy.register[language]}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Action Row */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        onNavigateToTab('print_forms');
                      }}
                      className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs sm:text-sm shadow-xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                    >
                      <Printer className="w-4 h-4 text-white" />
                      <span>{copy.print[language]}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="min-h-[44px] h-11 px-5 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-slate-800 border border-[#E2DFD6] font-semibold text-xs sm:text-sm shadow-2xs transition-colors inline-flex items-center justify-center gap-2 cursor-pointer focus-ring"
                    >
                      <ArrowLeft className="w-4 h-4 text-slate-600" />
                      <span>{copy.return[language]}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
      </div>
    </CivicDialog>
  );
}
