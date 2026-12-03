import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import { Children } from 'react';
import { getDoctorRequestScript, getPrescriptionChecklist, GENERIC_MEDICINES } from '../src/lib/data/genericPrescriptionGuide.ts';
import { generateLGUScholarshipLetterDraft, getLGUScholarshipDetails, lguScholarshipPrograms } from '../src/lib/data/lguScholarships.ts';
import { buildFirstTimeJobseekerWorksheetText, getFirstTimeJobseekerGuide } from '../src/lib/educationJobseekerGuide.ts';
import * as glTracking from '../src/lib/glTracking.ts';
import { buildBurialShareText, getBurialAidStackingGuide, getPhilHealthPosGuide } from '../src/lib/medicalEmergencyGuides.ts';
import { getQrPosterCopy } from '../src/lib/pdf/qrPosterPdfBuilder.ts';
import { buildEducationShareText, buildMedicalShareText, buildWorkerShareText } from '../src/lib/shareChecklist.ts';
import { buildHrDemandLetter, getJobLoss72HourSteps, getUnremittedContributionsGuide, getWorkerJobLossCopy } from '../src/lib/workerJobLossGuide.ts';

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
const expectedLanguages = ['taglish', 'cebuano', 'hil', 'ilocano', 'en'];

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

test('getNextLanguage cycles through all five languages and back to Taglish', () => {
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
  assert.deepEqual(expectedLanguages.map(getHtmlLang), ['fil-PH', 'ceb', 'hil', 'ilo', 'en-PH']);
  const copy = { taglish: 'Taglish', cebuano: 'Bisaya', ilocano: 'Ilocano', en: 'English' };
  assert.equal(resolveLocalized(copy, 'hil'), copy.taglish);
  assert.equal(resolveLocalized({ ...copy, hil: 'Ilonggo' }, 'hil'), 'Ilonggo');
  for (const language of Object.keys(copy)) {
    assert.equal(resolveLocalized(copy, language), copy[language]);
  }
});

const coreFiles = [
  'app/page.tsx',
  'app/edukasyon/page.tsx',
  'app/manggagawa/page.tsx',
  'app/install/page.tsx',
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

const patient = { firstName: 'Ana', middleName: 'Santos', lastName: 'Reyes', isSeniorCitizen: true, isPWD: true, is4PsBeneficiary: true };
const representative = { fullName: 'Mila Reyes', isPatientHimself: false };
const medicalCase = { hospitalType: 'private', hospitalName: 'Sample Hospital', diagnosis: 'Pulmonya', netRemainingBalance: 50000 };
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

const assistantSource = await readSource('components/LGUAndCongressionalAssistant.tsx');

function loadAssistant({ react = require('react'), ...globals } = {}) {
  const modules = {
    react,
    'react/jsx-runtime': require('react/jsx-runtime'),
    'lucide-react': require('lucide-react'),
    '@/lib/i18n': i18n,
    '@/lib/glTracking': glTracking,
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

function descendants(node) {
  return [node, ...Children.toArray(node?.props?.children).flatMap(descendants)];
}

function renderedText(node) {
  return descendants(node).filter(value => typeof value === 'string').join('');
}

test('Hiligaynon route keeps preview, clipboard and checklist bound to the letter language', async () => {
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
      patient, representative, medicalCase, applications, language: 'hil', onSaveApplications: () => {},
    }));
  };

  for (const letterLanguage of ['hil', 'taglish', 'cebuano']) {
    const label = supportedLanguages.find(language => language.id === letterLanguage).label;
    const chooseLanguage = render().find(node => node.type === 'button' && renderedText(node) === label);
    assert.ok(chooseLanguage);
    if (letterLanguage === 'hil') assert.equal(chooseLanguage.props['aria-pressed'], true);
    else chooseLanguage.props.onClick();
    const tree = render();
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

test('secondary copy and generated documents resolve Hiligaynon to Taglish', () => {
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
    const hil = output('hil');
    assert.ok(hil, name);
    assert.deepEqual(hil, taglish, name);
    assert.notDeepEqual(hil, output('en'), name);
  }
  const unlistedProgram = { ...program, id: 'synthetic-unlisted-program' };
  assert.deepEqual(getLGUScholarshipDetails(unlistedProgram, 'hil'), getLGUScholarshipDetails(unlistedProgram, 'en'));
});
