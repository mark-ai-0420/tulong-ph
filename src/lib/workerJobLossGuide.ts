import type { Language, LocalizedMap } from './i18n.ts';
import type { WorkerWorksheetFields } from './storage.ts';
import type { WorkerCalculationResult, WorkerProfileInput } from '../types/worker.ts';

export function shouldShowJobLossPack(profile: WorkerProfileInput): boolean {
  return profile.sector === 'displaced' || profile.scenario === 'unemployment' || profile.scenario === 'wages'
    || profile.involuntarilySeparated || (Boolean(profile.separationCause) && profile.separationCause !== 'none');
}

export function getUnremittedGuideMode(profile: WorkerProfileInput): 'open' | 'collapsed' | 'hidden' {
  if (profile.sector === 'government') return 'hidden';
  if (!profile.employerRemittancesCurrent) return 'open';
  return shouldShowJobLossPack(profile) ? 'collapsed' : 'hidden';
}

const phases = ['0-24h', '24-48h', '48-72h'] as const;
const contributionOffices = [
  'SSS (RA 11199): My.SSS → Accounts Management',
  'PhilHealth (RA 11223): Member Portal → PhilHealth Regional Office (PRO)',
  'Pag-IBIG (RA 9679): Virtual Pag-IBIG → Pag-IBIG Branch',
] as const;

