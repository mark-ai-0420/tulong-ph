import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const require = createRequire(import.meta.url);
const compiled = new Map();

const languages = ['en', 'taglish', 'cebuano', 'ilocano'];
const blank = '________________________';
const unicodeName = '山田花子';
const address = 'Fixture-only home address';
const surname = 'ShareFilenameCanary';
const noop = () => {};
const flush = () => new Promise(resolve => setImmediate(resolve));
const wipeEvent = 'tulongph-wipe-state-changed';
const imgUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4rxoKAAOgAXrfV+JMAAAAAElFTkSuQmCC';
const documentTypes = ['death_certificate', 'statement_of_account', 'representative_valid_id'];
const documents = documentTypes.map(docType => ({
  id: docType,
  docType,
  fileName: `private-vault-${docType}.pdf`,
  originalSize: 1024,
  compressedSize: 512,
  mimeType: 'application/pdf',
  dataUrl: 'data:application/pdf;base64,ZmFrZQ==',
  attachmentDataUrl: imgUrl,
  uploadedAt: '2026-01-01',
  isCompliantUnder2MB: true,
}));

function deferred() {
  let resolvePromise;
  let reject;
  const promise = new Promise((resolve, rejectPromise) => {
    resolvePromise = resolve;
    reject = rejectPromise;
  });
  return { promise, resolve: resolvePromise, reject };
}

function element(type, props) {
  return { type, props: props ?? {} };
}

function children(node) {
  return [node.props.children, node.props.actions];
}

function expandWorksheetChildren(node) {
  if (Array.isArray(node)) return node.map(expandWorksheetChildren);
  if (!node?.type) return node;
  if (['BurialGuide', 'MedicalPrintableSheets'].includes(node.type.name)) {
    return expandWorksheetChildren(node.type(node.props));
  }
  for (const key of ['children', 'actions']) {
    if (key in node.props) node.props[key] = expandWorksheetChildren(node.props[key]);
  }
  return node;
}

function elements(tree) {
  if (Array.isArray(tree)) return tree.flatMap(elements);
  if (!tree?.type) return [];
  return [tree, ...children(tree).flatMap(elements)];
}

function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join('');
  if (typeof tree === 'string' || typeof tree === 'number') return String(tree);
  return tree?.type ? children(tree).map(text).join('') : '';
}

function button(tree, label) {
  const match = elements(tree).find(node => node.type === 'button'
    && label.test((node.props['aria-label'] ?? text(node)).trim()));
  assert.ok(match, `missing button matching ${label}`);
  return match;
}

function values(value) {
  if (typeof value === 'string') return [value];
  return Object.values(value ?? {}).flatMap(values);
}

function memoryStorage(map = new Map(), changed = noop) {
  return {
    getItem: key => map.get(key) ?? null,
    setItem(key, value) {
      const previous = map.get(key) ?? null;
      map.set(key, String(value));
      if (previous !== String(value)) changed({ key, oldValue: previous, newValue: String(value) });
    },
    removeItem(key) {
      const previous = map.get(key) ?? null;
      if (map.delete(key)) changed({ key, oldValue: previous, newValue: null });
    },
    clear: () => map.clear(),
    key: index => [...map.keys()][index] ?? null,
    get length() { return map.size; },
  };
}

