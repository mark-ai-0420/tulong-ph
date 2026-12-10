import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { getDoctorRequestScript, getPrescriptionChecklist, GENERIC_MEDICINES } from '../src/lib/data/genericPrescriptionGuide.ts';
import { generateLGUScholarshipLetterDraft, getLGUScholarshipDetails, lguScholarshipPrograms } from '../src/lib/data/lguScholarships.ts';
import { buildFirstTimeJobseekerWorksheetText, getFirstTimeJobseekerGuide } from '../src/lib/educationJobseekerGuide.ts';
import * as glTracking from '../src/lib/glTracking.ts';
import { DOCUMENT_SLOTS } from '../src/lib/documentVault.ts';
import { buildBurialShareText, getBurialAidStackingGuide, getPhilHealthPosGuide } from '../src/lib/medicalEmergencyGuides.ts';
import { getQrPosterCopy } from '../src/lib/pdf/qrPosterPdfBuilder.ts';
import { parseDialableNumber } from '../src/lib/phoneUtils.ts';
import { buildEducationShareText, buildMedicalShareText, buildWorkerShareText } from '../src/lib/shareChecklist.ts';
import { amountThenBillCheck, PHILHEALTH_BILL_CHECK_NOTE, philhealthBillCheckSuffix, savedPhilHealthNeedsBillCheck } from '../src/lib/billingCalculator.ts';
import { CANCER_ASSISTANCE_FUND, getCancerAssistanceFundSitesForLocation } from '../src/lib/data/cancerAssistanceFund.ts';
import { matchPhilHealthZBenefit, REVISED_Z_PACKAGE_IDS, Z_PACKAGE_TRANSITION_NOTE } from '../src/lib/data/philhealthRates.ts';
import { calculateAidStacking } from '../src/lib/triageEngine.ts';
import { buildHrDemandLetter, getJobLoss72HourSteps, getUnremittedContributionsGuide, getWorkerJobLossCopy } from '../src/lib/workerJobLossGuide.ts';

const billingCalculator = { PHILHEALTH_BILL_CHECK_NOTE, philhealthBillCheckSuffix, savedPhilHealthNeedsBillCheck };
const require = createRequire(import.meta.url);
const ts = require('typescript');
const readSource = path => readFile(new URL(`../src/${path}`, import.meta.url), 'utf8');

function loadModule(source, globals = {}, jsx) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx },
  });
  const exports = {};
  runInNewContext(compiled.outputText, { exports, ...globals });
  return exports;
}

const i18n = loadModule(await readSource('lib/i18n.ts'));
const { translations, supportedLanguages, getNextLanguage, getHtmlLang, isLanguage, resolveLocalized } = i18n;
const expectedLanguages = ['taglish', 'cebuano', 'hil', 'war', 'ilocano', 'en'];

test('all supported translations have the same keys', () => {
  assert.equal(supportedLanguages.map(({ id }) => id).join(','), expectedLanguages.join(','));
  const englishKeys = Object.keys(translations.en).sort();

  for (const language of expectedLanguages) {
    assert.deepEqual(Object.keys(translations[language]).sort(), englishKeys, `${language} key parity`);
  }
});

test('supported language metadata has the requested labels and regions', () => {
  assert.equal(JSON.stringify(supportedLanguages), JSON.stringify([
    { id: 'taglish', label: 'Tagalog / Taglish', shortLabel: 'FIL', region: 'Pambansa / Luzon' },
    { id: 'cebuano', label: 'Cebuano / Bisaya', shortLabel: 'CEB', region: 'Visayas at Mindanao' },
    { id: 'hil', label: 'Hiligaynon / Ilonggo', shortLabel: 'HIL', region: 'Kanlurang Visayas' },
    { id: 'war', label: 'Waray / Waray-Waray', shortLabel: 'WAR', region: 'Silangang Visayas' },
    { id: 'ilocano', label: 'Ilokano / Ilocano', shortLabel: 'ILO', region: 'Hilagang Luzon' },
    { id: 'en', label: 'English', shortLabel: 'EN', region: 'Official / Global' },
  ]));
});

test('all translation values are non-empty strings', () => {
  for (const language of expectedLanguages) {
    for (const [key, value] of Object.entries(translations[language])) {
      assert.equal(typeof value, 'string', `${language}.${key} must be a string`);
      assert.ok(value.trim().length > 0, `${language}.${key} must not be empty`);
    }
  }
});