const copy = {
  en: {
    employmentDetails: 'Employment details',
    followUpLabel: 'Requested reply',
    playbookTitle: 'First 72 Hours After Job Loss',
    guidance: 'Use this checklist to prepare. Each agency confirms eligibility and what help is available.',
    timeline: [
      ['Keep your termination notice and request a COE', 'Save the written notice showing your separation date and reason. Request a Certificate of Employment (COE) in writing and keep proof. DOLE Labor Advisory 06-20 gives the employer 3 days from your request to issue it.'],
      ['Start your SSS claim and track final pay', 'If eligible, file for the SSS Unemployment Benefit in My.SSS within 1 year of involuntary separation (Rule 27, Section 5 of the IRR of RA 11199). Follow the SSS instructions to request the DOLE Certificate of Involuntary Separation. Under DOLE Labor Advisory 06-20, final pay is due within 30 days of separation unless a more favorable policy or agreement applies.'],
      ['Update PhilHealth and look for short-term support', 'Ask PhilHealth about continuing as a voluntary/self-paying member or qualifying as an indigent/indirect contributor (RA 11223). Ask DOLE about temporary TUPAD work, your local PESO about job referrals, and TESDA about training.'],
    ],
    remittanceTitle: 'Unremitted Contributions Playbook (SSS / PhilHealth / Pag-IBIG)',
    remittance: [
      ['Compare deductions with posted contributions', 'Keep payslips showing deductions, your employment record, and copies of your contribution records. List missing months and amounts.'],
      ['Ask HR to reconcile the records', 'Send HR a written request for proof of remittance or correction. Keep a copy of your request and any reply.'],
      ['File a formal complaint with the relevant agency', 'Bring your evidence and ask the office below how to file a non-remittance complaint. Keep the reference number. For help with the employer dispute, call DOLE Hotline 1349.'],
    ],
    title: 'HR Final Pay & COE Follow-Up Letter (DOLE LA 06-20)',
    copyButton: 'Copy Letter',
    copied: 'Letter copied.',
    manual: 'Automatic copy was unavailable. Copy the selected letter manually.',
    manualLabel: 'Letter text for manual copy',
    openPacket: 'Open in Printable Worker Packet',
    wipeBlocked: 'Worksheet export is paused while the privacy wipe is in progress or needs a retry.',
    labels: ['Worker', 'Employer', 'Employer address', 'Employment start date', 'Employment end date'],
    salutation: 'Dear Human Resources,',
    request: 'Please provide a written breakdown and release date for my final pay and issue my Certificate of Employment (COE). DOLE Labor Advisory 06-20 provides for final pay within 30 days of separation unless a more favorable policy or agreement applies, and a COE within 3 days of the request.',
    thirteenth: 'Please include any pro-rated 13th-month pay due under PD 851.',
    separation: 'Please review any separation pay due under Labor Code Art. 298/299.',
    unpaid: 'Unpaid amounts or periods to review',
    estimate: 'Estimated amounts to verify with payroll',
    items: ['Unpaid basic salary', 'Pro-rated 13th-month pay', 'Unused service incentive leave (SIL)', 'Separation pay', 'Unpaid overtime', 'Unpaid regular holiday pay'],
    total: 'Estimated total',
    followUp: 'Please reply within 5 working days. If the issue remains unresolved, I may seek free conciliation through DOLE SEnA (Hotline 1349).',
    closing: 'Respectfully,',
    signature: 'Signature',
    date: 'Date',
    disclaimer: 'Preparation template only. Verify the details before sending. Estimates do not establish the amount owed.',
  },
  taglish: {
    employmentDetails: 'Detalye ng trabaho',
    followUpLabel: 'Hiling na tugon',
    playbookTitle: 'Unang 72 Oras Matapos Mawalan ng Trabaho',
    guidance: 'Gabay ito sa paghahanda. Ang bawat ahensya ang magpapatunay ng eligibility at magsasabi kung anong tulong ang available.',
    timeline: [
      ['Itabi ang termination notice at humingi ng COE', 'Itabi ang nakasulat na notice na may petsa at dahilan ng separation. Humingi nang nakasulat ng Certificate of Employment (COE) at itabi ang patunay ng request. Sa DOLE Labor Advisory 06-20, 3 araw mula sa request ang palugit ng employer para ibigay ito.'],
      ['Simulan ang SSS claim at bantayan ang final pay', 'Kung kwalipikado, mag-file ng SSS Unemployment Benefit sa My.SSS sa loob ng 1 taon mula sa involuntary separation (Rule 27, Section 5 of the IRR of RA 11199). Sundin ang tagubilin ng SSS sa paghingi ng DOLE Certificate of Involuntary Separation. Sa DOLE Labor Advisory 06-20, dapat ibigay ang final pay sa loob ng 30 araw mula sa separation maliban kung may mas pabor na patakaran o kasunduan.'],
      ['I-update ang PhilHealth at maghanap ng pansamantalang tulong', 'Magtanong sa PhilHealth kung puwedeng magpatuloy bilang voluntary/self-paying member o maging indigent/indirect contributor (RA 11223). Magtanong sa DOLE tungkol sa pansamantalang trabaho sa TUPAD, sa lokal na PESO tungkol sa job referrals, at sa TESDA tungkol sa training.'],
    ],
    remittanceTitle: 'Gabay sa Hindi Naihulog na Kontribusyon (SSS / PhilHealth / Pag-IBIG)',
    remittance: [
      ['Ikumpara ang kaltas at nakatalang hulog', 'Itabi ang payslips na may kaltas, employment record, at mga kopya ng contribution records. Ilista ang mga buwan at halagang kulang.'],
      ['Ipaayos sa HR ang records', 'Sumulat sa HR para humingi ng patunay ng hulog o pagpapaayos ng record. Itabi ang kopya ng request at sagot.'],
      ['Magsampa ng pormal na reklamo sa kaukulang ahensya', 'Dalhin ang ebidensya at magtanong sa tanggapan sa ibaba kung paano magreklamo tungkol sa hindi naihulog na kontribusyon. Itabi ang reference number. Para sa tulong sa usapin sa employer, tumawag sa DOLE Hotline 1349.'],
    ],
    title: 'Liham sa HR para sa Final Pay at COE (DOLE LA 06-20)',
    copyButton: 'Kopyahin ang Liham',
    copied: 'Nakopya ang liham.',
    manual: 'Hindi gumana ang awtomatikong pagkopya. Kopyahin nang mano-mano ang napiling teksto.',
    manualLabel: 'Teksto ng liham para kopyahin',
    openPacket: 'Buksan sa Printable Worker Packet',
    wipeBlocked: 'Pansamantalang nakahinto ang pag-export habang nagbubura ng datos o kailangang ulitin ang pagbura.',
    labels: ['Manggagawa', 'Employer', 'Address ng employer', 'Petsa ng pagsisimula', 'Petsa ng pagtatapos'],
    salutation: 'Sa Human Resources,',
    request: 'Hinihiling ko po ang nakasulat na breakdown at petsa ng release ng final pay ko, pati ang Certificate of Employment (COE). Sa DOLE Labor Advisory 06-20, dapat ibigay ang final pay sa loob ng 30 araw mula sa separation maliban kung may mas pabor na patakaran o kasunduan. Dapat ibigay ang COE sa loob ng 3 araw mula sa request.',
    thirteenth: 'Pakisama po ang anumang pro-rated na 13th-month pay na dapat bayaran sa ilalim ng PD 851.',
    separation: 'Pakisuri rin po ang anumang separation pay na dapat bayaran sa ilalim ng Labor Code Art. 298/299.',
    unpaid: 'Mga hindi pa bayad na halaga o panahong dapat suriin',
    estimate: 'Mga tinatayang halaga na susuriin sa payroll',
    items: ['Hindi bayad na basic salary', 'Pro-rated na 13th-month pay', 'Hindi nagamit na service incentive leave (SIL)', 'Separation pay', 'Hindi bayad na overtime', 'Hindi bayad na regular holiday pay'],
    total: 'Tinatayang kabuuan',
    followUp: 'Sana po ay makasagot kayo sa loob ng 5 araw ng trabaho. Kung hindi pa rin maresolba, maaari po akong humingi ng libreng conciliation sa DOLE SEnA (Hotline 1349).',
    closing: 'Gumagalang,',
    signature: 'Lagda',
    date: 'Petsa',
    disclaimer: 'Template para sa paghahanda. Suriin ang detalye bago ipadala. Tantiya lamang ang mga halaga at kailangan pa itong kumpirmahin.',
  },
  cebuano: {
    employmentDetails: 'Mga detalye sa trabaho',
    followUpLabel: 'Gihangyong tubag',
    playbookTitle: 'Unang 72 Oras Human Mawad-i og Trabaho',
    guidance: 'Giya kini sa pagpangandam. Ang matag ahensya ang mosusi kon kwalipikado ka ug unsay tabang nga anaa.',
    timeline: [
      ['Tipigi ang termination notice ug pangayo og COE', 'Tipigi ang sinulat nga pahibalo nga adunay petsa ug rason sa pagtapos sa trabaho. Pangayo og Certificate of Employment (COE) pinaagi sa sulat ug tipigi ang pamatuod. Sa DOLE Labor Advisory 06-20, adunay 3 ka adlaw ang employer gikan sa imong hangyo aron ihatag kini.'],
      ['Sugdi ang SSS claim ug bantayi ang final pay', 'Kon kwalipikado, i-file ang SSS Unemployment Benefit sa My.SSS sulod sa 1 ka tuig gikan sa involuntary separation (Rule 27, Section 5 of the IRR of RA 11199). Sunda ang giya sa SSS sa pagpangayo sa DOLE Certificate of Involuntary Separation. Sa DOLE Labor Advisory 06-20, ihatag ang final pay sulod sa 30 ka adlaw gikan sa pagtapos sa trabaho gawas kon adunay mas paborableng polisiya o kasabotan.'],
      ['I-update ang PhilHealth ug pangitag temporaryong tabang', 'Pangutana sa PhilHealth kon makapadayon ka isip voluntary/self-paying member o mahimong indigent/indirect contributor (RA 11223). Pangutana sa DOLE bahin sa temporaryong trabaho sa TUPAD, sa lokal nga PESO bahin sa mga referral sa trabaho, ug sa TESDA bahin sa pagbansay.'],
    ],
    remittanceTitle: 'Giya sa Wala Mahulog nga Kontribusyon (SSS / PhilHealth / Pag-IBIG)',
    remittance: [
      ['Itandi ang kaltas sa nakarekord nga kontribusyon', 'Tipigi ang mga payslip nga nagpakita sa kaltas, employment record, ug mga kopya sa contribution record. Ilista ang kulang nga mga bulan ug kantidad.'],
      ['Hangyoa ang HR nga susihon ang rekord', 'Pagsulat sa HR aron mangayo og pamatuod sa paghulog o pagtul-id sa rekord. Tipigi ang kopya sa hangyo ug tubag.'],
      ['Pag-file og pormal nga reklamo sa hustong ahensya', 'Dad-a ang ebidensya ug pangutana sa opisina sa ubos unsaon pag-file og reklamo sa wala mahulog nga kontribusyon. Tipigi ang reference number. Alang sa tabang sa panaglalis sa employer, tawag sa DOLE Hotline 1349.'],
    ],
    title: 'Sulat sa HR Bahin sa Final Pay ug COE (DOLE LA 06-20)',
    copyButton: 'Kopyaha ang Sulat',
    copied: 'Nakopya ang sulat.',
    manual: 'Wala makopya awtomatiko. Kopyaha ang piniling teksto sa sulat.',
    manualLabel: 'Teksto sa sulat nga kopyahon',
    openPacket: 'Ablihi sa Printable Worker Packet',
    wipeBlocked: 'Gihunong sa pagkakaron ang pag-export samtang gipapas ang datos o kinahanglan usbon ang pagpapas.',
    labels: ['Trabahante', 'Employer', 'Adres sa employer', 'Petsa sa pagsugod', 'Petsa sa pagtapos'],
    salutation: 'Alang sa Human Resources,',
    request: 'Mangayo ko og sinulat nga detalye ug petsa sa paghatag sa akong final pay, ug sa akong Certificate of Employment (COE). Sa DOLE Labor Advisory 06-20, ihatag ang final pay sulod sa 30 ka adlaw gikan sa pagtapos sa trabaho gawas kon adunay mas paborableng polisiya o kasabotan. Ihatag ang COE sulod sa 3 ka adlaw gikan sa hangyo.',
    thirteenth: 'Palihog iapil ang pro-rated nga 13th-month pay nga angay bayran ubos sa PD 851.',
    separation: 'Palihog susiha usab ang separation pay nga angay bayran ubos sa Labor Code Art. 298/299.',
    unpaid: 'Mga kantidad o panahon nga wala pa mabayri',
    estimate: 'Gibanabanang kantidad nga susihon sa payroll',
    items: ['Wala mabayring batakang suweldo', 'Pro-rated nga 13th-month pay', 'Wala magamit nga service incentive leave (SIL)', 'Separation pay', 'Wala mabayring overtime', 'Wala mabayring regular holiday pay'],
    total: 'Gibanabanang kinatibuk-an',
    followUp: 'Palihog tubag sulod sa 5 ka adlaw sa trabaho. Kon wala pa masulbad ang isyu, mahimo kong mangayo og libreng conciliation sa DOLE SEnA (Hotline 1349).',
    closing: 'Matinahuron,',
    signature: 'Pirma',
    date: 'Petsa',
    disclaimer: 'Panig-ingnan alang sa pagpangandam. Susiha ang mga detalye sa dili pa ipadala. Kinahanglang kumpirmahon pa ang gibanabanang kantidad.',
  },
  ilocano: {
    employmentDetails: 'Detalye ti trabaho',
    followUpLabel: 'Makiddaw a sungbat',
    playbookTitle: 'Umuna a 72 nga Oras Kalpasan a Napukaw ti Trabaho',
    guidance: 'Bagnus daytoy iti panagsagana. Tunggal ahensia ti mangpasingked no kualipikado ka ken no ania a tulong ti adda.',
    timeline: [
      ['Idulin ti termination notice ken agkiddaw iti COE', 'Idulin ti naisurat a pakaammo nga addaan iti petsa ken rason ti pannakasardeng ti trabaho. Agkiddaw iti Certificate of Employment (COE) babaen iti surat ken idulin ti pammaneknek. Iti DOLE Labor Advisory 06-20, masapul nga ited ti employer ti COE iti uneg ti 3 nga aldaw manipud iti kiddaw.'],
      ['Rugian ti SSS claim ken bantayan ti final pay', 'No kualipikado ka, ag-file iti SSS Unemployment Benefit iti My.SSS iti uneg ti 1 a tawen manipud iti involuntary separation (Rule 27, Section 5 of the IRR of RA 11199). Suroten ti instruksion ti SSS iti panagkiddaw iti DOLE Certificate of Involuntary Separation. Iti DOLE Labor Advisory 06-20, masapul nga ited ti final pay iti uneg ti 30 nga aldaw manipud iti pannakasardeng ti trabaho malaksid no adda napaborpabor a pagannurotan wenno tulag.'],
      ['I-update ti PhilHealth ken agsapul iti temporaryo a tulong', 'Agsaludsod iti PhilHealth no mabalin nga agtultuloy kas voluntary/self-paying member wenno kualipikado kas indigent/indirect contributor (RA 11223). Agsaludsod iti DOLE maipapan iti temporaryo a trabaho iti TUPAD, iti lokal a PESO maipapan iti referral iti trabaho, ken iti TESDA maipapan iti panagsanay.'],
    ],
    remittanceTitle: 'Bagnus iti Saan a Naihulog a Kontribusion (SSS / PhilHealth / Pag-IBIG)',
    remittance: [
      ['Idilig ti nakaltas iti nailista a kontribusion', 'Idulin dagiti payslip a mangipakita iti kaltas, rekord ti trabaho, ken dagiti kopia ti rekord ti kontribusion. Ilista dagiti bulan ken gatad a kurang.'],
      ['Kiddawen iti HR a kitaenna ti rekord', 'Agsurat iti HR tapno agkiddaw iti pammaneknek ti pannakaihulog wenno pannakatarimaan ti rekord. Idulin ti kopia ti kiddaw ken sungbat.'],
      ['Ag-file iti pormal a reklamo iti maitutop nga ahensia', 'Itugot ti pammaneknek ken agsaludsod iti opisina iti baba no kasano ti ag-file iti reklamo maipapan iti saan a naihulog a kontribusion. Idulin ti reference number. Para iti tulong iti riri iti employer, tumawag iti DOLE Hotline 1349.'],
    ],
    title: 'Surat iti HR para iti Final Pay ken COE (DOLE LA 06-20)',
    copyButton: 'Kopiaen ti Surat',
    copied: 'Nakopia ti surat.',
    manual: 'Saan a nakopia nga automatiko. Kopiaen ti napili a teksto ti surat.',
    manualLabel: 'Teksto ti surat a kopiaen',
    openPacket: 'Luktan iti Printable Worker Packet',
    wipeBlocked: 'Naisardeng ti export kabayatan ti panagpunas ti datos wenno no masapul nga uliten ti panagpunas.',
    labels: ['Trabahador', 'Employer', 'Adres ti employer', 'Petsa ti panangrugi', 'Petsa ti panagpatingga'],
    salutation: 'Para iti Human Resources,',
    request: 'Agkiddawak iti naisurat a listaan ken petsa ti pannakaited ti final pay-ko, ken iti Certificate of Employment (COE). Iti DOLE Labor Advisory 06-20, masapul nga ited ti final pay iti uneg ti 30 nga aldaw manipud iti pannakasardeng ti trabaho malaksid no adda napaborpabor a pagannurotan wenno tulag. Masapul nga ited ti COE iti uneg ti 3 nga aldaw manipud iti kiddaw.',
    thirteenth: 'Pangaasi nga iraman ti pro-rated a 13th-month pay a maikari iti babaen ti PD 851.',
    separation: 'Pangaasi a kitaen met ti separation pay a maikari iti babaen ti Labor Code Art. 298/299.',
    unpaid: 'Dagiti gatad wenno panawen a saan pay a nabayadan',
    estimate: 'Dagiti pattapatta a gatad a kitaen iti payroll',
    items: ['Kangrunaan a sueldo a saan a nabayadan', 'Pro-rated a 13th-month pay', 'Saan a nagamit a service incentive leave (SIL)', 'Separation pay', 'Overtime a saan a nabayadan', 'Regular holiday pay a saan a nabayadan'],
    total: 'Pattapatta a dagup',
    followUp: 'Pangaasi a sumungbat iti uneg ti 5 nga aldaw ti trabaho. No saan pay a marisut ti isyu, makapagkiddawak iti libre a conciliation babaen iti DOLE SEnA (Hotline 1349).',
    closing: 'Sipadarayaw,',
    signature: 'Pirma',
    date: 'Petsa',
    disclaimer: 'Pagarigan para iti panagsagana. Kitaen dagiti detalye sakbay nga ipatulod. Masapul pay a mapasingked dagiti pattapatta a gatad.',
  },
} as const satisfies LocalizedMap<unknown>;
const copyByLanguage: LocalizedMap<(typeof copy)[keyof typeof copy]> = copy;