function makeTab({ bus, transport, failWipe = false, pdfOverrides = {} } = {}) {
  const window = new EventTarget();
  const navigator = {};
  window.location = { href: 'http://localhost:3000/' };
  const timers = new Map();
  const schedule = (fn, delay) => {
    const id = Symbol();
    timers.set(id, { fn, delay });
    return id;
  };
  const runTimers = delay => {
    for (const [id, timer] of timers) {
      if (timer.delay !== delay) continue;
      timers.delete(id);
      timer.fn();
    }
  };
  window.setTimeout = schedule;
  window.clearTimeout = id => timers.delete(id);
  window.printed = 0;
  window.print = () => { window.printed++; };
  window.caches = { keys: async () => [], delete: async () => true };
  if (failWipe) window.caches.keys = async () => { throw new Error('CacheStorage unavailable'); };

  const channels = new Set();
  class MockBroadcastChannel {
    constructor(name) {
      this.name = name;
      (bus?.channels ?? channels).add(this);
    }
    postMessage(data) {
      for (const peer of bus?.channels ?? channels) {
        if (peer !== this && peer.name === this.name) peer.onmessage?.({ data });
      }
    }
    close() { (bus?.channels ?? channels).delete(this); }
  }

  const localStorage = memoryStorage(bus?.local, event => {
    if (transport !== 'storage') return;
    for (const peer of bus.windows) {
      if (peer !== window) peer.dispatchEvent(Object.assign(new Event('storage'), event));
    }
  });
  bus?.windows.add(window);
  if (transport === 'broadcast') window.BroadcastChannel = MockBroadcastChannel;

  const iframe = {
    style: {}, isConnected: true, printed: 0,
    focus: noop,
    contentWindow: { print() { iframe.printed++; } },
    remove() { iframe.isConnected = false; },
  };
  const document = {
    commands: 0,
    downloads: [],
    body: { appendChild: noop },
    createElement(tag) {
      if (tag === 'iframe') return iframe;
      if (tag === 'a') return {
        click() {
          document.downloads.push({ filename: this.download, url: this.href, blob: resolveObjectURL(this.href) });
        },
        remove: noop,
      };
      assert.equal(tag, 'textarea');
      return { style: {}, setAttribute: noop, focus: noop, select: noop, remove: noop };
    },
    execCommand(command) {
      assert.equal(command, 'copy');
      this.commands++;
      return false;
    },
  };

  let activeHooks;
  const react = {
    useId: () => ':test-worksheet:',
    useState: (...args) => activeHooks.useState(...args),
    useRef: (...args) => activeHooks.useRef(...args),
    useMemo: (...args) => activeHooks.useMemo(...args),
    useCallback: (fn, deps) => activeHooks.useMemo(() => fn, deps),
    useEffect: (...args) => activeHooks.useEffect(...args),
    useLayoutEffect: (...args) => activeHooks.useEffect(...args),
  };

  const overrides = {
    react,
    'react/jsx-runtime': { jsx: element, jsxs: element, Fragment: Symbol('Fragment') },
    'idb-keyval': { clear: async () => {}, createStore: () => ({}), del: async () => {}, set: async () => {}, get: async () => undefined },
  };
  const context = vm.createContext({
    window, navigator, document, localStorage, sessionStorage: memoryStorage(), Event, File, Blob, URL,
    console, process, TextEncoder, TextDecoder, Uint8Array, crypto, atob, btoa, HTMLElement: class {},
    BroadcastChannel: window.BroadcastChannel,
    Image: class { complete = true; height = 1; width = 1; },
    setTimeout: schedule, clearTimeout: window.clearTimeout,
    setInterval: () => Symbol(), clearInterval: noop,
    requestAnimationFrame: fn => schedule(fn, 16), cancelAnimationFrame: window.clearTimeout,
  });
  window.requestAnimationFrame = context.requestAnimationFrame;
  window.cancelAnimationFrame = context.cancelAnimationFrame;

  const modules = new Map();
  function load(path) {
    const file = [path, `${path}.ts`, `${path}.tsx`].find(existsSync);
    assert.ok(file, `Missing test module ${path}`);
    if (modules.has(file)) return modules.get(file).exports;
    const module = { exports: {} };
    modules.set(file, module);

    if (!compiled.has(file)) {
      const code = ts.transpileModule(readFileSync(file, 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
      }).outputText;
      compiled.set(file, new vm.Script(`(function(module, exports, require) { ${code}\n})`, { filename: file }));
    }
    const imported = id => {
      if (id in overrides) return overrides[id];
      if (id.startsWith('@/')) return load(resolve(src, id.slice(2)));
      if (id.startsWith('.')) return load(resolve(dirname(file), id));
      return require(id);
    };
    compiled.get(file).runInContext(context)(module, module.exports, imported);
    if (file.endsWith('/pdfGenerator.ts')) Object.assign(module.exports, pdfOverrides);
    return module.exports;
  }
  const srcModule = path => load(resolve(src, path));

  // Like the existing tracker tests, drive the production handlers through their rendered controls.
  // Emulate hook commits and host refs without launching a browser in the macOS sandbox.
  function mount(Component, initialProps) {
    const slots = [];
    let refs = new Map();
    const depsMatch = (previous, next) => previous && next && previous.length === next.length
      && previous.every((value, index) => Object.is(value, next[index]));
    let index = 0;
    let effects = [];
    let dirty = false;
    let props = initialProps;
    let tree;
    const hooks = {
      useState(initial) {
        const slot = slots[index++] ??= { value: typeof initial === 'function' ? initial() : initial };
        return [slot.value, next => {
          const value = typeof next === 'function' ? next(slot.value) : next;
          if (!Object.is(value, slot.value)) {
            slot.value = value;
            dirty = true;
          }
        }];
      },
      useRef(initial) { return slots[index++] ??= { current: initial }; },
      useMemo(fn, deps) {
        const offset = index++;
        if (!depsMatch(slots[offset]?.deps, deps)) slots[offset] = { deps, value: fn() };
        return slots[offset].value;
      },
      useEffect(effect, deps) {
        const offset = index++;
        const previous = slots[offset];
        if (depsMatch(previous?.deps, deps)) return;
        effects.push(() => {
          previous?.cleanup?.();
          slots[offset] = { deps, cleanup: effect() };
        });
      },
    };

    function render(nextProps = props) {
      props = nextProps;
      for (let pass = 0; pass < 16; pass++) {
        index = 0;
        effects = [];
        dirty = false;
        activeHooks = hooks;
        tree = expandWorksheetChildren(Component(props));
        activeHooks = null;
        const nextNodes = elements(tree).flatMap((node, position) => (
          typeof node.type === 'string' && node.props.ref ? [{ node, position, ref: node.props.ref }] : []
        ));
        for (const ref of refs.keys()) {
          if (nextNodes.some(entry => entry.ref === ref)) continue;
          if (typeof ref === 'function') ref(null);
          else ref.current = null;
        }
        const nextRefs = new Map();
        for (const { node, position, ref } of nextNodes) {
          const host = refs.get(ref) ?? [...refs.values()].find(value => value.position === position && value.node.type === node.type) ?? {
            hidden: Boolean(node.props.hidden),
            focuses: 0,
            focus() { this.focuses++; },
            select: noop,
          };
          host.node = node;
          host.position = position;
          nextRefs.set(ref, host);
          if (typeof ref === 'function') ref(host);
          else ref.current = host;
        }
        refs = nextRefs;
        effects.forEach(effect => effect());
        if (!dirty) return tree;
      }
      assert.fail('Unexpected render loop in worksheet test');
    }

    render();
    return {
      render, get tree() { return tree; }, get hosts() { return [...refs.values()]; },
      dispose() { slots.forEach(slot => slot.cleanup?.()); },
    };
  }

  return {
    window, navigator, document, iframe, runTimers, localStorage, mount, load: srcModule,
    storage: srcModule('lib/storage'),
    signal(type) { window.dispatchEvent(new Event(type)); },
  };
}

