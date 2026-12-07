import type { Language, MedicalCase, PatientProfile, RepresentativeProfile, StoredDocument } from '@/types/assistance';
import type { LocalizedMap } from '@/lib/i18n';

const blank = '________________________';
const productionUrl = 'https://tulongph.vercel.app';

type PosCopy = {
  title: string;
  emergency: string;
  eligibility: string;
  publicFacility: string;
  privateFacility: string;
  senior: string;
  pwd: string;
  indigent: string;
  contactLabel: string;
};

const posCopy: LocalizedMap<PosCopy> = {
  en: {
    title: 'PhilHealth Point-of-Service (POS) / No-PhilHealth Emergency Guide',
    emergency: 'Emergency or serious case? Go straight to the emergency department. Under RA 10932 (Anti-Hospital Deposit Law), public and private facilities must provide appropriate initial treatment and stabilization without waiting for a deposit or registration paperwork.',
    eligibility: 'Under RA 11223 (Universal Health Care Act) and PhilHealth Circular 2022-0013, every Filipino is automatically included and immediately eligible for PhilHealth benefits. A physical PhilHealth card and proof of updated contributions are unnecessary for eligibility. The facility may still ask for proof of identity and register or verify the PhilHealth Identification Number (PIN) to process the claim.',
    publicFacility: 'At a government hospital, ask the Medical Social Work Office (MSWO) about a Point-of-Service (POS) assessment. If the social worker finds that the patient cannot afford the premiums, the office can help with enrollment as an indirect contributor. Confirm the required identity and assessment documents with the MSWO.',
    privateFacility: 'Under Circular 2022-0013, accredited private facilities register patients missing from the PhilHealth database. Ask billing or the facility social worker for in-facility registration. The facility social worker may assess financial capacity and help with enrollment if the patient cannot afford premiums. Contact the PhilHealth Local Health Insurance Office (LHIO) if the facility needs help processing registration.',
    senior: 'Senior citizens 60+ are covered under RA 10645. Ask PhilHealth to confirm the membership category and whether the subsidized Senior Citizen category applies. Seniors already covered as paying direct contributors continue under the applicable contribution rules.',
    pwd: 'Under RA 11228, its IRR, and PhilHealth Circular 2026-0017, PWD indirect contributor classification and premium subsidy require PhilHealth validation against the PWD Registry and completion of applicable requirements. The existing contributor category applies pending validation. For formally employed PWDs, the employer and government share premiums after reclassification. A checked box in this intake does not verify a subsidy.',
    indigent: 'If the household is in 4Ps or listed in DSWD Listahanan, ask the desk to confirm its indirect contributor record.',
    contactLabel: 'PhilHealth Action Center (24/7 hotline)',
  },
  taglish: {
    title: 'Gabay sa PhilHealth Point-of-Service (POS) at Emergency na Walang PhilHealth Card',
    emergency: 'Emergency o seryoso ang kondisyon? Dumiretso sa emergency department. Sa ilalim ng RA 10932 (Anti-Hospital Deposit Law), kailangang magbigay agad ng paunang lunas at patatagin ang kondisyon sa pampubliko o pribadong pasilidad, kahit wala pang deposito o registration papers.',
    eligibility: 'Sa ilalim ng RA 11223 (Universal Health Care Act) at PhilHealth Circular 2022-0013, awtomatikong kasama at agad na maaaring gumamit ng PhilHealth benefits ang bawat Pilipino. Hindi kailangan ang pisikal na PhilHealth card o patunay ng updated na hulog para sa eligibility. Maaari pa ring humingi ang pasilidad ng patunay ng pagkakakilanlan at magparehistro o mag-verify ng PhilHealth Identification Number (PIN) para maproseso ang claim.',
    publicFacility: 'Sa ospital ng gobyerno, magtanong sa Medical Social Work Office (MSWO) tungkol sa Point-of-Service (POS) assessment. Kung matasa ng social worker na hindi kayang magbayad ng premium ang pasyente, makakatulong ang opisina sa enrollment bilang indirect contributor. Kumpirmahin sa MSWO ang mga kailangan na ID at dokumento para sa assessment.',
    privateFacility: 'Sa ilalim ng Circular 2022-0013, nirerehistro ng accredited na pribadong pasilidad ang mga pasyenteng wala sa PhilHealth database. Magtanong sa billing o social worker tungkol sa pagpaparehistro sa pasilidad. Maaaring tasahin ng social worker ang kakayahang magbayad at tumulong sa enrollment kung hindi kaya ang premium. Lumapit sa PhilHealth Local Health Insurance Office (LHIO) kung kailangan ng tulong sa pagproseso.',
    senior: 'Sakop ng RA 10645 ang mga senior citizen na edad 60 pataas. Ipakumpirma sa PhilHealth ang membership category at kung pasok sa subsidized Senior Citizen category. Patuloy ang umiiral na hulog kung nakarehistro na bilang nagbabayad na direct contributor.',
    pwd: 'Sa ilalim ng RA 11228, ng IRR nito, at PhilHealth Circular 2026-0017, kailangan ng PhilHealth validation sa PWD Registry at pagsunod sa mga requirement bago maiklasipika bilang PWD indirect contributor at ma-subsidize ang premium. Habang bineberipika, umiiral ang dating contributor category. Kapag na-reclassify ang PWD na pormal na empleyado, hati ang employer at gobyerno sa premium. Ang tsek sa intake ay hindi kumpirmasyon ng subsidy.',
    indigent: 'Kung kabilang sa 4Ps o nasa DSWD Listahanan ang pamilya, ipakumpirma sa desk ang tala bilang indirect contributor.',
    contactLabel: 'PhilHealth Action Center (24/7 na hotline)',
  },
  cebuano: {
    title: 'Giya sa PhilHealth Point-of-Service (POS) ug Emergency nga Walay PhilHealth Card',
    emergency: 'Emergency o seryoso ang kahimtang? Diretso sa emergency department. Ubos sa RA 10932 (Anti-Hospital Deposit Law), ang publiko ug pribadong pasilidad kinahanglan mohatag dayon og unang pagtambal ug mopalig-on sa kahimtang sa pasyente bisan wala pay deposito o papeles sa pagparehistro.',
    eligibility: 'Ubos sa RA 11223 (Universal Health Care Act) ug PhilHealth Circular 2022-0013, awtomatikong sakop ug makagamit dayon sa PhilHealth benefits ang matag Pilipino. Dili kinahanglan ang pisikal nga PhilHealth card o ebidensiya sa bag-ong hulog aron ma-eligible. Mahimong mangayo gihapon ang pasilidad og pamatuod sa identidad ug morehistro o mosusi sa PhilHealth Identification Number (PIN) aron maproseso ang claim.',
    publicFacility: 'Sa ospital sa gobyerno, pangutana sa Medical Social Work Office (MSWO) bahin sa Point-of-Service (POS) assessment. Kon makita sa social worker nga dili makabayad sa premium ang pasyente, makatabang ang opisina sa enrollment isip indirect contributor. Kumpirmaha sa MSWO ang gikinahanglang ID ug mga papeles sa assessment.',
    privateFacility: 'Ubos sa Circular 2022-0013, morehistro ang accredited nga pribadong pasilidad sa pasyente nga wala sa PhilHealth database. Pangutan-a ang billing o social worker bahin sa pagparehistro sa pasilidad. Ang social worker mahimong mosusi sa kapasidad sa pagbayad ug motabang sa enrollment kon dili kaya ang premium. Duol sa PhilHealth Local Health Insurance Office (LHIO) kon gikinahanglan ang tabang sa pagproseso.',
    senior: 'Sakop sa RA 10645 ang senior citizens nga 60 anyos pataas. Ipakumpirma sa PhilHealth ang membership category ug kon angay sa subsidized Senior Citizen category. Ang nagbayad nang direct contributor mosunod gihapon sa kasamtangang lagda sa kontribusyon.',
    pwd: 'Ubos sa RA 11228, sa IRR niini, ug sa PhilHealth Circular 2026-0017, gikinahanglan ang pagsusi sa PhilHealth sa PWD Registry ug pagtuman sa mga requirement aron ma-classify isip PWD indirect contributor ug ma-subsidize ang premium. Magpabilin ang kasamtangang contributor category samtang gisusi pa. Kon ma-reclassify ang pormal nga empleyadong PWD, magbahin ang employer ug gobyerno sa premium. Ang tsek sa intake dili pamatuod sa subsidy.',
    indigent: 'Kon sakop sa 4Ps o anaa sa DSWD Listahanan ang pamilya, ipakumpirma sa desk ang rekord isip indirect contributor.',
    contactLabel: 'PhilHealth Action Center (24/7 nga hotline)',
  },
  ilocano: {
    title: 'Giya iti PhilHealth Point-of-Service (POS) ken Emergency nga Awan ti PhilHealth Card',
    emergency: 'Emergency wenno nakaro ti kasasaad? Mapanka a dagus iti emergency department. Iti babaen ti RA 10932 (Anti-Hospital Deposit Law), nasken a dagus a mangted ti publiko wenno pribado a pasilidad iti umuna a panagagas ken panagpatibker iti kasasaad ti pasiente uray awan pay deposito wenno papeles ti rehistrasion.',
    eligibility: 'Iti babaen ti RA 11223 (Universal Health Care Act) ken PhilHealth Circular 2022-0013, automatiko a sakup ken mabalin a dagus nga agusar iti benepisio ti PhilHealth ti tunggal Filipino. Saan a kasapulan ti pisikal a PhilHealth card wenno pammaneknek ti na-update a kontribusion para iti eligibility. Mabalin latta a dumawat ti pasilidad iti pammaneknek ti identidad ken irehistro wenno beripikaren ti PhilHealth Identification Number (PIN) tapno maproseso ti claim.',
    publicFacility: 'Iti ospital ti gobierno, agsaludsod iti Medical Social Work Office (MSWO) maipapan iti Point-of-Service (POS) assessment. No maipakita iti panangusig ti social worker a saan a kabaelan ti pasiente a bayadan ti premium, makatulong ti opisina iti enrollment kas indirect contributor. Pasingkedan iti MSWO dagiti kasapulan nga ID ken papeles para iti assessment.',
    privateFacility: 'Iti babaen ti Circular 2022-0013, irehistro ti accredited a pribado a pasilidad ti pasiente nga awan iti database ti PhilHealth. Saludsoden iti billing wenno social worker ti rehistrasion iti pasilidad. Mabalin nga usigen ti social worker ti kabaelan nga agbayad ken tumulong iti enrollment no saan a kabaelan ti premium. Mapan iti PhilHealth Local Health Insurance Office (LHIO) no kasapulan ti tulong iti proseso.',
    senior: 'Sakupen ti RA 10645 dagiti senior citizen nga agtawen iti 60 wenno natataengan. Pasingkedan iti PhilHealth ti membership category ken no maipakat ti subsidized Senior Citizen category. Agtultuloy ti maipakat a kontribusion para iti agbaybayad a direct contributor.',
    pwd: 'Iti babaen ti RA 11228, ti IRR-na, ken PhilHealth Circular 2026-0017, kasapulan ti beripikasion ti PhilHealth iti PWD Registry ken pannakatungpal dagiti requirement para iti PWD indirect contributor classification ken premium subsidy. Agtultuloy ti agdama a contributor category bayat ti beripikasion. No mabaliwan ti classification ti pormal nga empleyado a PWD, agbingay ti employer ken gobierno iti premium. Ti tsek iti intake ket saan a pammaneknek ti subsidy.',
    indigent: 'No kameng ti pamilya iti 4Ps wenno nailista iti DSWD Listahanan, pasingkedan iti desk ti rekord kas indirect contributor.',
    contactLabel: 'PhilHealth Action Center (24/7 a hotline)',
  },
};