test('language validation accepts only supported language IDs', () => {
  for (const language of expectedLanguages) assert.equal(isLanguage(language), true);
  for (const value of ['', 'fil', 'es', null, undefined]) assert.equal(isLanguage(value), false);
});

test('getNextLanguage cycles through all six languages and back to Taglish', () => {
  let current = 'taglish';
  for (const expected of [...expectedLanguages.slice(1), 'taglish', ...expectedLanguages.slice(1), 'taglish']) {
    current = getNextLanguage(current);
    assert.equal(current, expected);
  }
});

test('translation data contains no em dashes', () => {
  const values = Object.values(translations).flatMap((dictionary) => Object.values(dictionary));
  assert.equal(values.some((value) => value.includes('\u2014')), false);
});

test('HTML language codes and Taglish fallback respect the selected locale', () => {
  assert.deepEqual(expectedLanguages.map(getHtmlLang), ['fil-PH', 'ceb', 'hil', 'war', 'ilo', 'en-PH']);
  const copy = { taglish: 'Taglish', cebuano: 'Bisaya', ilocano: 'Ilocano', en: 'English' };
  assert.equal(resolveLocalized(copy, 'hil'), copy.taglish);
  assert.equal(resolveLocalized({ ...copy, hil: 'Ilonggo' }, 'hil'), 'Ilonggo');
  assert.equal(resolveLocalized(copy, 'war'), copy.taglish);
  assert.equal(resolveLocalized({ ...copy, war: 'Waray' }, 'war'), 'Waray');
  for (const language of Object.keys(copy)) {
    assert.equal(resolveLocalized(copy, language), copy[language]);
  }
});

const coreFiles = [
  'app/page.tsx',
  'app/edukasyon/page.tsx',
  'app/manggagawa/page.tsx',
  'app/install/page.tsx',
  'components/StackingInfographic.tsx',
  'components/shared/CivicFooter.tsx',
  'components/shared/CivicHeroBanner.tsx',
  'components/shared/CivicStatusBanner.tsx',
  'components/shared/CivicStepCards.tsx',
  'components/shared/LocationHierarchyFields.tsx',
  'components/shared/PlainLanguageGuide.tsx',
  'components/education/EducationWizard.tsx',
  'components/worker/WorkerWizard.tsx',
  'components/worker/WorkerWizardSteps.tsx',
  'components/TriageWizard.tsx',
  'components/triage/TriageStep1Patient.tsx',
  'components/triage/TriageStep2Hospital.tsx',
  'components/triage/TriageStep3Roadmap.tsx',
  'components/triage/TriageAssistantModals.tsx',
];