function fixtures(tab, { name = unicodeName, lastName = '', street = address } = {}) {
  const { defaultPatientProfile, defaultMedicalCase, defaultRepresentativeProfile } = tab.storage;
  const patient = { ...defaultPatientProfile, firstName: name, lastName, address: { ...defaultPatientProfile.address, street } };
  const representative = { ...defaultRepresentativeProfile, fullName: 'Nonclaimant fixture', relationshipToPatient: 'Self' };
  const medicalCase = {
    ...defaultMedicalCase,
    category: 'burial_funeral', hospitalName: 'Hospital-only fixture', totalHospitalBill: 98765,
  };
  const { defaultEducationProfile } = tab.load('lib/educationEngine');
  const profile = { ...defaultEducationProfile, fullName: name, educationLevel: 'college', age: 22 };
  return { patient, representative, medicalCase, profile, documents };
}

function expectTokens(actual, patterns) {
  for (const pattern of patterns) assert.match(actual, pattern);
}

function pdfPages(pdf) {
  return pdf.internal.pages.slice(1).map(page => [...page.join('\n').matchAll(/\(((?:\\.|[^)])*)\)\s*Tj/g)]
    .map(([, line]) => line.replace(/\\([()\\])/g, '$1')).join(' '));
}

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}

function assertA4Bounds(pdf) {
  const pointsPerMm = 72 / 25.4;
  assert.ok(Math.abs(pdf.internal.pageSize.getWidth() - 210) < 0.01);
  assert.ok(Math.abs(pdf.internal.pageSize.getHeight() - 297) < 0.01);
  for (const stream of pdf.internal.pages.slice(1)) {
    for (const [, block] of stream.join('\n').matchAll(/BT([\s\S]*?)ET/g)) {
      const [, baseline] = block.match(/-?[\d.]+\s+(-?[\d.]+)\s+Td/) ?? [];
      if (baseline === undefined) continue;
      const leading = Number(block.match(/([\d.]+)\s+TL/)?.[1] ?? 0);
      const rows = [...block.matchAll(/\bTj\b/g)].length;
      assert.ok(Number(baseline) < 297 * pointsPerMm && Number(baseline) - leading * (rows - 1) > 0, 'PDF text fits inside the page');
    }
  }
}

test('PhilHealth POS visibility and public and private workflows in all languages', () => {
  const tab = makeTab();
  const { patient, medicalCase } = fixtures(tab);
  const guide = tab.load('lib/medicalEmergencyGuides');
  const hospitalCase = { ...medicalCase, category: 'hospitalization' };
  for (const amount of [-1, 0, NaN, Infinity]) {
    assert.equal(guide.getPhilHealthPosGuideMode(patient, { ...hospitalCase, philhealthDeduction: amount }), 'open');
  }
  assert.equal(guide.getPhilHealthPosGuideMode(patient, medicalCase), 'hidden');
  const deducted = { ...hospitalCase, philhealthDeduction: 500 };
  assert.equal(guide.getPhilHealthPosGuideMode({ ...patient, philhealthNumber: ' ' }, deducted), 'collapsed');
  assert.equal(guide.getPhilHealthPosGuideMode({ ...patient, philhealthNumber: 'PIN-123' }, deducted), 'hidden');
  assert.equal(guide.shouldShowBurialGuide(hospitalCase), false);
  assert.equal(guide.shouldShowBurialGuide(medicalCase), true);
  assert.equal(guide.shouldShowBurialGuide({ ...hospitalCase, neededAssistanceType: 'burial_help' }), true);

  const qualifyingFlags = { ...patient, isPWD: true, isSeniorCitizen: true, is4PsBeneficiary: true };
  for (const language of languages) {
    for (const hospitalType of ['public_doh', 'public_lgu', 'private']) {
      const content = guide.getPhilHealthPosGuide(qualifyingFlags, { ...hospitalCase, hospitalType }, language);
      assert.match(content.paragraphs[0], /10932/, 'emergency-first routing appears first');
      const joined = values(content).join(' ');
      expectTokens(joined, [/11223/, /2022-0013/, /PIN/, /10645/, /11228/, /2026-0017/, /4Ps/,
        /\(02\) 8662-2588/, /actioncenter@philhealth\.gov\.ph/]);
      assert.match(joined, hospitalType === 'private' ? /LHIO/ : /MSWO/);
      assert.doesNotMatch(joined, /\u2014/);
      if (language === 'en') {
        expectTokens(joined, [/immediate/i, /physical.*\b(?:card|ID)\b/i, /direct contributor/i, /validat/i, /employ/i]);
        assert.match(joined, hospitalType === 'private'
          ? /accredited.*register|register.*accredited/i
          : /MSWO.*(?:assess|document)/is);
      }
    }
  }
});