export function getPhilHealthPosGuideMode(
  patient: PatientProfile, medicalCase: MedicalCase,
): 'open' | 'collapsed' | 'hidden' {
  if (medicalCase.category === 'burial_funeral') return 'hidden';
  if (!Number.isFinite(medicalCase.philhealthDeduction) || medicalCase.philhealthDeduction <= 0) return 'open';
  return patient.philhealthNumber?.trim() ? 'hidden' : 'collapsed';
}

export function shouldShowBurialGuide(medicalCase: MedicalCase): boolean {
  return medicalCase.category === 'burial_funeral' || medicalCase.neededAssistanceType === 'burial_help';
}

export function getPhilHealthPosGuide(patient: PatientProfile, medicalCase: MedicalCase, language: Language) {
  const copy = posCopy[language] ?? posCopy.taglish;
  const paragraphs = [
    copy.emergency,
    copy.eligibility,
    medicalCase.hospitalType === 'private' ? copy.privateFacility : copy.publicFacility,
  ];
  if (patient.isSeniorCitizen) paragraphs.push(copy.senior);
  if (patient.isPWD) paragraphs.push(copy.pwd);
  if (patient.is4PsBeneficiary) paragraphs.push(copy.indigent);
  return {
    title: copy.title,
    paragraphs,
    contactLabel: copy.contactLabel,
    hotline: '(02) 8662-2588',
    email: 'actioncenter@philhealth.gov.ph',
  };
}