test('core copy has no binary Taglish/English defaults or em dashes', async () => {
  assert.equal(coreFiles.length, 19);
  for (const path of coreFiles) {
    let source = await readSource(path);
    if (path === 'app/manggagawa/page.tsx') {
      const confirmAriaLabel = "confirmAriaLabel={language === 'taglish' ? 'Oo, Burahin Lahat' : undefined}";
      assert.ok(source.includes(confirmAriaLabel));
      source = source.replace(confirmAriaLabel, '');
    }
    assert.equal(/\blanguage\s*===\s*['"]taglish['"]|\bconst\s+english\s*=\s*language\s*===\s*['"]en['"]/.test(source), false, path);
    assert.equal(source.includes('\u2014'), false, `Em dash in ${path}`);
  }
});

const patient = {
  firstName: 'Ana', middleName: 'Santos', lastName: 'Reyes', isSeniorCitizen: true, isPWD: true, is4PsBeneficiary: true,
  address: { province: '', cityMunicipality: '', barangay: '', region: '' }, contactNumber: '', socioeconomicClass: 'indigent',
};
const representative = { fullName: 'Mila Reyes', isPatientHimself: false };
const medicalCase = { hospitalType: 'private', hospitalName: 'Sample Hospital', diagnosis: 'Pulmonya', netRemainingBalance: 50000, philhealthDeduction: 0, seniorPwdDiscount: 0 };
const applications = [{ status: 'gl_issued', amountGranted: 20000 }];
const fixedDate = new Date(2026, 0, 15, 12);
const withGrantedGL = 'Ang nabilin nga bayranan pagkatapos ibuhin ang mga nalista nga aprubado nga GL amo ang ₱30,000. Ginlista na kag ginbuhin sa pagkalkulo sang nabilin nga bayranan ang ₱20,000 nga kabug-usan sang bulig halin sa mga Guarantee Letter nga una nga gin-aprubahan sang iban nga ahensya.';

test('guarantee letter reminders and disclosures have native Hiligaynon copy', async () => {
  const today = glTracking.formatDateInput(fixedDate);
  assert.equal(glTracking.reapplicationReminderText(glTracking.daysUntilDate('2026-01-19', today), 'hil'), 'Mag-aplay liwat pagligad sang 4 ka adlaw');
  for (const deadline of ['2026-01-14', '2026-01-15']) {
    assert.equal(glTracking.reapplicationReminderText(glTracking.daysUntilDate(deadline, today), 'hil'), 'Tapos na ang tion sang pahinumdom. Palihog kumpirmaha sa ahensya antes mag-aplay liwat.');
  }
  assert.equal(glTracking.lguLetterBalanceDisclosure('hil', 30000, 20000), withGrantedGL);
  assert.equal(glTracking.lguLetterBalanceDisclosure('hil', 50000, 0), 'Ang bilog nga nabilin nga bayranan sa ospital pagkatapos sang mga nalista nga buhin amo ang ₱50,000.');

  const tracker = await readSource('components/triage/GLCooldownTrackerCard.tsx');
  assert.equal([...tracker.matchAll(/reapplicationReminderText\(daysLeft, language\)/g)].length, 2);
});

test('guarantee letter reminders and disclosures have native Waray copy', () => {
  const today = glTracking.formatDateInput(fixedDate);
  assert.equal(glTracking.reapplicationReminderText(glTracking.daysUntilDate('2026-01-19', today), 'war'), 'Mag-aplay utro paglabay hin 4 ka adlaw');
  for (const deadline of ['2026-01-14', '2026-01-15']) {
    assert.equal(glTracking.reapplicationReminderText(glTracking.daysUntilDate(deadline, today), 'war'), 'Tapos na an panahon han pahinumdom. Alayon, kumpirmaha ha ahensya antes mag-aplay utro.');
  }
  assert.equal(glTracking.lguLetterBalanceDisclosure('war', 30000, 20000), 'An nahibilin nga baraydan katapos ibanan han nakalista nga gin-aprobahan nga mga GL amo an ₱30,000. Nakalista ngan igin-iban na ha pagkwenta an ₱20,000 nga kabug-osan nga bulig tikang ha mga Guarantee Letter nga gin-aprobahan han iba nga ahensya.');
  assert.equal(glTracking.lguLetterBalanceDisclosure('war', 50000, 0), 'An bug-os nga nahibilin nga baraydan ha ospital katapos han nakalista nga mga iban amo an ₱50,000.');
});

const assistantSource = await readSource('components/LGUAndCongressionalAssistant.tsx');

function loadAssistant({ react = require('react'), ...globals } = {}) {
  const modules = {
    react,
    'react/jsx-runtime': require('react/jsx-runtime'),
    'lucide-react': require('lucide-react'),
    '@/lib/i18n': i18n,
    '@/lib/glTracking': glTracking,
    '@/lib/billingCalculator': billingCalculator,
    '@/components/triage/GLCooldownTrackerCard': { GLCooldownTrackerCard: () => null },
  };
  return loadModule(assistantSource, {
    require: id => {
      assert.ok(Object.hasOwn(modules, id), `Unexpected import: ${id}`);
      return modules[id];
    },
    ...globals,
  }, ts.JsxEmit.ReactJSX);
}

const letterInput = { patient, representative, medicalCase, applications, authority: 'mayor', recipientDetails: 'Iloilo City', date: fixedDate };

test('LGU letter builder uses the requested language and fixed date', () => {
  const { buildLguRequestLetter } = loadAssistant();
  const expectedGreeting = {
    taglish: 'Mahal na Punong Lungsod / Punong Bayan:',
    cebuano: 'Mahal nga Alkalde:',
    hil: 'Halangdon nga Alkalde:',
    war: 'Hinigugma nga Alkalde:',
    ilocano: 'Kagalang-galang a Mayor:',
    en: 'Dear Mayor:',
  };
  for (const letterLanguage of expectedLanguages) {
    const letter = buildLguRequestLetter({ ...letterInput, letterLanguage });
    assert.match(letter, /^2026-01-15\n/);
    assert.ok(letter.includes(`\nIloilo City\n\n${expectedGreeting[letterLanguage]}\n`), letterLanguage);
    assert.ok(letter.includes('Ana Santos Reyes'));
    assert.ok(letter.includes('Mila Reyes'));
    assert.ok(letter.includes('₱30,000'));
    assert.ok(letter.includes('₱20,000'));
  }
  assert.equal(buildLguRequestLetter({ ...letterInput, letterLanguage: 'hil' }), [
    '2026-01-15',
    'Opisina sang Alkalde / CSWDO\nIloilo City',
    'Halangdon nga Alkalde:',
    `Ako si Mila Reyes, nagasulat para kay Ana Santos Reyes. Nagapabulong siya sa Sample Hospital tungod sa Pulmonya. ${withGrantedGL}`,
    'Matinahuron kami nga nagapangayo nga susihon kon ano nga medikal nga bulig ang mahatag sang inyo LGU, lakip ang Guarantee Letter ukon referral kon sakop sang inyo programa. Magapakig-angot kami sa CSWDO kag sa hospital social worker para mahibaluan ang mga kinahanglanon kag direkta nga masusi ang amon aplikasyon.',
    'Ginlakip namon ang mga dokumento nga ara sa amon para sa inyo pagsusi. Magapakig-angot kami sa hospital social worker kag sa billing desk agod maitupong ang tagsa ka aprubado nga bulig sa kasamtangan nga Statement of Account kag masiguro nga makaisa lang ini ibuhin.',
    'Madamo gid nga salamat sa inyo tion kag pag-atipan sa amon kahimtangan.',
    'May pagtahod,\nMila Reyes\nPara kay Ana Santos Reyes',
  ].join('\n\n'));
});

test('Waray LGU letters cover all authorities and blank names', () => {
  const { buildLguRequestLetter } = loadAssistant();
  const blankPatient = { ...patient, firstName: '', middleName: '', lastName: '' };
  const blankRepresentative = { ...representative, fullName: '' };
  for (const [authority, greeting, desk] of [
    ['mayor', 'Alkalde', 'ha CSWDO'],
    ['governor', 'Gobernador', 'ha PSWDO'],
    ['congressional', 'Representante', 'pagrefer ha DOH MAIFIP/MAIP'],
  ]) {
    const input = { ...letterInput, authority, letterLanguage: 'war', recipientDetails: '' };
    const letter = buildLguRequestLetter(input);
    assert.match(letter, new RegExp(`^2026-01-15\\n\\nOpisina han ${greeting}`));
    assert.ok(letter.includes(`\nHinigugma nga ${greeting}:\n`));
    assert.ok(letter.includes(desk));
    assert.ok(letter.includes('Ako hi Mila Reyes, nagsusurat para kan Ana Santos Reyes.'));
    const blank = buildLguRequestLetter({ ...input, patient: blankPatient, representative: blankRepresentative });
    assert.ok(blank.includes('Ako hi ____________________, nagsusurat para kan ____________________.'));
    assert.ok(blank.endsWith('May pagtahod,\n____________________\nPara kan ____________________'));
  }
});

function descendants(node) {
  if (Array.isArray(node)) return node.flatMap(descendants);
  if (node == null || typeof node === 'boolean') return [];
  return [node, ...descendants(node.props?.children)];
}

function renderedText(node) {
  return descendants(node).filter(value => typeof value === 'string').join('');
}

for (const routeLanguage of ['hil', 'war']) {
  test(`${routeLanguage} route keeps preview, clipboard and checklist bound to the letter language`, async () => {
    const state = [];
    let nextHook = 0;
    let clipboardText;
    const { LGUAndCongressionalAssistant, buildLguRequestLetter } = loadAssistant({
      react: {
        useState(initial) {
          const index = nextHook++;
          if (!(index in state)) state[index] = initial;
          return [state[index], value => { state[index] = value; }];
        },
      },
      Date: class extends Date {
        constructor() { super(fixedDate.getTime()); }
      },
      navigator: { clipboard: { writeText: async value => { clipboardText = value; } } },
      window: { setTimeout: callback => callback() },
      setTimeout: callback => callback(),
    });
    const render = () => {
      nextHook = 0;
      return descendants(LGUAndCongressionalAssistant({
        patient, representative, medicalCase, applications, language: routeLanguage, onSaveApplications: () => {},
      }));
    };

    assert.equal(render().find(node => node.type === 'button' && node.props['aria-pressed']).props.children, supportedLanguages.find(language => language.id === routeLanguage).label);
    for (const letterLanguage of [routeLanguage, 'taglish', 'cebuano', routeLanguage]) {
      const label = supportedLanguages.find(language => language.id === letterLanguage).label;
      const chooseLanguage = render().find(node => node.type === 'button' && renderedText(node) === label);
      assert.ok(chooseLanguage);
      chooseLanguage.props.onClick();
      const tree = render();
      assert.equal(tree.find(node => node.type === 'button' && renderedText(node) === label).props['aria-pressed'], true);
      const preview = tree.find(node => node.type === 'p' && node.props['aria-live'] === 'polite');
      const expected = buildLguRequestLetter({ ...letterInput, letterLanguage, recipientDetails: '' });
      assert.equal(renderedText(preview), expected, `${letterLanguage} preview`);
      const copy = tree.find(node => node.type === 'button' && renderedText(node) === 'Copy Letter');
      assert.ok(copy, 'copy control stays in the route-language chrome');
      await copy.props.onClick();
      assert.equal(clipboardText, expected, `${letterLanguage} clipboard`);

      const requirements = tree.filter(node => node.type === 'label' && descendants(node).some(child => child.type === 'input' && child.props.type === 'checkbox'));
      assert.deepEqual(requirements.map(renderedText), letterLanguage === 'taglish' ? [
        'Clinical Abstract o Medical Certificate',
        'Pinakabagong Hospital SOA na may PhilHealth deductions',
        'Barangay Certificate of Indigency',
        'Valid IDs ng pasyente at kinatawan',
      ] : [
        'Clinical Abstract or Medical Certificate',
        'Latest Hospital SOA showing PhilHealth deductions',
        'Barangay Certificate of Indigency',
        'Valid IDs of the patient and representative',
      ]);
    }
  });
}

test('secondary copy and generated documents resolve Hiligaynon and Waray to Taglish', () => {
  const student = {
    fullName: 'Sam Reyes', age: 20, barangay: 'Sample Barangay', cityMunicipality: 'Iloilo City',
    province: 'Iloilo', schoolName: 'Example University', degreeProgram: 'BS Nursing',
  };
  const program = lguScholarshipPrograms.find(({ id }) => id === 'iloilo-isip');
  assert.ok(program);
  const worksheet = {
    worksheetName: 'Sam Reyes', worksheetEmployer: 'Example Employer', worksheetEmployerAddress: 'Iloilo City',
    worksheetStartDate: '2025-01-15', worksheetEndDate: '2026-01-15', worksheetUnpaidDetails: 'Sample hours',
  };
  const claims = {
    totalClaim: 1000, unpaidBasicPay: 1000, thirteenthMonthPay: 0, monetizedSIL: 0,
    separationPay: 0, overtimePay: 0, holidayPay: 0,
  };
  const worker = { sector: 'private', scenario: 'wages', separationCause: 'none' };
  const education = {
    educationLevel: 'college', schoolType: 'private_college', annualTuitionAndFees: 25000,
    directTuitionRelief: 5000, netRemainingTuitionBalance: 20000, matchedPrograms: [], documents: [],
  };
  const checks = {
    scholarshipDetails: language => getLGUScholarshipDetails(program, language),
    scholarshipLetter: language => generateLGUScholarshipLetterDraft(student, program, language),
    prescriptionChecklist: getPrescriptionChecklist,
    medicineRequest: language => getDoctorRequestScript(language, GENERIC_MEDICINES[0]),
    jobseekerGuide: getFirstTimeJobseekerGuide,
    jobseekerWorksheet: language => buildFirstTimeJobseekerWorksheetText(student, language),
    philHealthPos: language => getPhilHealthPosGuide(patient, medicalCase, language),
    burialGuide: getBurialAidStackingGuide,
    burialShare: buildBurialShareText,
    jobLossCopy: getWorkerJobLossCopy,
    jobLossSteps: getJobLoss72HourSteps,
    unremittedContributions: getUnremittedContributionsGuide,
    hrDemandLetter: language => buildHrDemandLetter(worker, worksheet, { wageClaims: claims }, language),
    medicalShare: language => buildMedicalShareText({ hospitalType: medicalCase.hospitalType, hasSeniorOrPwd: true }, language),
    educationShare: language => buildEducationShareText(education, language),
    workerShare: language => buildWorkerShareText({ ...worker, estimatedBenefitTotal: 1000, matchedPrograms: [], checklist: [], hotlines: [] }, language),
    qrPoster: getQrPosterCopy,
  };
  for (const [name, output] of Object.entries(checks)) {
    const taglish = output('taglish');
    for (const language of ['hil', 'war']) {
      assert.ok(taglish, name);
      assert.deepEqual(output(language), taglish, `${name} ${language}`);
      assert.notDeepEqual(output(language), output('en'), `${name} ${language}`);
    }
  }
  const unlistedProgram = { ...program, id: 'synthetic-unlisted-program' };
  assert.deepEqual(getLGUScholarshipDetails(unlistedProgram, 'hil'), getLGUScholarshipDetails(unlistedProgram, 'en'));
  assert.deepEqual(getLGUScholarshipDetails(unlistedProgram, 'war'), getLGUScholarshipDetails(unlistedProgram, 'en'));
});

const react = require('react');
const noop = () => {};
const reactDependencies = {
  react: { ...react, default: react },
  'react/jsx-runtime': require('react/jsx-runtime'),
  'lucide-react': require('lucide-react'),
  '@/lib/i18n': i18n,
};

function componentModule(source, dependencies = {}) {
  const modules = { ...reactDependencies, ...dependencies };
  return loadModule(source, {
    require(id) {
      if (Object.hasOwn(modules, id)) return modules[id];
      // Child UI outside the component under test.
      if (id.startsWith('@/components/') || id.startsWith('.')) {
        return new Proxy({}, { get: () => noop });
      }
      assert.fail(`Unexpected component import: ${id}`);
    },
  }, ts.JsxEmit.ReactJSX);
}

const guideSource = await readSource('components/StackingInfographic.tsx');
const { StackingInfographic, copy: guideCopy } = componentModule(guideSource + '\nexport { copy };');
const modalSource = await readSource('components/triage/TriageAssistantModals.tsx');
const modalModule = componentModule(modalSource + '\nexport { copy };', {
  '../StackingInfographic': { StackingInfographic },
  '@/lib/phoneUtils': {},
});
const homeSource = await readSource('app/page.tsx');
const removedClaims = /official (?:government|aid stacking)|opisyal na gabay sa pag-stack|strictly enforce|mahigpit na sinusunod|all expenses incurred inside|\b200\+|zero outside travel|sole national agency|tanging dswd lamang|direct (?:outright )?cash|₱(?:10,000|50,000|50k|1m\+)|immediate coverage|proper sequencing|tamang pagkakasunod-sunod/i;

const guideChecks = {
  taglish: { noGuarantee: 'Walang garantiyang', senate: ['mismong gastusing nasaklaw na', 'kalagayan ng referral', 'natitirang hindi pa saklaw'], homeTitle: '5-Hakbang Aid Infographic' },
  cebuano: { noGuarantee: 'Walay garantiya', senate: ['mismong bayranan nga nasakop na', 'kahimtang sa referral', 'nahibilin nga wala pa masakop'], homeTitle: 'Lima ka Lakang sa Pagpangayo og Tabang' },
  hil: { noGuarantee: 'Wala sing garantiya', senate: ['amo gid nga balayran nga nasakop na', 'kahimtangan sang referral', 'nabilin nga balayran nga wala pa masakop'], homeTitle: 'Lima ka Tikang sa Pagpangayo sang Bulig' },
  war: { noGuarantee: 'Waray garantiya', senate: ['amo gihapon nga baraydan nga nasakop na', 'kahimtang han referral', 'nahibilin nga baraydan nga waray pa masakop'], homeTitle: 'Lima nga Lakang ha Paghangyo hin Bulig' },
  ilocano: { noGuarantee: 'Awan ti garantiya', senate: ['isu met laeng a bayadan a nasakupanen', 'kasasaad ti referral', 'nabati a bayadan a saan pay a nasakupan'], homeTitle: 'Lima nga Addang iti Panagkiddaw iti Tulong' },
  en: { noGuarantee: 'Assistance is never guaranteed', senate: ['same charge already covered', 'referral status', 'remaining uncovered balance'], homeTitle: '5-Step Aid Infographic' },
};

function guideFields(text) {
  return [
    text.banner, text.references, text.title, text.intro,
    ...text.layers.flatMap(layer => [...layer, text.coverageLabel, text.advisoryLabel]),
    text.duplicateTitle, text.duplicateIntro, ...text.comparisons.flat(),
    text.reminder, text.actionIntro, text.triage, text.print,
  ];
}

test('all six locales render the full source-safe five-step guide and both dialog headers', () => {
  const sharedNames = new Set(['PhilHealth Case Rates', 'Malasakit Center (DOH MAIP)', 'PACe (Office of the President)', 'Senate Assist']);
  const englishFields = guideFields(guideCopy.en);
  for (const language of expectedLanguages) {
    const actions = [];
    const guide = StackingInfographic({ language, onSelectTab: tab => actions.push(tab) });
    const fields = guideFields(guideCopy[language]);
    const leaves = descendants(guide).filter(node => typeof node === 'string' && !/^(?:0[1-5]|\.\s*)$/.test(node));
    for (const statute of ['RA 11223', 'RA 9994 · RA 10754', 'RA 11463']) {
      assert.ok(leaves.includes(statute), `${language} ${statute}`);
    }
    assert.deepEqual(
      leaves.filter(leaf => !['RA 11223', 'RA 9994 · RA 10754', 'RA 11463'].includes(leaf)).sort(),
      [...fields].sort(),
      `${language} guide renders every localized field and no extra copy`,
    );
    assert.equal(guideCopy[language].layers.length, 5);
    assert.equal(guideCopy[language].comparisons.length, 3);
    if (language !== 'en') {
      fields.forEach((field, index) => {
        if (!sharedNames.has(field)) assert.notEqual(field, englishFields[index], `${language} field ${index}`);
      });
    }

    const buttons = descendants(guide).filter(node => node.type === 'button');
    buttons.forEach(button => button.props.onClick());
    assert.deepEqual(actions, ['triage', 'print_forms']);
    const standalone = renderToStaticMarkup(StackingInfographic({ language }));
    assert.ok(standalone.includes(guideCopy[language].reminder), `${language} notice renders without actions`);
    assert.ok(guideCopy[language].reminder.includes(guideChecks[language].noGuarantee));
    const senate = guideCopy[language].comparisons[1][2];
    for (const phrase of guideChecks[language].senate) assert.ok(senate.includes(phrase), `${language}: ${phrase}`);

    const { default: Home, copy: homeCopy } = componentModule(homeSource + '\nexport { copy };', {
      react: {
        useState: initial => [initial === 'taglish' ? language : initial, noop],
        useEffect: noop,
        useRef: initial => ({ current: initial }),
      },
      '@/components/shared/useCivicRouteSync': { useCivicRouteSync: () => ({}) },
      '@/components/StackingInfographic': { StackingInfographic },
      '@/lib/storage': {},
      '@/lib/routeMemory': {},
      '@/lib/data/phLocations': {},
    });
    const homeDialog = descendants(Home().props.overlays).find(node => node.props?.titleId === 'infographic-modal-title');
    const modal = modalModule.TriageAssistantModals({ language, activeModal: 'infographic' });
    const homeIntro = homeCopy[language].infographicIntro;
    const { infographicBadge, infographicTitle, infographicDesc } = modalModule.copy;
    for (const [dialog, title, intro] of [
      [homeDialog, guideChecks[language].homeTitle, homeIntro],
      [modal, infographicTitle[language], infographicDesc[language]],
    ]) {
      const nodes = descendants(dialog);
      assert.equal(renderedText(nodes.find(node => node.props?.id === dialog.props.titleId)), title);
      assert.equal(renderedText(nodes.find(node => node.props?.id === dialog.props.descriptionId)), intro);
      assert.equal(nodes.find(node => node.type === StackingInfographic).props.language, language);
      assert.doesNotMatch(renderedText(dialog), removedClaims, language);
    }
    assert.ok(descendants(modal).includes(infographicBadge[language]), `${language} modal badge`);
    if (language !== 'en') {
      assert.notEqual(homeIntro, homeCopy.en.infographicIntro);
      for (const field of [infographicBadge, infographicTitle, infographicDesc]) assert.notEqual(field[language], field.en);
    }
    assert.doesNotMatch(renderedText(guide), removedClaims, language);
  }
});

test('Waray roadmap renders native document overrides and retains the engine fallback', async () => {
  const source = await readSource('components/triage/TriageStep3Roadmap.tsx');
  const { TriageStep3Roadmap, regionalDocuments, engineCopy } = componentModule(
    source + '\nexport { regionalDocuments, engineCopy };',
    {
      react: {
        default: { ...react, useMemo: calculate => calculate() },
        useState: initial => [initial, noop],
        useEffect: noop,
      },
      './TriageStep1Patient': { RELATIONSHIP_OPTIONS: [] },
      './TriageAssistantModals': modalModule,
      '@/lib/shareChecklist': {
        buildMedicalShareText,
        projectMedicalShareInput: (_patient, localCase) => ({ hospitalType: localCase.hospitalType }),
      },
      '@/lib/medicalEmergencyGuides': { buildBurialShareText, shouldShowBurialGuide: () => false },
      '@/lib/data/malasakitCenters': { MALASAKIT_CENTERS_DIRECTORY: [] },
      '@/lib/billingCalculator': { amountThenBillCheck, PHILHEALTH_BILL_CHECK_NOTE, savedPhilHealthNeedsBillCheck },
      '@/lib/data/philhealthRates': { matchPhilHealthZBenefit, REVISED_Z_PACKAGE_IDS, Z_PACKAGE_TRANSITION_NOTE },
      '@/lib/data/cancerAssistanceFund': { CANCER_ASSISTANCE_FUND, getCancerAssistanceFundSitesForLocation },
      '@/lib/documentVault': { DOCUMENT_SLOTS },
      '@/lib/phoneUtils': { parseDialableNumber },
    },
  );

  assert.equal(Object.keys(regionalDocuments).length, 10);
  const fallback = DOCUMENT_SLOTS.find(slot => slot.type === 'certificate_of_enrollment');
  assert.ok(fallback && !regionalDocuments[fallback.type]);
  const cases = [
    { hospitalType: 'public_doh', category: 'cardiovascular' },
    { hospitalType: 'public_lgu', category: 'dialysis' },
    { hospitalType: 'private', privateStrategy: 'gl_stacking', category: 'chemotherapy' },
    { hospitalType: 'private', privateStrategy: 'transfer_referral', category: 'cardiovascular' },
  ];
  const checklistUnion = new Set();
  const getRoadmap = (language, localCase, triageResult) => descendants(TriageStep3Roadmap({
    patient, representative, medicalCase: localCase, triageResult, language,
    documents: [], localApplications: [], roadmapSearchQuery: '',
  }));
  const assertDocument = (nodes, type, label, helper) => {
    const row = nodes.find(node => node.key === type && node.type === 'div');
    assert.ok(row, type);
    assert.ok(descendants(row).includes(label), `${type} label`);
    assert.ok(descendants(row).includes(helper), `${type} helper`);
  };

  for (const overrides of cases) {
    const localCase = { ...medicalCase, ...overrides, totalHospitalBill: 120000, netRemainingBalance: 90000, admissionStatus: 'confined_running_bill' };
    const result = calculateAidStacking(patient, localCase);
    assert.ok(result.allRequiredDocuments.length > 0);
    const nodes = getRoadmap('war', localCase, result);
    for (const type of result.allRequiredDocuments) {
      checklistUnion.add(type);
      const translation = regionalDocuments[type]?.war;
      assert.ok(translation, `${type} emitted by ${overrides.hospitalType}`);
      assertDocument(nodes, type, ...translation);
    }
  }
  assert.ok(checklistUnion.size > 4);

  const localCase = { ...medicalCase, totalHospitalBill: 50000, admissionStatus: 'confined_running_bill' };
  const result = {
    ...calculateAidStacking(patient, localCase),
    allRequiredDocuments: [...Object.keys(regionalDocuments), fallback.type],
  };
  const waray = getRoadmap('war', localCase, result);
  for (const [type, translationsByLocale] of Object.entries(regionalDocuments)) {
    const translation = translationsByLocale.war;
    assert.equal(translation?.length, 2, type);
    assert.ok(translation.every(value => typeof value === 'string' && value.trim()), type);
    assertDocument(waray, type, ...translation);
  }
  for (const language of expectedLanguages) {
    const taglish = language === 'taglish';
    assert.equal(engineCopy[language], taglish ? 'tl' : 'en');
    const nodes = getRoadmap(language, localCase, result);
    assertDocument(nodes, fallback.type, taglish ? fallback.labelTl : fallback.labelEn, taglish ? fallback.helperTl : fallback.helperEn);
    assert.ok(nodes.includes(taglish ? result.recommendedOrderSummaryTl : result.recommendedOrderSummaryEn), `${language} engine guidance`);
  }
});