test('burial referral and funeral checklist preserve document purposes, desk checks, and privacy', () => {
  const tab = makeTab();
  const { patient, representative, medicalCase } = fixtures(tab);
  const guide = tab.load('lib/medicalEmergencyGuides');
  for (const language of languages) {
    const stacking = values(guide.getBurialAidStackingGuide(language)).join(' ');
    expectTokens(stacking, [/DSWD.*AICS/, /LGU/, /SSS/, /11199/, /GSIS/, /8291/, /ECC/, /626/, /PCSO.*MAP/,
      /Funeral Contract/i, /Promissory Note/i, /Certificate of Balance/i, /Official Receipt/i, /Moro/i]);
    assert.doesNotMatch(stacking, /\u2014/);
    if (language === 'en') {
      expectTokens(stacking, [/parallel/i, /disclos/i, /compensable work.related/i,
        /PCSO.*MAP.*funeral/i, /(?:cadaver|body) transfer/i, /customar/i]);
    }

    const sheet = guide.getBurialAidSheetContent(patient, representative, medicalCase, documents, language);
    assert.equal(sheet.fields.find(field => field.value === unicodeName)?.value, unicodeName);
    assert.equal(sheet.fields.some(field => field.value.includes(address)), true);
    assert.equal(sheet.fields.filter(field => field.value === blank).length, 4);
    assert.ok(sheet.checklist.every(item => item.startsWith('[ ] ')));
    assert.equal(sheet.checklist.filter(item => /Funeral Contract/i.test(item)).length, 1);
    const balance = sheet.checklist.find(item => /Promissory Note/i.test(item));
    expectTokens(balance, [/Certificate of Balance/i, /(?:Funeral .*Statement of Account|Funeral SOA)/i]);
    assert.doesNotMatch(balance, /Funeral Contract/i, 'arrangement and unpaid balance have distinct checklist entries');
    const transfer = sheet.checklist.find(item => /Transfer Permit/i.test(item));
    expectTokens(transfer, [/Moro/i, /Indigenous|\bIP\b/i, /cadaver|paglilipat ng labi|pagbalhin sa lawas|pannakaiyalis ti bangkay/i]);
    const plain = guide.buildBurialAidSheetText(patient, representative, medicalCase, documents, language);
    for (const item of sheet.checklist) assert.ok(plain.includes(item));
    assert.doesNotMatch(plain, /Nonclaimant fixture|Hospital-only fixture|98,?765|private-vault|\[[xX✓]\]|\u2014/);
    const noFiles = guide.getBurialAidSheetContent(patient, representative, medicalCase, [], language);
    const onlyDeath = guide.getBurialAidSheetContent(patient, representative, medicalCase, documents.slice(0, 1), language);
    assert.deepEqual(sheet.checklist, onlyDeath.checklist, 'hospital bill and generic representative ID prove no burial readiness');
    assert.notEqual(sheet.checklist[0], noFiles.checklist[0], 'saved death certificate adds a verification reminder');
    if (language === 'en') {
      assert.match(sheet.checklist[0], /certified.true.copy/i);
      assert.equal(sheet.fields.find(field => /Claimant Name/i.test(field.label))?.value, blank);
      assert.equal(sheet.fields.find(field => /Relationship to Deceased/i.test(field.label))?.value, blank);
      assert.match(sheet.fields.find(field => /Deceased.*Household Address/i.test(field.label))?.value ?? '', /Fixture-only/);
      assert.match(sheet.disclosure, /prior|previous|already/i);
      assert.match(stacking, /confirm|ask/i);
    }

    const share = guide.buildBurialShareText(language);
    assert.doesNotMatch(share, /Malasakit|PCSO|hospital.*queue|Fixture-only|山田花子|\u2014/i);
    expectTokens(share, [/DSWD.*AICS/, /(?:CSWDO|MSWDO|PSWDO)/, /SSS/, /GSIS/, /ECC/, /Moro/i]);
    assert.match(share.trim().split('\n').at(-2), /free|libre|fixer/i);
    assert.equal(share.split('\n').at(-1), 'https://tulongph.vercel.app');
  }

  const separateClaimant = { ...representative, isPatientHimself: false, fullName: 'Claimant fixture', relationshipToPatient: 'Sibling' };
  const { fields } = guide.getBurialAidSheetContent(patient, separateClaimant, medicalCase, [], 'en');
  assert.ok(fields.some(field => field.value === 'Claimant fixture'));
  assert.ok(fields.some(field => field.value === 'Sibling'));
});

test('RA 11261 display and official paperwork rules in all languages', () => {
  const tab = makeTab();
  const { profile } = fixtures(tab);
  const guide = tab.load('lib/educationJobseekerGuide');
  for (const [educationLevel, yearLevel, age, expected] of [
    ['tvet', 1, 16, 'open'], ['medicine', 1, 16, 'open'],
    ['college', 3, 17, 'open'], ['college', 2, 17, 'collapsed'],
    ['shs', 12, 17, 'open'], ['shs', 11, 17, 'collapsed'],
    ['jhs', 10, 18, 'open'], ['jhs', 10, 17, 'collapsed'],
  ]) {
    assert.equal(guide.getFirstTimeJobseekerMode({ ...profile, educationLevel, yearLevel, age }), expected);
  }
  const { barangay, province, ...olderProfile } = profile;
  for (const language of languages) {
    const details = guide.getFirstTimeJobseekerGuide(language);
    const joined = values(details).join(' ');
    assert.doesNotMatch(joined, /\u2014/);
    expectTokens(joined, [/11261/, /Joint Memorandum Circular No\. 001, s\. 2019/i, /Section 4/, /Section 5/,
      /Section 8\b/, /Section 10/, /6\b/, /SUCs/, /LUCs/, /TOR/, /laborator/i, /CSC Certificate of Eligibility/,
      /CSC Career Service Exam/, /PRC/, /LTO/, /JobStart.*10869/i]);
    expectTokens(details.certification, [/Annex A/, /Punong Barangay/, /1\b/]);
    expectTokens(details.oath, [/Annex B/, /DOLE Form 2/, /IRR/]);
    expectTokens(details.original, [/IRR Section 8\(c\)/, /(?:original|orihinal).*Barangay Certification/i, /photocopy/i]);
    expectTokens(details.excluded, [/DFA passport/, /authentication\/red ribbon/i, /Apostille.*DFA|DFA.*Apostille/i]);
    if (language === 'en') {
      expectTokens(details.overview, [/actively looking for work for the first time/i, /6 months/, /once.*one free copy per covered/i]);
      expectTokens(details.original, [/present the original/i, /ask.*keeps a photocopy/i]);
    }
    const sheet = guide.getFirstTimeJobseekerWorksheetContent(olderProfile, language);
    const populated = guide.getFirstTimeJobseekerWorksheetContent({ ...olderProfile, barangay: 'Barangay fixture', province: 'Province fixture' }, language);
    for (const name of ['Barangay fixture', 'Province fixture']) {
      const field = populated.fields.find(field => field.value === name);
      assert.ok(field);
      assert.equal(sheet.fields.find(item => item.label === field.label)?.value, blank);
    }
    assert.match(sheet.declarations[0], /____ .*\/ ____ /);
    assert.ok(sheet.declarations.slice(1).every(item => item.startsWith('[ ] ') && item.endsWith(blank)));
    assert.ok(sheet.declarations.length >= 8);
    const plain = guide.buildFirstTimeJobseekerWorksheetText(olderProfile, language);
    assert.ok(plain.includes(unicodeName));
    assert.ok(plain.includes(sheet.certification) && plain.includes(sheet.oath) && plain.includes(sheet.original));
    assert.doesNotMatch(plain, /\[[xX✓]\]|\u2014/);
  }
});

