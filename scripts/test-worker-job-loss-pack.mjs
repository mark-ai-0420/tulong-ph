import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { jsPDF } from 'jspdf';
import { buildWorkerWorksheetPages } from '../src/lib/pdf/workerPdfBuilder.ts';
import { generateWorkerWorksheetPdf, savePdfDocument } from '../src/lib/pdfGenerator.ts';
import { defaultWorkerWorksheetFields, getWipeGeneration, incrementWipeGeneration, WORKER_WORKSHEET_LIMITS } from '../src/lib/storage.ts';
import { calculateWorkerBenefitsAndLoans, defaultWorkerProfile } from '../src/lib/workerBenefitsCalculator.ts';
import {
  buildHrDemandLetter,
  getJobLoss72HourSteps,
  getUnremittedContributionsGuide,
  getUnremittedGuideMode,
  getWorkerJobLossCopy,
  shouldShowJobLossPack,
} from '../src/lib/workerJobLossGuide.ts';

const profile = {
  ...defaultWorkerProfile,
  sector: 'private',
  scenario: 'loans',
  involuntarilySeparated: false,
  separationCause: 'none',
  employerRemittancesCurrent: true,
};
const languages = ['taglish', 'cebuano', 'ilocano', 'en'];
const fields = {
  ...defaultWorkerWorksheetFields,
  worksheetName: 'Test Worker',
  worksheetEmployer: 'Test Employer',
  worksheetEmployerAddress: 'Test Address',
  worksheetStartDate: '2023-01-01',
  worksheetEndDate: '2026-01-01',
  worksheetUnpaidDetails: 'December pay outstanding\nSecond payroll period',
};
const wageProfile = {
  ...profile,
  scenario: 'wages',
  separationCause: 'redundancy',
  monthlySalary: 26000,
  monthsWorkedInCurrentYear: 6,
  unpaidDays: 3,
  yearsOfService: 2,
};
const wageResult = calculateWorkerBenefitsAndLoans(wageProfile);
const blankResult = calculateWorkerBenefitsAndLoans({ ...profile, monthlySalary: 0, unpaidDays: 0, monthsWorkedInCurrentYear: 0 });
const noEmDash = value => assert.doesNotMatch(value, /\u2014/u);

test('job-loss visibility and contribution modes respect each trigger and government exclusion', () => {
  for (const trigger of [
    { sector: 'displaced' }, { scenario: 'unemployment' }, { scenario: 'wages' },
    { involuntarilySeparated: true }, { separationCause: 'redundancy' },
  ]) {
    const triggered = { ...profile, ...trigger };
    assert.equal(shouldShowJobLossPack(triggered), true);
    assert.equal(getUnremittedGuideMode(triggered), 'collapsed');
    assert.equal(getUnremittedGuideMode({ ...triggered, employerRemittancesCurrent: false }), 'open');
  }
  for (const separationCause of ['none', '', undefined]) {
    assert.equal(shouldShowJobLossPack({ ...profile, separationCause }), false);
  }
  assert.equal(getUnremittedGuideMode(profile), 'hidden');
  assert.equal(getUnremittedGuideMode({ ...profile, employerRemittancesCurrent: false }), 'open');
  for (const employerRemittancesCurrent of [true, false]) {
    assert.equal(getUnremittedGuideMode({ ...profile, sector: 'government', scenario: 'wages', employerRemittancesCurrent }), 'hidden');
  }
});

