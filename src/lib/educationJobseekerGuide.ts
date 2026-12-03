import type { Language, LocalizedMap } from './i18n.ts';
import type { StudentEducationProfile } from '../types/education.ts';

type JobseekerProfile = StudentEducationProfile & { barangay?: string; province?: string };

const blank = '________________________';
const statute = 'RA 11261';
const implementingRules = 'IRR (Joint Memorandum Circular No. 001, s. 2019)';

// This heuristic only sets the initial display. The barangay assesses eligibility.
export function getFirstTimeJobseekerMode(profile: StudentEducationProfile): 'open' | 'collapsed' {
  const { educationLevel, yearLevel, age } = profile;
  return educationLevel === 'tvet' || educationLevel === 'medicine'
    || (educationLevel === 'college' && yearLevel >= 3)
    || (educationLevel === 'shs' && yearLevel >= 12)
    || age >= 18
    ? 'open'
    : 'collapsed';
}

const copy = {
  en: {
    title: 'RA 11261 First-Time Jobseeker Worksheet',
    overview: 'The barangay confirms eligibility for Filipino citizens actively looking for work for the first time. Under RA 11261 Section 5 and the IRR, you need at least 6 months of residence in the barangay. You can use the benefit once, for one free copy per covered document or transaction.',
    certification: 'Annex A: Free Barangay Certification, issued and signed by the Punong Barangay or an authorized barangay officer. The benefit is valid for 1 year from issuance under the IRR.',
    oath: 'Annex B / DOLE Form 2: The barangay administers the Oath of Undertaking under the IRR before it issues the certification. Review and fill in your own declarations before the barangay officer.',
    original: 'Under IRR Section 8(c), present the original Barangay Certification at each agency. Ask the agency whether it keeps a photocopy. You still need to show the original.',
    coveredHeading: 'Covered documents under RA 11261 Section 4 and the IRR (one free copy each)',
    medical: 'Medical Certificate from a public hospital. Laboratory tests and other medical procedures still carry their usual fees.',
    school: 'Transcript of Records (TOR), diploma or certificate of graduation/completion from State Universities and Colleges (SUCs) and Local Universities and Colleges (LUCs). Ask private schools about their fees.',
    csc: 'CSC Certificate of Eligibility after you have earned eligibility.',
    other: 'Other government documents required by your employer.',
    excluded: 'RA 11261 Section 8 excludes PRC licensure exam fees, DFA passport processing and authentication/red ribbon fees (DFA now uses the term Apostille where applicable), CSC Career Service Examination fees, and LTO driver’s license fees.',
    jobStart: 'RA 11261 Section 10 excludes beneficiaries of JobStart (RA 10869) or other laws that grant similar fee exemptions.',
    fields: ['Full Name', 'Age', 'Barangay', 'City / Municipality', 'Province', 'School', 'Course / Program'],
    declarations: [
      'Residence in this barangay: ____ years / ____ months',
      'First-time jobseeker status',
      'Prior use of the RA 11261 waiver',
      'JobStart (RA 10869) or similar fee exemption status',
      'Undertaking to report back to the barangay once employed',
      'Acknowledgment of the one-time benefit and its validity period',
      'Consent to use of personal data under the Data Privacy Act',
      'Attestation on proper use of the certification',
      'Applicant signature and date',
      'Barangay witness, designation and date',
    ],
    disclaimer: 'Preparation worksheet only. Use the official forms at your barangay. The barangay and each agency confirm the information and waiver requirements.',
  },
  taglish: {
    title: 'Worksheet sa Unang Paghahanap ng Trabaho (RA 11261)',
    overview: 'Barangay ang magkukumpirma kung kwalipikado ang mamamayang Pilipinong aktibong naghahanap ng unang trabaho. Sa RA 11261 Section 5 at IRR, kailangan ng hindi bababa sa 6 na buwang paninirahan sa barangay. Isang beses lang puwedeng gamitin ang benepisyo, na may isang libreng kopya bawat sakop na dokumento o transaksyon.',
    certification: 'Annex A: Libreng Barangay Certification na inilalabas at pinipirmahan ng Punong Barangay o ng awtorisadong opisyal. Ayon sa IRR, may 1 taon mula sa pag-isyu para gamitin ang benepisyo.',
    oath: 'Annex B / DOLE Form 2: Ayon sa IRR, pinangangasiwaan ng barangay ang Oath of Undertaking bago mag-isyu ng sertipikasyon. Suriin at sagutan ang sariling deklarasyon sa harap ng opisyal ng barangay.',
    original: 'Sa IRR Section 8(c), ipakita ang orihinal na Barangay Certification sa bawat ahensya. Itanong kung magtatabi sila ng photocopy. Kailangan mo pa ring ipakita ang orihinal.',
    coveredHeading: 'Mga dokumentong sakop ng RA 11261 Section 4 at IRR (isang libreng kopya bawat isa)',
    medical: 'Medical Certificate mula sa pampublikong ospital. May karaniwang bayad pa rin ang laboratory tests at ibang medical procedures.',
    school: 'Transcript of Records (TOR), diploma o certificate of graduation/completion mula sa State Universities and Colleges (SUCs) at Local Universities and Colleges (LUCs). Magtanong sa pribadong paaralan tungkol sa bayad.',
    csc: 'CSC Certificate of Eligibility kung nakakuha ka na ng eligibility.',
    other: 'Iba pang dokumento mula sa gobyerno na hinihingi ng employer.',
    excluded: 'Sa RA 11261 Section 8, may bayad pa rin ang PRC licensure exam, DFA passport processing at authentication/red ribbon (Apostille ang tawag ng DFA ngayon kung naaangkop), CSC Career Service Examination, at LTO driver’s license.',
    jobStart: 'Sa RA 11261 Section 10, hiwalay ang mga benepisyaryo ng JobStart (RA 10869) o ibang batas na nagbibigay ng katulad na fee exemption. Hindi sila sakop ng waiver na ito.',
    fields: ['Buong Pangalan', 'Edad', 'Barangay', 'Lungsod / Munisipalidad', 'Probinsya', 'Paaralan', 'Kurso / Programa'],
    declarations: [
      'Tagal ng paninirahan sa barangay: ____ taon / ____ buwan',
      'Katayuan sa unang paghahanap ng trabaho',
      'Dating paggamit ng waiver sa RA 11261',
      'Katayuan sa JobStart (RA 10869) o katulad na fee exemption',
      'Pangakong mag-uulat sa barangay kapag may trabaho na',
      'Pagkilala na isang beses lang ang benepisyo at may takdang bisa ito',
      'Pahintulot sa paggamit ng personal na datos ayon sa Data Privacy Act',
      'Pagpapatunay sa tamang paggamit ng sertipikasyon',
      'Lagda ng aplikante at petsa',
      'Saksi sa barangay, tungkulin at petsa',
    ],
    disclaimer: 'Worksheet para sa paghahanda. Gamitin ang opisyal na form sa barangay. Kukumpirmahin ng barangay at ng bawat ahensya ang impormasyon at requirements para sa waiver.',
  },
  cebuano: {
    title: 'Worksheet sa Unang Pagpangitag Trabaho (RA 11261)',
    overview: 'Ang barangay ang mokumpirma kon kwalipikado ang Pilipinong aktibong nangitag unang trabaho. Ubos sa RA 11261 Section 5 ug sa IRR, kinahanglan nga nagpuyo sa barangay sulod sa labing menos 6 ka bulan. Makausa ra magamit ang benepisyo, nga may usa ka libreng kopya sa matag sakop nga dokumento o transaksyon.',
    certification: 'Annex A: Libreng Barangay Certification nga ipagawas ug pirmahan sa Punong Barangay o awtorisadong opisyal sa barangay. Sumala sa IRR, adunay 1 ka tuig gikan sa pag-isyu aron magamit ang benepisyo.',
    oath: 'Annex B / DOLE Form 2: Sumala sa IRR, ang barangay ang mangulo sa Oath of Undertaking sa dili pa i-isyu ang sertipikasyon. Basaha ug tubaga ang kaugalingong deklarasyon atubangan sa opisyal sa barangay.',
    original: 'Ubos sa IRR Section 8(c), ipakita ang orihinal nga Barangay Certification sa matag ahensya. Pangutan-a kon magtipig ba sila og photocopy. Kinahanglan gihapon ipakita ang orihinal.',
    coveredHeading: 'Mga dokumentong sakop sa RA 11261 Section 4 ug IRR (usa ka libreng kopya matag dokumento)',
    medical: 'Medical Certificate gikan sa publikong ospital. Aduna gihapoy bayad ang laboratory tests ug uban pang medical procedure.',
    school: 'Transcript of Records (TOR), diploma o certificate sa pagtapos gikan sa State Universities and Colleges (SUCs) ug Local Universities and Colleges (LUCs). Pangutana sa pribadong eskwelahan bahin sa bayad.',
    csc: 'CSC Certificate of Eligibility kon nakab-ot na ang eligibility.',
    other: 'Ubang dokumento sa gobyerno nga gipangayo sa employer.',
    excluded: 'Ubos sa RA 11261 Section 8, adunay bayad gihapon ang PRC licensure exam, DFA passport processing ug authentication/red ribbon (Apostille ang tawag sa DFA karon kon angay), CSC Career Service Examination, ug LTO driver’s license.',
    jobStart: 'Ang RA 11261 Section 10 wala maglakip sa mga benepisyaryo sa JobStart (RA 10869) o sa ubang balaod nga naghatag og susamang fee exemption.',
    fields: ['Tibuok Ngalan', 'Edad', 'Barangay', 'Dakbayan / Munisipyo', 'Probinsya', 'Eskwelahan', 'Kurso / Programa'],
    declarations: [
      'Gidugayon sa pagpuyo sa barangay: ____ ka tuig / ____ ka bulan',
      'Kahimtang sa unang pagpangitag trabaho',
      'Naunang paggamit sa waiver sa RA 11261',
      'Kahimtang sa JobStart (RA 10869) o susamang fee exemption',
      'Saad nga mopahibalo sa barangay kon nakatrabaho na',
      'Pag-ila nga kausa ra ang benepisyo ug adunay takdang panahon sa paggamit',
      'Pagtugot sa paggamit sa personal nga datos ubos sa Data Privacy Act',
      'Pagpamatuod sa hustong paggamit sa sertipikasyon',
      'Pirma sa aplikante ug petsa',
      'Saksi sa barangay, katungdanan ug petsa',
    ],
    disclaimer: 'Worksheet alang sa pagpangandam. Gamita ang opisyal nga form sa barangay. Ang barangay ug matag ahensya ang mokumpirma sa impormasyon ug mga kinahanglanon sa waiver.',
  },
  ilocano: {
    title: 'Worksheet iti Umuna a Panagbirok iti Trabaho (RA 11261)',
    overview: 'Ti barangay ti mangkumpirma no kualipikado ti umili a Pilipino a sigagaget a mangbirbirok iti umuna a trabahona. Iti RA 11261 Section 5 ken iti IRR, masapul a nakapagtaeng iti barangay iti saan a nababbaba ngem 6 a bulan. Maminpinsan laeng a magun-od ti benepisio, iti maysa a libre a kopia iti tunggal masakupan a dokumento wenno transaksion.',
    certification: 'Annex A: Libre a Barangay Certification nga ipaulog ken pirmaan ti Punong Barangay wenno autorisado nga opisial ti barangay. Segun iti IRR, adda 1 a tawen manipud iti pannakaipaulog tapno magamit ti benepisio.',
    oath: 'Annex B / DOLE Form 2: Segun iti IRR, ti barangay ti mangimaton iti Oath of Undertaking sakbay nga ipaulogna ti sertipikasion. Basaem ken kompletuem dagiti bukodmo a deklarasion iti sango ti opisial ti barangay.',
    original: 'Iti IRR Section 8(c), ipakitam ti orihinal a Barangay Certification iti tunggal ahensia. Damagem no agidulinda iti photocopy. Masapul latta nga ipakitam ti orihinal.',
    coveredHeading: 'Dagiti dokumento a masakupan ti RA 11261 Section 4 ken IRR (maysa a libre a kopia iti tunggal dokumento)',
    medical: 'Medical Certificate manipud iti publiko nga ospital. Adda latta bayad dagiti laboratory test ken dadduma pay a medical procedure.',
    school: 'Transcript of Records (TOR), diploma wenno sertipiko iti panagturpos manipud iti State Universities and Colleges (SUCs) ken Local Universities and Colleges (LUCs). Damagem iti pribado a pagadalan dagiti bayad.',
    csc: 'CSC Certificate of Eligibility no nagun-odmo ti eligibility.',
    other: 'Dadduma pay a dokumento ti gobierno a kiddawen ti employer.',
    excluded: 'Iti RA 11261 Section 8, adda latta bayad ti PRC licensure exam, DFA passport processing ken authentication/red ribbon (Apostille ti awag ita ti DFA no maipakat), CSC Career Service Examination, ken LTO driver’s license.',
    jobStart: 'Saan a sakupen ti RA 11261 Section 10 dagiti benepisiario ti JobStart (RA 10869) wenno ti sabali a linteg a mangted iti kapada a fee exemption.',
    fields: ['Intero a Nagan', 'Edad', 'Barangay', 'Siudad / Munisipalidad', 'Probinsia', 'Pagadalan', 'Kurso / Programa'],
    declarations: [
      'Kapaut ti panagtaeng iti barangay: ____ a tawen / ____ a bulan',
      'Kasasaad iti umuna a panagbirok iti trabaho',
      'Napadas a panagusar iti waiver ti RA 11261',
      'Kasasaad iti JobStart (RA 10869) wenno kapada a fee exemption',
      'Kari a mangipakaammo iti barangay inton makasarak iti trabaho',
      'Panangawat a maminpinsan laeng ti benepisio ken adda patinggana',
      'Pammalubos iti panagusar iti personal a datos segun iti Data Privacy Act',
      'Panangpaneknek iti umiso a panagusar iti sertipikasion',
      'Pirma ti aplikante ken petsa',
      'Saksi iti barangay, akem ken petsa',
    ],
    disclaimer: 'Worksheet para iti panagsagana. Usarem ti opisial a form ti barangay. Ti barangay ken tunggal ahensia ti mangkumpirma iti impormasion ken kasapulan para iti waiver.',
  },
} satisfies LocalizedMap<Record<string, string | string[]>>;
const copyByLanguage: LocalizedMap<typeof copy.taglish> = copy;