function medicalProps(fixture, language = 'en') {
  return {
    ...fixture, language, onUpdatePatient: noop, onUpdateMedicalCase: noop, onUpdateDocuments: noop,
  };
}

function educationProps(fixture, language = 'en') {
  return { ...fixture, language, onChange: noop, onUpdateDocuments: noop };
}

const releaseViews = [
  {
    name: 'burial guide',
    path: 'components/triage/MedicalEmergencyGuidesCard',
    component: 'MedicalEmergencyGuidesCard',
    props: medicalProps,
    card: true,
  },
  {
    name: 'first-time jobseeker guide',
    path: 'components/education/FirstTimeJobseekerCard',
    component: 'FirstTimeJobseekerCard',
    props: educationProps,
    card: true,
  },
  {
    name: 'burial Print Forms',
    path: 'components/PrintFormsView',
    component: 'PrintFormsView',
    props: (fixture, language) => ({ ...medicalProps(fixture, language), initialForm: 'burial_aid' }),
    fileName: 'TulongPH-Burial-Aid-Checklist.pdf',
    downloadName: `Burial_Aid_Request_Checklist_${surname}.pdf`,
    generator: 'generateBurialAidSheetPdf',
  },
  {
    name: 'first-time jobseeker Print Forms',
    path: 'components/education/EducationPrintView',
    component: 'EducationPrintView',
    props: (fixture, language) => ({ ...educationProps(fixture, language), initialWorksheet: 'first_time_jobseeker' }),
    fileName: 'TulongPH-FirstTimeJobseeker-RA11261.pdf',
    downloadName: 'TulongPH-FirstTimeJobseeker-RA11261.pdf',
    generator: 'generateEducationPacketPdf',
  },
];

function mountView(tab, view, fixture = fixtures(tab), language = 'en') {
  return tab.mount(tab.load(view.path)[view.component], view.props(fixture, language));
}

function personalPreview(component) {
  return component.hosts.find(host => text(host.node).includes(unicodeName));
}

test('burial and jobseeker PDFs split oversized fields, preserve A4 bounds, and omit vault images', async () => {
  const tab = makeTab();
  const fixture = fixtures(tab);
  const { patient, representative, medicalCase, profile } = fixture;
  const { generateBurialAidSheetPdf, generateEducationPacketPdf } = tab.load('lib/pdfGenerator');
  const { packetAscii, packetFieldValue } = tab.load('lib/pdf/pdfPrimitives');
  const { getBurialAidSheetContent } = tab.load('lib/medicalEmergencyGuides');
  const { getFirstTimeJobseekerWorksheetContent } = tab.load('lib/educationJobseekerGuide');
  const longValue = `StartCanary ${'RepeatedSegment '.repeat(900)} EndCanary`;
  assert.equal(packetAscii(unicodeName), '');
  assert.equal(packetFieldValue(unicodeName), `${blank} (see printed Unicode / handwritten name)`);

  for (const language of languages) {
    const pdfBurial = await generateBurialAidSheetPdf({ ...patient, address: { ...patient.address, street: longValue } },
      representative, medicalCase, documents, language);
    const pdfEducation = await generateEducationPacketPdf({ ...profile, degreeProgram: longValue }, 'Public office', documents, true,
      'first_time_jobseeker', language);
    for (const doc of [pdfBurial, pdfEducation]) {
      assertA4Bounds(doc);
      const pages = pdfPages(doc);
      assert.ok(pages.filter(page => page.includes('RepeatedSegment')).length > 1, 'the same field spans pages');
      assert.equal([...pages.join(' ').matchAll(/\bRepeatedSegment\b/g)].length, 900, 'the whole value is rendered once');
      const body = normalize(pages.join(' '));
      expectTokens(body, [/StartCanary/, /EndCanary/]);
      assert.ok(body.includes(packetFieldValue(unicodeName)));
      assert.doesNotMatch(body, /KALAKIP NA DOKUMENTO|PRIVATE-VAULT|\u2014/);
      assert.doesNotMatch(doc.output(), /\/Subtype\s*\/Image/);
    }

    const sheet = getBurialAidSheetContent(patient, representative, medicalCase, documents, language);
    const jobseeker = getFirstTimeJobseekerWorksheetContent(profile, language);
    assert.ok(normalize(pdfPages(pdfEducation).join(' ')).includes(normalize(packetAscii(jobseeker.overview))),
      `missing residency and fee-waiver overview in the ${language} PDF`);
    const medicalHtml = mountView(tab, releaseViews[2], fixture, language);
    const educationHtml = mountView(tab, releaseViews[3], fixture, language);
    for (const view of [medicalHtml, educationHtml]) {
      assert.ok(personalPreview(view), 'personalized HTML preserves the Unicode name');
      assert.ok(elements(view.tree).some(node => /whitespace-pre-wrap.*break-words|break-words.*whitespace-pre-wrap/
        .test(node.props.className ?? '')), 'personalized text can wrap in HTML');
    }
    for (const [html, pdf, entries] of [
      [medicalHtml, pdfBurial, sheet.checklist],
      [educationHtml, pdfEducation, jobseeker.checklist],
    ]) {
      const htmlText = normalize(text(html.tree));
      const pdfText = normalize(pdfPages(pdf).join(' '));
      for (const item of entries) {
        const unchecked = item.startsWith('[ ] ') ? item : `[ ] ${item}`;
        assert.ok(htmlText.includes(normalize(unchecked)), `missing unchecked HTML checklist item: ${item}`);
        assert.ok(pdfText.includes(normalize(packetAscii(unchecked))), `missing unchecked PDF checklist item: ${item}`);
      }
      html.dispose();
    }
  }

  const scholarship = await generateEducationPacketPdf(profile, 'Public office', documents.slice(0, 1), true);
  const withoutAttachment = await generateEducationPacketPdf(profile, 'Public office', documents.slice(0, 1), false);
  assert.equal(scholarship.getNumberOfPages(), withoutAttachment.getNumberOfPages() + 1);
  assert.match(pdfPages(scholarship).at(-1), /KALAKIP NA DOKUMENTO/);
  assert.match(scholarship.output(), /\/Subtype\s*\/Image/);
});