test('all four guides cover the same chronology, legal references and complaint channels', () => {
  const localized = languages.map(language => {
    const steps = getJobLoss72HourSteps(language);
    assert.deepEqual(steps.map(step => step.hours), ['0-24h', '24-48h', '48-72h']);
    assert.match(steps[0].detail, /DOLE Labor Advisory 06-20.*\b3\b/u);
    assert.match(steps[1].detail, /My\.SSS.*\b1\b.*Rule 27, Section 5 of the IRR of RA 11199.*DOLE Certificate of Involuntary Separation.*DOLE Labor Advisory 06-20.*\b30\b/u);
    assert.match(steps[2].detail, /RA 11223.*TUPAD.*PESO.*TESDA/u);
    const guide = getUnremittedContributionsGuide(language);
    assert.equal(guide.length, 3);
    assert.match(guide[2].detail, /1349/u);
    assert.match(guide[2].offices.join(' '), /RA 11199.*My\.SSS.*Accounts Management.*RA 11223.*Member Portal.*PRO.*RA 9679.*Virtual Pag-IBIG.*Branch/u);
    const copy = getWorkerJobLossCopy(language);
    assert.notEqual(copy.copied, copy.manual);
    noEmDash(JSON.stringify({ steps, guide, copy }));
    return { steps, guide, copy };
  });
  for (const getText of [
    ({ steps }) => steps[0].title,
    ({ guide }) => guide[0].title,
    ({ copy }) => copy.manual,
    ({ copy }) => copy.wipeBlocked,
  ]) {
    assert.equal(new Set(localized.map(getText)).size, languages.length);
  }
});

test('letters use blanks, entered details, verified citations and localized wage itemization', () => {
  const letters = languages.map(language => {
    const empty = buildHrDemandLetter(profile, defaultWorkerWorksheetFields, blankResult, language);
    assert.match(empty, /_{24}/u);
    assert.doesNotMatch(empty, /Art\. 298\/299|PHP /u);
    const letter = buildHrDemandLetter(wageProfile, fields, wageResult, language);
    assert.equal(letter, buildHrDemandLetter(wageProfile, fields, wageResult, language));
    for (const text of Object.values(fields).filter(Boolean)) assert.ok(letter.includes(text), text);
    assert.match(letter, /DOLE Labor Advisory 06-20.*\b30\b.*\b3\b/u);
    assert.match(letter, /PD 851/u);
    assert.match(letter, /Art\. 298\/299/u);
    assert.match(letter, /PHP 3,000\.00/u);
    assert.match(letter, /PHP 13,000\.00/u);
    assert.match(letter, /PHP 52,000\.00/u);
    assert.match(letter, /PHP 68,000\.00/u);
    assert.match(letter, /\b5\b.*DOLE SEnA.*1349/u);
    noEmDash(letter);
    const prefilled = { ...fields, worksheetUnpaidDetails: wageResult.wageClaims.formattedSummary };
    const estimate = buildHrDemandLetter(wageProfile, prefilled, wageResult, language);
    assert.equal(estimate, buildHrDemandLetter(wageProfile, { ...fields, worksheetUnpaidDetails: '' }, wageResult, language));
    assert.doesNotMatch(estimate, /TOTAL ESTIMATED SENA CLAIM/u);
    noEmDash(buildHrDemandLetter(wageProfile, { ...fields, worksheetUnpaidDetails: 'First\u2014second' }, wageResult, language));
    return letter;
  });
  assert.equal(new Set(letters).size, languages.length);
});

test('demand letters and PDFs render one live estimate after changing from 3 to 6 unpaid days', async () => {
  const updatedProfile = { ...wageProfile, unpaidDays: 6 };
  const updatedResult = calculateWorkerBenefitsAndLoans(updatedProfile);
  const prefilled = { ...fields, worksheetUnpaidDetails: wageResult.wageClaims.formattedSummary };
  const clean = { ...fields, worksheetUnpaidDetails: '' };

  for (const worksheet of [clean, prefilled]) {
    const letter = buildHrDemandLetter(updatedProfile, worksheet, updatedResult, 'en');
    const pdf = await generateWorkerWorksheetPdf(updatedProfile, worksheet, 'demand_letter', [], false, 'en');
    const pdfText = pdf.internal.pages.slice(1).flat().join('\n');
    for (const output of [letter, pdfText]) {
      assert.doesNotMatch(output, /TOTAL ESTIMATED SENA CLAIM|PHP (?:3,?000|68,?000)\.00/u);
      assert.equal([...output.matchAll(/PHP 6,000\.00/gu)].length, 1);
      assert.equal([...output.matchAll(/PHP 71,000\.00/gu)].length, 1);
    }
  }
});