const localeByLanguage: LocalizedMap<string> = {
  taglish: 'fil-PH',
  cebuano: 'ceb-PH',
  ilocano: 'ilo-PH',
  en: 'en-PH',
};

export function getWorkerJobLossCopy(language: Language) {
  const { playbookTitle, guidance, remittanceTitle, title, copyButton, copied, manual, manualLabel, openPacket, wipeBlocked, labels, unpaid } = copyByLanguage[language] ?? copyByLanguage.taglish;
  const locale = localeByLanguage[language] ?? localeByLanguage.taglish;
  return { playbookTitle, guidance, remittanceTitle, title, copyButton, copied, manual, manualLabel, openPacket, wipeBlocked, locale, labels, unpaid };
}

export function getJobLoss72HourSteps(language: Language) {
  return (copyByLanguage[language] ?? copyByLanguage.taglish).timeline.map(([title, detail], index) => ({ hours: phases[index], title, detail }));
}

export function getUnremittedContributionsGuide(language: Language) {
  return (copyByLanguage[language] ?? copyByLanguage.taglish).remittance.map(([title, detail], index) => ({
    title, detail, offices: index === 2 ? contributionOffices : [],
  }));
}

const blank = '________________________';
const money = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const senaEstimateTotal = /^TOTAL ESTIMATED SENA CLAIM: PHP \d+\.\d{2}$/;
const senaEstimateRows = [
  /^Unpaid Basic Salary \([\d.]+ days @ PHP \d+\.\d{2}\/day\): PHP \d+\.\d{2}$/,
  /^Pro-Rata 13th Month Pay \([\d.]+ months \/ 12 - PD 851\): PHP \d+\.\d{2}$/,
  /^Unused Service Incentive Leave \([\d.]+ days - Art\. 95\): PHP \d+\.\d{2}$/,
  /^Statutory Separation Pay \(\d+ years - Art\. 298(?:\/299)?, Labor Code\): PHP \d+\.\d{2}$/,
  /^Unpaid OT \/ Holiday Pay: PHP \d+\.\d{2} \(OT [\d.]+ hours: PHP \d+\.\d{2}; Holiday [\d.]+ days: PHP \d+\.\d{2}\)$/,
];