test('new Print Forms focus the heading and export without attachments, using generic share metadata', async () => {
  for (const view of releaseViews.filter(view => !view.card)) {
    const payloads = [];
    const clipboard = [];
    let generated = 0;
    const realTab = makeTab();
    const realGenerator = realTab.load('lib/pdfGenerator')[view.generator];
    const tab = makeTab({ pdfOverrides: {
      [view.generator]: async (...args) => {
        generated++;
        return realGenerator(...args);
      },
    } });
    tab.navigator.canShare = payload => Boolean(payload.files?.length);
    tab.navigator.share = async payload => { payloads.push(payload); };
    tab.navigator.clipboard = { writeText: async value => { clipboard.push(value); } };
    const fixture = fixtures(tab, { name: 'Private Given Name', lastName: surname });
    const Component = tab.load(view.path)[view.component];
    const component = tab.mount(Component, { ...view.props(fixture, 'en'), focusOnMount: true });
    assert.ok(component.hosts.some(host => host.node.props.tabIndex === -1 && host.focuses === 1));
    assert.ok(!elements(component.tree).some(node => node.type === 'input' && node.props.type === 'checkbox'
      && !node.props.disabled), 'attachment toggle is unavailable for the new worksheet');

    await button(component.tree, /^Print(?: worksheet)?$/i).props.onClick();
    component.render();
    const directPdfPrint = view.generator === 'generateBurialAidSheetPdf';
    if (directPdfPrint) {
      const printBlob = resolveObjectURL(tab.iframe.src);
      assert.ok(printBlob);
      assert.equal(/KALAKIP NA DOKUMENTO|\/Subtype\s*\/Image/.test(await printBlob.text()), false);
      tab.iframe.onload();
      tab.runTimers(500);
      assert.equal(tab.iframe.printed, 1);
      tab.load('lib/printLifecycle').purgePrintArtifacts();
    } else {
      assert.equal(tab.window.printed, 1, 'jobseeker direct print uses its HTML worksheet');
    }

    for (const label of [/Download.*PDF/i, /Share(?: PDF| worksheet)?/i]) {
      await button(component.tree, label).props.onClick();
      component.render();
    }
    assert.equal(tab.document.downloads.length, 1);
    const [download] = tab.document.downloads;
    assert.equal(download.filename, view.downloadName);
    assert.ok(download.blob, 'the synchronous click could access the Blob URL');
    assert.equal(resolveObjectURL(download.url), undefined, 'the Blob URL is revoked after the click');
    assert.doesNotMatch(await download.blob.text(), /KALAKIP NA DOKUMENTO|\/Subtype\s*\/Image/);
    assert.equal(payloads.length, 1);
    const [sharedFile] = payloads[0].files;
    assert.ok(sharedFile instanceof File);
    assert.equal(sharedFile.name, view.fileName);
    assert.equal(sharedFile.type, 'application/pdf');
    const sharedBody = await sharedFile.text();
    assert.match(sharedBody, /^%PDF/);
    assert.equal(sharedBody.includes('Private Given Name'), true);
    assert.equal(/KALAKIP NA DOKUMENTO|\/Subtype\s*\/Image/.test(sharedBody), false);
    assert.doesNotMatch(JSON.stringify(payloads[0]), /Private Given Name|ShareFilenameCanary|Fixture-only home address/);
    assert.deepEqual(clipboard, []);

    tab.navigator.share = async () => { throw new Error('Sharing unavailable'); };
    await button(component.tree, /Share(?: PDF| worksheet)?/i).props.onClick();
    assert.equal(generated, directPdfPrint ? 4 : 3);
    assert.equal(clipboard.length, 1);
    assert.doesNotMatch(clipboard[0], /Private Given Name|ShareFilenameCanary|Fixture-only home address/);
    component.dispose();
  }
});

test('wiping during export prevents completion from downloading or reaching native share', async () => {
  for (const view of releaseViews.filter(view => !view.card)) {
    for (const action of [/Download.*PDF/i, /Share(?: PDF| worksheet)?/i]) {
      const generation = deferred();
      let generatorCalled = false;
      let shared = false;
      let clipboard = false;
      const tab = makeTab({ failWipe: true, pdfOverrides: {
        [view.generator]: () => {
          generatorCalled = true;
          return generation.promise;
        },
      } });
      tab.navigator.share = async () => { shared = true; };
      tab.navigator.clipboard = { writeText: async () => { clipboard = true; } };
      const component = mountView(tab, view);
      const request = button(component.tree, action).props.onClick();
      assert.equal(generatorCalled, true);
      await assert.rejects(tab.storage.clearAllUserData());
      generation.resolve({
        output() { return new Blob(['stale worksheet'], { type: 'application/pdf' }); },
      });
      await request;
      component.render();
      assert.deepEqual(tab.document.downloads, []);
      assert.equal(shared || clipboard, false);
      assert.doesNotMatch(text(component.tree), /downloaded|worksheet shared|copied/i);
      assert.equal(personalPreview(component), undefined);
      component.dispose();
    }
  }
});