test('demand letters and PDFs strip only a leading SEnA estimate and preserve appended notes', async () => {
  const summary = wageResult.wageClaims.formattedSummary;
  const note = 'Unpaid Basic Salary (1 days @ PHP 500.00/day): PHP 500.00';
  const notesOnly = { ...fields, worksheetUnpaidDetails: note };
  const appended = { ...fields, worksheetUnpaidDetails: [summary, note].join('\n').replace(/\n/g, '\r\n') };
  const nonLeading = { ...fields, worksheetUnpaidDetails: `December pay outstanding\n${summary}\n${note}` };
  for (const [currentProfile, result] of [[wageProfile, wageResult], [profile, blankResult]]) {
    const letter = buildHrDemandLetter(currentProfile, appended, result, 'en');
    assert.equal(letter, buildHrDemandLetter(currentProfile, notesOnly, result, 'en'));
    assert.ok(letter.includes(note));
    assert.doesNotMatch(letter, /TOTAL ESTIMATED SENA CLAIM/u);
    assert.ok(buildHrDemandLetter(currentProfile, nonLeading, result, 'en').includes(nonLeading.worksheetUnpaidDetails));
  }

  const pdf = await generateWorkerWorksheetPdf(wageProfile, appended, 'demand_letter', [], false, 'en');
  const pdfText = pdf.internal.pages.slice(1).flat().join('\n');
  assert.match(pdfText, /Unpaid Basic Salary \\\(1 days @ PHP 500\.00\/day\\\): PHP 500\.00/u);
  assert.doesNotMatch(pdfText, /TOTAL ESTIMATED SENA CLAIM|PHP 3000\.00/u);
});

test('demand-letter PDF is A4, monochrome, localized and uses the existing PDF download entry point', async () => {
  for (const language of languages) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    buildWorkerWorksheetPages(doc, wageProfile, fields, 'demand_letter', [], language);
    assert.ok(Math.abs(doc.internal.pageSize.getWidth() - 210) < 0.1);
    assert.ok(Math.abs(doc.internal.pageSize.getHeight() - 297) < 0.1);
    assert.equal(doc.getNumberOfPages(), 1);
    const stream = doc.internal.pages[1].join('\n');
    assert.match(stream, /Test Worker/u);
    assert.match(stream, /Second payroll period/u);
    const renderedText = [...stream.matchAll(/\((.*)\) Tj/gu)].map(([, text]) => text).join(' ');
    assert.match(renderedText, /\b30\b.*\bCOE\b.*\b3\b/u);
    assert.match(stream, /1349/u);
    assert.match(stream, /PHP 68,000\.00/u);
    assert.ok(!stream.split('\n').some(line => /\b(?:rg|RG)$/u.test(line)), 'PDF draws in grayscale');
    assert.ok(doc.output('arraybuffer').byteLength > 1000);
  }
  const doc = await generateWorkerWorksheetPdf(wageProfile, fields, 'demand_letter', [], false, 'cebuano');
  assert.match(doc.internal.pages[1].join('\n'), /SULAT SA HR BAHIN SA FINAL PAY UG COE/u);
});

test('demand-letter PDF paginates dense worksheet notes and the all packet includes it', () => {
  const text = 'W'.repeat(WORKER_WORKSHEET_LIMITS.worksheetUnpaidDetails - 4) + ' END';
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  buildWorkerWorksheetPages(doc, wageProfile, { ...fields, worksheetUnpaidDetails: text }, 'demand_letter', [], 'en');
  assert.ok(doc.getNumberOfPages() > 1);
  const stream = doc.internal.pages.slice(1).flat().join('\n');
  assert.match(stream, /END/u);
  assert.match(stream, /1349/u);
  const packet = new jsPDF({ unit: 'mm', format: 'a4' });
  buildWorkerWorksheetPages(packet, profile, defaultWorkerWorksheetFields, 'all', []);
  assert.ok(packet.getNumberOfPages() >= 7);
  assert.match(packet.internal.pages.slice(1).flat().join('\n'), /WRK-DEMAND/u);
});