type BurialCopy = {
  title: string;
  shareTitle: string;
  sheetTitle: string;
  fieldLabels: [string, string, string, string, string, string];
  documentTitle: string;
  documentNote: string;
  checklist: [string, ...string[]];
  savedDeathNote: string;
  sections: [{ title: string; body: string }, { title: string; body: string }, { title: string; body: string }];
  shareRoutes: string[];
  disclosure: string;
  disclaimer: string;
  freeReminder: string;
};

const burialCopy: LocalizedMap<BurialCopy> = {
  en: {
    title: 'Burial & Funeral Aid Stacking Guide',
    shareTitle: 'Funeral Assistance Checklist',
    sheetTitle: 'Burial & Funeral Assistance Request & Document Checklist',
    fieldLabels: ['Deceased Name', 'Claimant Name', 'Relationship to Deceased', 'Deceased / Household Address', 'Funeral Parlor', 'Unpaid Funeral Balance'],
    documentTitle: 'Documents to confirm with the receiving desk',
    documentNote: "The DSWD AICS Citizen’s Charter and FAQ describe documents and alternatives. Ask the receiving DSWD or LGU desk which combination applies to your request.",
    checklist: [
      'Proof of Death: Registered Death Certificate or Certified True Copy. Ask about accepted hospital, doctor, imam (Moro), or tribal leader (Indigenous Peoples) certification for customary burial.',
      'Funeral Contract (proof of funeral arrangement): Signed contract. Ask about FAQ alternatives, such as a funeral statement or barangay certification for customary casket expenses, and which combination the receiving desk requires.',
      'Proof of Unpaid Balance: Promissory Note, Certificate of Balance, or Funeral Statement of Account showing the amount still due. Confirm the required combination with the receiving desk.',
      'Official Receipt (OR), if the receiving desk accepts it for your case. Confirm before relying on the receipt alone.',
      'Claimant Valid ID. Ask the receiving office if Proof of Relationship or a signed Authorization Letter is required for this claimant.',
      'Transfer Permit when requesting assistance for cadaver transfer. DSWD’s FAQ provides an exception for Moro and Indigenous Peoples (IP) families following customary burial practices. Confirm with the receiving desk.',
      'Barangay Certificate of Indigency or Social Case Study Report, if required by the receiving office or amount requested.',
    ],
    savedDeathNote: 'Saved file still needs certified-true-copy verification at the receiving desk.',
    sections: [
      {
        title: 'Ask DSWD AICS and the LGU in parallel',
        body: 'DSWD AICS Burial Assistance may provide cash or a Guarantee Letter for a participating funeral parlor after assessment. At the same time, ask the LGU about burial or cremation assistance at the city, municipal or provincial social welfare office (CSWDO/MSWDO/PSWDO) or the Office of the Mayor or Governor. Disclose any prior assistance to each office and confirm the remaining unpaid funeral balance.',
      },
      {
        title: 'Separate SSS, GSIS and ECC funeral claims',
        body: 'Use the funeral aid link below to check separate statutory benefits under SSS (RA 11199), GSIS (RA 8291) or ECC (PD 626). ECC funeral assistance requires a compensable work-related death. Each agency assesses its own claims.',
      },
      {
        title: 'PCSO MAP and funeral expenses',
        body: 'PCSO Medical Access Program (MAP) covers medical needs such as hospital bills, dialysis, chemotherapy or medicines. Funeral parlor and burial expenses are outside MAP coverage. Bring those bills to the DSWD or LGU burial assistance desk.',
      },
    ],
    shareRoutes: [
      'Ask DSWD AICS Burial and the LGU social welfare office (CSWDO/MSWDO/PSWDO) in parallel. Disclose prior assistance and confirm the remaining unpaid funeral balance at each desk.',
      'Check separate SSS (RA 11199), GSIS (RA 8291) and ECC (PD 626) claims. ECC requires a compensable work-related death.',
    ],
    disclosure: 'I request an assessment for funeral assistance. I will disclose any prior assistance to each office and confirm what remains unpaid.',
    disclaimer: 'Preparation worksheet. The receiving office confirms the requirements, eligibility and assistance.',
    freeReminder: 'Applying for government assistance is free. Avoid fixers.',
  },
  taglish: {
    title: 'Gabay sa Pagsabay ng Tulong sa Libing at Burol',
    shareTitle: 'Checklist para sa Tulong sa Libing',
    sheetTitle: 'Kahilingan para sa Tulong sa Libing at Checklist ng Dokumento',
    fieldLabels: ['Pangalan ng Pumanaw', 'Pangalan ng Claimant', 'Relasyon sa Pumanaw', 'Address ng Pumanaw / Sambahayan', 'Punerarya', 'Natitirang Balanse sa Libing'],
    documentTitle: 'Mga dokumentong dapat kumpirmahin sa tatanggap na opisina',
    documentNote: 'Nasa DSWD AICS Citizen’s Charter at FAQ ang mga dokumento at alternatibo. Itanong sa tatanggap na DSWD o LGU desk kung aling kombinasyon ang kailangan sa inyong kahilingan.',
    checklist: [
      'Patunay ng Pagkamatay: Rehistradong Death Certificate o Certified True Copy. Itanong kung tatanggap ng sertipikasyon ng ospital, doktor, imam (Moro), o pinunong katutubo (IP) para sa nakaugaliang paglilibing.',
      'Funeral Contract (patunay ng kasunduan sa libing): Pinirmahang kontrata. Itanong kung puwede ang alternatibo sa FAQ, gaya ng funeral statement o barangay certification para sa gastos sa nakaugaliang paggawa ng kabaong, at kung anong kombinasyon ang kailangan ng desk.',
      'Patunay ng Hindi Pa Bayad: Promissory Note, Certificate of Balance, o Funeral Statement of Account na may natitirang halaga. Kumpirmahin sa desk ang kailangang kombinasyon.',
      'Official Receipt (OR), kung tatanggapin ng desk para sa inyong kaso. Magkumpirma bago umasa sa resibo lamang.',
      'Valid ID ng Claimant. Itanong sa opisina kung kailangan ng Proof of Relationship o pinirmahang Authorization Letter para sa claimant na ito.',
      'Transfer Permit kung humihingi ng tulong sa paglilipat ng labi. May eksepsiyon sa DSWD FAQ para sa pamilyang Moro at mga Katutubo (IP) na sumusunod sa nakaugaliang paglilibing. Kumpirmahin sa tatanggap na desk.',
      'Barangay Certificate of Indigency o Social Case Study Report, kung hinihingi ng opisina o ng antas ng halagang hinihiling.',
    ],
    savedDeathNote: 'May naka-save na file. Ipa-verify pa ang certified true copy sa tatanggap na desk.',
    sections: [
      {
        title: 'Magtanong nang sabay sa DSWD AICS at LGU',
        body: 'Maaaring magbigay ang DSWD AICS Burial Assistance ng cash o Guarantee Letter sa kasaling punerarya matapos ang assessment. Kasabay nito, magtanong sa LGU tungkol sa tulong sa libing o cremation sa CSWDO/MSWDO/PSWDO o sa opisina ng Mayor o Governor. Sabihin sa bawat opisina ang naunang tulong at ipakumpirma ang natitirang balanse sa libing.',
      },
      {
        title: 'Hiwalay na funeral claims ng SSS, GSIS at ECC',
        body: 'Gamitin ang link ng funeral aid sa ibaba para masuri ang hiwalay na benepisyo ng SSS (RA 11199), GSIS (RA 8291), o ECC (PD 626). Para lamang sa compensable na pagkamatay na kaugnay ng trabaho ang ECC funeral assistance. Bawat ahensya ang tumatasa ng sariling claims.',
      },
      {
        title: 'PCSO MAP at gastos sa libing',
        body: 'Saklaw ng PCSO Medical Access Program (MAP) ang medikal na gastos gaya ng hospital bill, dialysis, chemotherapy o gamot. Hindi sakop ng MAP ang bayarin sa punerarya o libing. Dalhin ang mga ito sa DSWD o LGU burial assistance desk.',
      },
    ],
    shareRoutes: [
      'Magtanong nang sabay sa DSWD AICS Burial at LGU social welfare office (CSWDO/MSWDO/PSWDO). Sabihin ang naunang tulong at ipakumpirma sa bawat desk ang natitirang balanse sa libing.',
      'Suriin ang hiwalay na claims ng SSS (RA 11199), GSIS (RA 8291) at ECC (PD 626). Para lamang sa compensable na pagkamatay na kaugnay ng trabaho ang ECC.',
    ],
    disclosure: 'Humihiling ako ng assessment para sa tulong sa libing. Sasabihin ko sa bawat opisina ang anumang naunang tulong at kukumpirmahin ang natitirang balanse.',
    disclaimer: 'Worksheet para sa paghahanda. Ang tatanggap na opisina ang magkukumpirma ng requirements, eligibility at tulong.',
    freeReminder: 'Libre ang pag-apply sa tulong ng gobyerno. Iwasan ang fixer.',
  },
  cebuano: {
    title: 'Giya sa Pagduol sa mga Opisina alang sa Tabang sa Lubong ug Lamay',
    shareTitle: 'Checklist sa Tabang sa Lubong',
    sheetTitle: 'Hangyo sa Tabang sa Lubong ug Checklist sa mga Dokumento',
    fieldLabels: ['Ngalan sa Namatay', 'Ngalan sa Claimant', 'Relasyon sa Namatay', 'Address sa Namatay / Panimalay', 'Punerarya', 'Wala Pay Bayri nga Balanse sa Lubong'],
    documentTitle: 'Mga dokumentong ipakumpirma sa modawat nga opisina',
    documentNote: 'Gihulagway sa DSWD AICS Citizen’s Charter ug FAQ ang mga dokumento ug kapilian. Pangutan-a ang modawat nga DSWD o LGU desk kon unsang kombinasyon ang kinahanglan sa hangyo.',
    checklist: [
      'Pamatuod sa Kamatayon: Rehistradong Death Certificate o Certified True Copy. Pangutan-a kon dawaton ang sertipikasyon sa ospital, doktor, imam (Moro), o lider sa lumad (IP) alang sa naandang paglubong.',
      'Funeral Contract (pamatuod sa kasabotan sa lubong): Pinirmahang kontrata. Pangutan-a ang desk bahin sa kapilian sa FAQ, sama sa funeral statement o barangay certification alang sa gasto sa naandang paghimo og lungon, ug unsang kombinasyon ang kinahanglan.',
      'Pamatuod sa Wala Pay Bayri: Promissory Note, Certificate of Balance, o Funeral Statement of Account nga nagpakita sa nahibiling bayranan. Kumpirmaha sa desk ang gikinahanglang kombinasyon.',
      'Official Receipt (OR), kon dawaton sa desk sa inyong kaso. Kumpirmaha una ayha mosalig sa resibo lamang.',
      'Valid ID sa Claimant. Pangutan-a ang opisina kon kinahanglan ang Proof of Relationship o pinirmahang Authorization Letter alang niining claimant.',
      'Transfer Permit kon mangayo og tabang sa pagbalhin sa lawas sa namatay. Ang DSWD FAQ adunay eksepsiyon para sa mga pamilyang Moro ug Indigenous Peoples (IP) nga nagsunod sa naandang paglubong. Kumpirmaha sa modawat nga desk.',
      'Barangay Certificate of Indigency o Social Case Study Report, kon gikinahanglan sa opisina o tungod sa kantidad sa hangyo.',
    ],
    savedDeathNote: 'Adunay na-save nga file. Ipaberipika pa ang certified true copy sa modawat nga desk.',
    sections: [
      {
        title: 'Dungan nga pangutana sa DSWD AICS ug LGU',
        body: 'Ang DSWD AICS Burial Assistance mahimong mohatag og kuwarta o Guarantee Letter sa kasalmot nga punerarya human sa assessment. Sa samang higayon, pangutan-a ang LGU bahin sa tabang sa lubong o cremation sa CSWDO/MSWDO/PSWDO o opisina sa Mayor o Governor. Isulti sa matag opisina ang naunang tabang ug ipakumpirma ang wala pa mabayri nga balanse sa lubong.',
      },
      {
        title: 'Lahi nga funeral claims sa SSS, GSIS ug ECC',
        body: 'Gamita ang link sa funeral aid sa ubos aron masusi ang lahi nga benepisyo sa SSS (RA 11199), GSIS (RA 8291), o ECC (PD 626). Ang ECC funeral assistance para lamang sa kamatayon nga may kalabotan sa trabaho ug giilang compensable. Ang matag ahensya mosusi sa kaugalingong claims.',
      },
      {
        title: 'PCSO MAP ug gasto sa lubong',
        body: 'Sakop sa PCSO Medical Access Program (MAP) ang gasto sa medikal nga panginahanglan sama sa bayranan sa ospital, dialysis, chemotherapy, o tambal. Dili sakop sa MAP ang bayranan sa punerarya o lubong. Dad-a kini sa DSWD o LGU burial assistance desk.',
      },
    ],
    shareRoutes: [
      'Dungan nga pangutana sa DSWD AICS Burial ug LGU social welfare office (CSWDO/MSWDO/PSWDO). Isulti ang naunang tabang ug ipakumpirma sa matag desk ang wala pa mabayri sa lubong.',
      'Susiha ang lahi nga claims sa SSS (RA 11199), GSIS (RA 8291) ug ECC (PD 626). Ang ECC para lamang sa kamatayon nga may kalabotan sa trabaho ug giilang compensable.',
    ],
    disclosure: 'Naghangyo ko og assessment alang sa tabang sa lubong. Isulti nako sa matag opisina ang naunang tabang ug kumpirmahon ang wala pa mabayri.',
    disclaimer: 'Worksheet sa pagpangandam. Ang modawat nga opisina mokumpirma sa requirements, eligibility ug tabang.',
    freeReminder: 'Libre ang pag-apply sa tabang sa gobyerno. Likayi ang fixer.',
  },
  ilocano: {
    title: 'Giya iti Panagdawat ti Tulong iti Tanem ken Panaglamay',
    shareTitle: 'Checklist para iti Tulong iti Panangitanem',
    sheetTitle: 'Dawat ti Tulong iti Panangitanem ken Checklist dagiti Dokumento',
    fieldLabels: ['Nagan ti Natay', 'Nagan ti Agkiddaw', 'Relasion iti Natay', 'Address ti Natay / Sangkabalayan', 'Puneraria', 'Nabati a Bayadan iti Tanem'],
    documentTitle: 'Dagiti dokumento a pasingkedan iti opisina a mangawat',
    documentNote: 'Iladawan ti DSWD AICS Citizen’s Charter ken FAQ dagiti dokumento ken kasukat. Saludsoden iti mangawat a DSWD wenno LGU desk no ania a kombinasion ti kasapulan iti dawat.',
    checklist: [
      'Pammaneknek ti Ipapatay: Narehistro a Death Certificate wenno Certified True Copy. Saludsoden no mabalin ti sertipikasion manipud iti ospital, doktor, imam (Moro), wenno lider ti tribu (IP) para iti nakaugalian a panangitanem.',
      'Funeral Contract (pammaneknek ti tulag maipapan iti tanem): Napirmaan a kontrata. Saludsoden iti desk dagiti kasukat iti FAQ, kas iti funeral statement wenno sertipikasion ti barangay para iti gastos ti nakaugalian a panagaramid ti lungon, ken ania a kombinasion ti kasapulan.',
      'Pammaneknek ti Saan Pay a Nababayadan: Promissory Note, Certificate of Balance, wenno Funeral Statement of Account a mangipakita iti nabati a bayadan. Pasingkedan iti desk ti kasapulan a kombinasion.',
      'Official Receipt (OR), no awaten ti desk para iti kasaso. Pasingkedan pay laeng sakbay nga agpannuray iti resibo laeng.',
      'Umiso nga ID ti agkiddaw. Saludsoden iti opisina no kasapulan ti Proof of Relationship wenno napirmaan nga Authorization Letter para iti agkiddaw.',
      'Transfer Permit no agdawat iti tulong iti pannakaiyalis ti bangkay. Adda eksepsion iti DSWD FAQ para iti pamilia a Moro ken Indigenous Peoples (IP) a mangsursurot iti nakaugalian a panangitanem. Pasingkedan iti desk a mangawat.',
      'Barangay Certificate of Indigency wenno Social Case Study Report, no kasapulan ti opisina wenno ti lebel ti gatad a dawaten.',
    ],
    savedDeathNote: 'Adda naisave a file. Ipaberipika pay ti certified true copy iti mangawat a desk.',
    sections: [
      {
        title: 'Agsaludsod a sangsangkamaysa iti DSWD AICS ken LGU',
        body: 'Mabalin a mangted ti DSWD AICS Burial Assistance iti kuarta wenno Guarantee Letter para iti katinnulong a puneraria kalpasan ti assessment. Mabalin met nga agsaludsod iti LGU maipapan iti tulong iti tanem wenno cremation iti CSWDO/MSWDO/PSWDO wenno opisina ti Mayor wenno Governor. Ibagam iti tunggal opisina ti tulong a naawat ken pasingkedam ti nabati a bayadan iti tanem.',
      },
      {
        title: 'Naisina a funeral claims iti SSS, GSIS ken ECC',
        body: 'Usarem ti funeral aid link iti baba tapno masuri dagiti naisina a benepisio ti SSS (RA 11199), GSIS (RA 8291), wenno ECC (PD 626). Para laeng ti ECC funeral assistance iti ipapatay a mainaig iti trabaho ken maibilang a compensable. Ti tunggal ahensia ti mangusig iti bukodna a claims.',
      },
      {
        title: 'PCSO MAP ken gastos iti tanem',
        body: 'Sakupen ti PCSO Medical Access Program (MAP) dagiti medikal a gastos kas iti bayadan iti ospital, dialysis, chemotherapy, wenno agas. Saan a sakup ti MAP ti bayadan iti puneraria wenno tanem. Itugot dagitoy iti DSWD wenno LGU burial assistance desk.',
      },
    ],
    shareRoutes: [
      'Agsaludsod a sangsangkamaysa iti DSWD AICS Burial ken iti social welfare office ti LGU (CSWDO/MSWDO/PSWDO). Ibagam ti tulong a naawat ken pasingkedam iti tunggal desk ti nabati a bayadan iti tanem.',
      'Sukimaten dagiti naisina a claims iti SSS (RA 11199), GSIS (RA 8291) ken ECC (PD 626). Para laeng ti ECC iti ipapatay a mainaig iti trabaho ken maibilang a compensable.',
    ],
    disclosure: 'Agdawatak iti assessment para iti tulong iti tanem. Ibagak iti tunggal opisina ti tulong a naawat ken pasingkedak ti nabati a bayadan.',
    disclaimer: 'Worksheet para iti panagsagana. Ti mangawat nga opisina ti mangpasingked kadagiti kasapulan, eligibility ken tulong.',
    freeReminder: 'Libre ti panag-apply iti tulong ti gobierno. Liklikam dagiti fixer.',
  },
};