test('a wipe before the browser download handoff cancels the click and immediately revokes the Blob URL', () => {
  for (const type of ['wipe-start', 'wipe-failed']) {
    const bus = { channels: new Set(), windows: new Set(), local: new Map() };
    const tab = makeTab({ bus, transport: 'broadcast' });
    const { savePdfDocument } = tab.load('lib/pdfGenerator');
    const generation = tab.storage.getWipeGeneration();
    const pdf = { output: () => new Blob(['worksheet'], { type: 'application/pdf' }) };
    const peer = [...bus.channels].find(channel => channel.name === 'tulongph-privacy');
    let blobUrl;
    let removed = false;
    tab.document.body.appendChild = anchor => {
      blobUrl = anchor.href;
      assert.ok(resolveObjectURL(blobUrl), 'the URL exists before the wipe');
      anchor.remove = () => { removed = true; };
      peer.onmessage({ data: { type, wipeId: 'peer-download-test' } });
    };

    assert.equal(savePdfDocument(pdf, 'worksheet.pdf', generation), false);
    assert.equal(resolveObjectURL(blobUrl), undefined);
    assert.equal(removed, true);
    tab.runTimers(0);
    assert.deepEqual(tab.document.downloads, []);
  }
});

test('rejected native share and clipboard completions do not fall back or report success during a wipe', async () => {
  for (const view of releaseViews.filter(view => !view.card)) {
    for (const operation of ['share', 'clipboard']) {
      const outbound = deferred();
      let called = 0;
      let followup = 0;
      const tab = makeTab({ failWipe: true, pdfOverrides: {
        [view.generator]: async () => ({ output: () => new Blob(['worksheet'], { type: 'application/pdf' }) }),
      } });
      const usePending = () => { called++; return outbound.promise; };
      const holdWipe = deferred();
      if (operation === 'share') {
        tab.window.caches.keys = () => holdWipe.promise;
        tab.navigator.canShare = () => true;
        tab.navigator.share = usePending;
        tab.navigator.clipboard = { writeText: async () => { followup++; } };
      } else {
        tab.navigator.clipboard = { writeText: usePending };
      }
      const component = mountView(tab, view);
      const request = button(component.tree, /Share(?: PDF| worksheet)?/i).props.onClick();
      await flush();
      assert.equal(called, 1);
      const wipe = assert.rejects(tab.storage.clearAllUserData());
      if (operation === 'clipboard') await wipe;
      else assert.equal(tab.storage.isWipingInProgress(), true);
      outbound.reject(new Error('Browser denied the operation'));
      await request;
      component.render();
      assert.equal(called, 1);
      assert.equal(followup, 0);
      assert.equal(tab.document.commands, 0);
      assert.ok(!elements(component.tree).some(node => node.type === 'textarea'));
      assert.doesNotMatch(text(component.tree), /could not share|could not copy|shared successfully|summary copied/i);
      if (operation === 'share') {
        holdWipe.reject(new Error('CacheStorage denied cleanup'));
        await wipe;
      }
      component.dispose();
    }
  }
});

test('a late clipboard resolution or rejection never reveals or focuses stale card text', async () => {
  for (const view of releaseViews.filter(view => view.card)) {
    for (const completion of ['resolve', 'reject']) {
      const outbound = deferred();
      let called = 0;
      const tab = makeTab({ failWipe: true });
      tab.navigator.clipboard = { writeText: () => { called++; return outbound.promise; } };
      const component = mountView(tab, view);
      const request = button(component.tree, /Copy (?:Request|Preparation)/i).props.onClick();
      assert.equal(called, 1);
      const wipe = assert.rejects(tab.storage.clearAllUserData());
      if (completion === 'reject') await wipe;
      if (completion === 'resolve') outbound.resolve();
      else outbound.reject(new Error('Clipboard permission revoked'));
      await request;
      await flush();
      await wipe;
      component.render();
      assert.equal(tab.document.commands, 0);
      assert.ok(!elements(component.tree).some(node => node.type === 'textarea'));
      assert.doesNotMatch(text(component.tree), /copied|select.*copy/i);
      component.dispose();
    }
  }
});

function assertNoPersonalContent(component) {
  assert.equal(personalPreview(component), undefined);
  assert.doesNotMatch(text(component.tree), /山田花子/);
  assert.ok(!elements(component.tree).some(node => node.type === 'textarea' && node.props.readOnly));
}

function collectWipeEvents(tab) {
  const events = [];
  tab.window.addEventListener(wipeEvent, () => events.push({
    active: tab.storage.isWipingInProgress(),
    failed: tab.storage.isWipeFailedFrozen(),
  }));
  return events;
}