test('Worker worksheet privacy hooks are wired to the previews and the manual-copy textarea', () => {
  const playbook = readFileSync(new URL('../src/components/worker/WorkerJobLossPlaybookCard.tsx', import.meta.url), 'utf8');
  const printView = readFileSync(new URL('../src/components/worker/WorkerPrintView.tsx', import.meta.url), 'utf8');
  assert.match(playbook, /useWorksheetCopy\(\{/u);
  assert.match(playbook, /suppressed \? .*worksheetPrivacyNotice\[language\].*previewRef\.current/u);
  assert.match(playbook, /<textarea[^>]+ref=\{fallbackRef\}[^>]+value=\{fallback\}/u);
  assert.match(printView, /useWorksheetPrivacy\(\{/u);
  assert.match(printView, /wipeSuppressed \? .*worksheetPrivacyNotice\[language\].*previewRef\.current.*worker-packet/u);
});

test('Worker PDF download reports wipe cancellation without clicking the anchor or showing success', async t => {
  const source = readFileSync(new URL('../src/components/worker/WorkerPrintView.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /\bdoc\.save\(/u);
  assert.match(source, /savePdfDocument\(doc, `TulongPH-Worker-\$\{selectedWorksheet\}\.pdf`, generation\)/u);
  const download = source.match(/async function download\(\) \{[\s\S]+?\n  \}/u)?.[0];
  assert.ok(download);

  const click = t.mock.fn();
  const remove = t.mock.fn();
  const anchor = { click, remove };
  const existingDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    createElement: () => anchor,
    body: { appendChild: () => incrementWipeGeneration() },
  } });
  t.after(() => {
    if (existingDocument) Object.defineProperty(globalThis, 'document', existingDocument);
    else delete globalThis.document;
  });

  const jobLossCopy = getWorkerJobLossCopy('en');
  const setError = t.mock.fn();
  const showToast = t.mock.fn();
  await runInNewContext(`${download}\ndownload()`, {
    busy: false,
    exportBlocked: () => false,
    getWipeGeneration,
    setBusy() {},
    setSuccessToast() {},
    setError,
    profile,
    fields,
    selectedWorksheet: 'demand_letter',
    documents: [],
    includeVaultAttachments: false,
    language: 'en',
    english: true,
    generateWorkerWorksheetPdf: async () => ({ output: () => new Blob() }),
    savePdfDocument,
    jobLossCopy,
    showToast,
  });

  assert.equal(anchor.download, 'TulongPH-Worker-demand_letter.pdf');
  assert.equal(click.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 1);
  assert.deepEqual(setError.mock.calls.map(call => call.arguments[0]), ['', jobLossCopy.wipeBlocked]);
  assert.equal(showToast.mock.callCount(), 0);
});

test('new feature source and handoff contain no em dashes', () => {
  for (const path of [
    '../.agent-handoff.md',
    '../src/lib/workerJobLossGuide.ts',
    '../src/lib/pdf/workerPdfBuilder.ts',
    '../src/lib/pdfGenerator.ts',
    '../src/components/worker/WorkerJobLossPlaybookCard.tsx',
    '../src/components/worker/WorkerPrintView.tsx',
    '../src/components/worker/WorkerWizardSteps.tsx',
    '../src/components/worker/WorkerWizard.tsx',
    '../src/app/manggagawa/page.tsx',
  ]) noEmDash(readFileSync(new URL(path, import.meta.url), 'utf8'));
});