export function getBurialAidStackingGuide(language: Language) {
  const { title, documentTitle, documentNote, checklist, sections, disclaimer } = burialCopy[language] ?? burialCopy.taglish;
  return { title, documentTitle, documentNote, checklist, sections, disclaimer };
}

export function buildBurialShareText(language: Language): string {
  const copy = burialCopy[language] ?? burialCopy.taglish;
  return [
    copy.shareTitle,
    '',
    ...copy.shareRoutes,
    '',
    copy.documentNote,
    ...copy.checklist.map(item => `[ ] ${item}`),
    '',
    copy.freeReminder,
    productionUrl,
  ].join('\n');
}

export function getBurialAidSheetContent(
  patient: PatientProfile,
  representative: RepresentativeProfile,
  _medicalCase: MedicalCase,
  documents: StoredDocument[],
  language: Language,
) {
  const copy = burialCopy[language] ?? burialCopy.taglish;
  const deceased = [patient.firstName, patient.middleName, patient.lastName].map(part => part?.trim()).filter(Boolean).join(' ');
  const { street, barangay, cityMunicipality, province, region } = patient.address;
  const address = [street, barangay, cityMunicipality, province, region].map(part => part?.trim()).filter(Boolean).join(', ');
  const claimant = representative.isPatientHimself === false ? representative.fullName?.trim() : '';
  const relationship = claimant && representative.relationshipToPatient?.trim();
  const values = [
    deceased,
    claimant,
    relationship === 'Iba pa / Other' ? '' : relationship,
    address,
    '',
    '',
  ];
  const hasSavedDeathCertificate = documents.some(document => document.docType === 'death_certificate');
  return {
    title: copy.sheetTitle,
    fields: copy.fieldLabels.map((label, index) => ({ label, value: values[index] || blank })),
    checklist: copy.checklist.map((item, index) => {
      const note = index === 0 && hasSavedDeathCertificate ? ` ${copy.savedDeathNote}` : '';
      return `[ ] ${item}${note}`;
    }),
    disclosure: copy.disclosure,
    disclaimer: copy.disclaimer,
  };
}

export function buildBurialAidSheetText(
  patient: PatientProfile,
  representative: RepresentativeProfile,
  medicalCase: MedicalCase,
  documents: StoredDocument[],
  language: Language,
): string {
  const sheet = getBurialAidSheetContent(patient, representative, medicalCase, documents, language);
  return [
    sheet.title,
    '',
    ...sheet.fields.map(({ label, value }) => `${label}: ${value}`),
    '',
    ...sheet.checklist,
    '',
    sheet.disclosure,
    sheet.disclaimer,
  ].join('\n');
}