export function getFirstTimeJobseekerGuide(language: Language) {
  const labels = copyByLanguage[language] ?? copyByLanguage.taglish;
  return {
    title: labels.title,
    citations: `${statute} • ${implementingRules}`,
    overview: labels.overview,
    certification: labels.certification,
    oath: labels.oath,
    original: labels.original,
    coveredHeading: labels.coveredHeading,
    checklist: [
      'Police Clearance / NBI Clearance',
      'Barangay Clearance / Barangay Certification',
      labels.medical,
      'PSA Birth Certificate / Marriage Certificate',
      labels.school,
      'Taxpayer Identification Number (TIN) / UMID',
      labels.csc,
      labels.other,
    ],
    excluded: `${labels.excluded} ${labels.jobStart}`,
    disclaimer: labels.disclaimer,
  };
}

export function getFirstTimeJobseekerWorksheetContent(profile: JobseekerProfile, language: Language) {
  const { title, citations, overview, certification, oath, original, coveredHeading, checklist, excluded, disclaimer } =
    getFirstTimeJobseekerGuide(language);
  const labels = copyByLanguage[language] ?? copyByLanguage.taglish;
  const values = [
    profile.fullName,
    Number.isFinite(profile.age) && profile.age > 0 ? String(profile.age) : '',
    profile.barangay,
    profile.cityMunicipality,
    profile.province,
    profile.schoolName,
    profile.degreeProgram,
  ];
  const [residency, ...declarations] = labels.declarations;

  return {
    title,
    citations,
    overview,
    certification,
    oath,
    original,
    coveredHeading,
    fields: labels.fields.map((label, index) => ({ label, value: values[index]?.trim() || blank })),
    declarations: [residency, ...declarations.map(item => `[ ] ${item}: ${blank}`)],
    checklist,
    excluded,
    disclaimer,
  };
}

export function buildFirstTimeJobseekerWorksheetText(profile: JobseekerProfile, language: Language): string {
  const sheet = getFirstTimeJobseekerWorksheetContent(profile, language);
  return [
    sheet.title,
    sheet.citations,
    '',
    sheet.overview,
    sheet.certification,
    sheet.original,
    '',
    ...sheet.fields.map(({ label, value }) => `${label}: ${value}`),
    '',
    sheet.oath,
    ...sheet.declarations,
    '',
    sheet.coveredHeading,
    ...sheet.checklist.map(item => `[ ] ${item}`),
    '',
    sheet.excluded,
    sheet.disclaimer,
  ].join('\n');
}