for (const path of ['manual', 'idle', 'broadcast', 'storage']) {
  test(`${path} wipe transitions synchronously hide every mounted worksheet, with or without a visible fallback`, async () => {
    const bus = { channels: new Set(), windows: new Set(), local: new Map() };
    const transport = path === 'broadcast' || path === 'storage' ? path : undefined;
    const initiator = makeTab({ bus, transport, failWipe: true });
    const tab = transport ? makeTab({ bus, transport }) : initiator;
    const fixture = fixtures(tab);
    tab.localStorage.setItem('tulongph-test-applicant', unicodeName);
    const dispatches = collectWipeEvents(tab);
    const initiatorDispatches = transport ? collectWipeEvents(initiator) : dispatches;
    const components = releaseViews.map(view => mountView(tab, view, fixture));
    const previewsWithoutFallback = releaseViews.filter(view => view.card).map(view => mountView(tab, view, fixture));
    const previews = [...components, ...previewsWithoutFallback].map(personalPreview);
    for (const preview of previews) {
      assert.ok(preview, 'initial render includes the personalized worksheet');
      assert.equal(preview.hidden, false);
      preview.open = true;
    }
    for (const component of components.slice(0, 2)) {
      assert.ok(elements(component.tree).some(node => node.props.role === 'status' && node.props['aria-live'] === 'polite'));
    }

    tab.navigator.clipboard = { writeText: async () => { throw new Error('Clipboard blocked'); } };
    for (const component of components.slice(0, 2)) {
      button(component.tree, /Copy (?:Request|Preparation)/i).props.onClick();
      await flush();
      component.render();
    }
    const fallbackHosts = components.slice(0, 2).flatMap(component => component.hosts.filter(host => host.node.type === 'textarea'));
    assert.equal(fallbackHosts.length, 2);
    assert.ok(previewsWithoutFallback.every(component => !component.hosts.some(host => host.node.type === 'textarea')));
    for (const host of fallbackHosts) {
      assert.equal(host.node.props.readOnly, true);
      assert.ok(host.node.props.value.includes(unicodeName));
      assert.equal(host.focuses, 1);
    }

    tab.signal('beforeprint');
    for (const node of [...previews, ...fallbackHosts]) assert.equal(node.hidden, false, 'normal print preserves the in-progress worksheet');

    let wiping;
    if (path === 'idle') {
      const { createIdlePrivacyController, IDLE_LIMIT_MS, IDLE_ACTIVITY_KEY } = tab.load('components/shared/IdlePrivacyGuard');
      const now = 2_000_000;
      tab.localStorage.setItem(IDLE_ACTIVITY_KEY, String(now - IDLE_LIMIT_MS));
      const idle = createIdlePrivacyController({ now: () => now, storage: tab.localStorage, onWipe: () => {
        wiping = assert.rejects(initiator.storage.clearAllUserData());
      } });
      idle.mount();
      idle.dispose();
    } else {
      wiping = assert.rejects(initiator.storage.clearAllUserData());
    }
    assert.ok(wiping, 'the expected workflow initiated the wipe');
    assert.ok(dispatches.some(state => state.active && !state.failed));
    for (const node of [...previews, ...fallbackHosts]) {
      assert.equal(node.hidden, true, 'wipe event hides immediately, before React commits');
    }
    await wiping;
    for (const events of [dispatches, initiatorDispatches]) assert.ok(events.some(state => state.failed));
    assert.equal(tab.storage.isWipeFailedFrozen(), true);
    assert.deepEqual([...bus.local.keys()], ['tulong_lang'], 'only the preexisting default-language key remains');

    for (const [index, view] of releaseViews.entries()) {
      components[index].render(view.props(fixture, 'cebuano'));
      assertNoPersonalContent(components[index]);
      const openedDuringFreeze = mountView(tab, view, fixture);
      assertNoPersonalContent(openedDuringFreeze);
      openedDuringFreeze.dispose();
      components[index].dispose();
    }
    for (const component of previewsWithoutFallback) {
      component.render();
      assertNoPersonalContent(component);
      component.dispose();
    }
  });
}

test('beforeprint blocks fresh captures when freeze is already active even before a view handles its wipe event', async () => {
  const tab = makeTab({ failWipe: true });
  tab.window.addEventListener(wipeEvent, event => event.stopImmediatePropagation());
  const components = releaseViews.map(view => mountView(tab, view));
  const previews = components.map(component => personalPreview(component));
  await assert.rejects(tab.storage.clearAllUserData());
  assert.equal(tab.storage.isWipeFailedFrozen(), true);
  assert.ok(previews.every(preview => preview && !preview.hidden));
  tab.signal('beforeprint');
  assert.ok(previews.every(preview => preview.hidden));
  for (const component of components) {
    component.render();
    assertNoPersonalContent(component);
    component.dispose();
  }
});

test('a completed wipe also immediately clears existing worksheet previews', () => {
  const tab = makeTab();
  const components = releaseViews.map(view => mountView(tab, view));
  const previews = components.map(component => personalPreview(component));
  assert.ok(previews.every(preview => preview && !preview.hidden));
  tab.signal('tulongph-data-cleared');
  assert.ok(previews.every(preview => preview.hidden));
  for (const component of components) {
    component.render();
    assertNoPersonalContent(component);
    component.dispose();
  }
});

test('a failed-wipe freeze alone blocks the 500ms iframe print callback with the same generation and connected frame', async () => {
  const bus = { channels: new Set(), windows: new Set(), local: new Map() };
  const tab = makeTab({ bus, transport: 'broadcast' });
  const { printPdfDocument } = tab.load('lib/pdfGenerator');
  const pdf = { output: () => new Blob(['worksheet'], { type: 'application/pdf' }) };
  const generation = tab.storage.getWipeGeneration();
  assert.equal(printPdfDocument(pdf, generation), true);
  tab.iframe.onload();
  const peer = [...bus.channels].find(channel => channel.name === 'tulongph-privacy');
  peer.onmessage({ data: { type: 'wipe-failed', wipeId: 'peer-failed-test' } });
  assert.equal(tab.storage.getWipeGeneration(), generation + 1);
  assert.equal(tab.storage.isWipingInProgress(), false);
  assert.equal(tab.storage.isWipeFailedFrozen(), true);
  assert.equal(tab.iframe.isConnected, true);
  // Hold the print guard's generation constant to exercise the freeze on its own.
  tab.storage.getWipeGeneration = () => generation;
  tab.runTimers(500);
  assert.equal(tab.iframe.printed, 0);
  assert.equal(printPdfDocument(pdf, generation), false);
  tab.load('lib/printLifecycle').purgePrintArtifacts();
});