export function getHrDemandLetterContent(
  profile: WorkerProfileInput, worksheet: WorkerWorksheetFields, result: WorkerCalculationResult, language: Language,
) {
  const text = copyByLanguage[language] ?? copyByLanguage.taglish;
  const claims = result.wageClaims;
  const fields = [
    worksheet.worksheetName, worksheet.worksheetEmployer, worksheet.worksheetEmployerAddress,
    worksheet.worksheetStartDate, worksheet.worksheetEndDate,
  ].map((value, index) => ({ label: text.labels[index], value: value.trim() || blank }));
  const request: string[] = [text.request, text.thirteenth];
  if (profile.separationCause && profile.separationCause !== 'none') request.push(text.separation);
  // Strip a saved SEnA prefill only at the start, where the transfer writes it.
  const unpaidDetails = worksheet.worksheetUnpaidDetails;
  const detailLines = unpaidDetails.split(/\r\n?|\n/);
  const totalIndex = detailLines.findIndex(line => senaEstimateTotal.test(line.trim()));
  const hasLeadingEstimate = totalIndex >= 0 && detailLines.slice(0, totalIndex).every(line => {
    const row = line.trim();
    return !row || senaEstimateRows.some(pattern => pattern.test(row));
  });
  const details = (hasLeadingEstimate
    ? detailLines.slice(totalIndex + 1).join('\n')
    : unpaidDetails).trim();
  const amounts = [
    claims.unpaidBasicPay, claims.thirteenthMonthPay, claims.monetizedSIL, claims.separationPay,
    claims.overtimePay, claims.holidayPay,
  ];
  const sections: { label: string; lines: string[] }[] = [];
  if (details || claims.totalClaim <= 0) {
    sections.push({ label: text.unpaid, lines: [details || blank] });
  }
  if (claims.totalClaim > 0) {
    const lines = amounts.flatMap((amount, index) => amount > 0 ? [`${text.items[index]}: PHP ${money.format(amount)}`] : []);
    lines.push(`${text.total}: PHP ${money.format(claims.totalClaim)}`);
    sections.push({ label: text.estimate, lines });
  }
  return { title: text.title, employmentDetails: text.employmentDetails, fields, salutation: text.salutation, request, sections, followUp: text.followUp, followUpLabel: text.followUpLabel,
    closing: text.closing, signature: text.signature, date: text.date, disclaimer: text.disclaimer };
}

export function buildHrDemandLetter(
  profile: WorkerProfileInput, worksheet: WorkerWorksheetFields, result: WorkerCalculationResult, language: Language,
): string {
  const letter = getHrDemandLetterContent(profile, worksheet, result, language);
  return [
    letter.title,
    letter.fields.map(({ label, value }) => `${label}: ${value}`).join('\n'),
    letter.salutation,
    letter.request.join('\n'),
    ...letter.sections.map(({ label, lines }) => [`${label}:`, ...lines].join('\n')),
    letter.followUp,
    `${letter.closing}\n${letter.fields[0].value}\n${letter.signature}: ${blank}\n${letter.date}: ${blank}`,
    letter.disclaimer,
  ].join('\n\n').replace(/\u2014/g, '-');
}
