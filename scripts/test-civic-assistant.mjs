import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import {
  ASSISTANT_MODEL,
  buildCivicSystemInstruction,
  buildInteractionInput,
  detectLikelyPii,
  MAX_HISTORY_ITEM_LENGTH,
  MAX_HISTORY_TURNS,
  MAX_QUESTION_LENGTH,
  validateAssistantPayload,
} from '../src/lib/civicAssistantPrompt.ts';

test('validateAssistantPayload accepts valid opt-in request and sanitizes defaults', () => {
  const result = validateAssistantPayload({
    question: '  Paano kumuha ng GL sa PCSO?  ',
    language: 'cebuano',
    pillar: '/edukasyon',
    consentAccepted: true,
    history: [
      { role: 'user', text: 'First question' },
      { role: 'assistant', text: 'First answer' },
      { role: 'invalid', text: 'Ignored' },
      { role: 'user', text: '   ' },
    ],
  });

  assert.equal(result.ok, true);
  assert.equal(result.data.question, 'Paano kumuha ng GL sa PCSO?');
  assert.equal(result.data.language, 'cebuano');
  assert.equal(result.data.pillar, '/edukasyon');
  assert.equal(result.data.consentAccepted, true);
  assert.deepEqual(result.data.history, [
    { role: 'user', text: 'First question' },
    { role: 'assistant', text: 'First answer' },
  ]);

  const fallback = validateAssistantPayload({
    question: 'Where is Malasakit?',
    language: 'unknown-lang',
    pillar: '/invalid-route',
    consentAccepted: true,
  });
  assert.equal(fallback.ok, true);
  assert.equal(fallback.data.language, 'taglish');
  assert.equal(fallback.data.pillar, '/');
  assert.deepEqual(fallback.data.history, []);
});

test('validateAssistantPayload rejects missing consent, empty questions, and oversized input', () => {
  assert.equal(validateAssistantPayload(null).ok, false);
  assert.equal(
    validateAssistantPayload({ question: 'Hello', consentAccepted: false }).ok,
    false,
  );
  assert.equal(
    validateAssistantPayload({ question: '   ', consentAccepted: true }).ok,
    false,
  );
  assert.equal(
    validateAssistantPayload({
      question: 'a'.repeat(MAX_QUESTION_LENGTH + 1),
      consentAccepted: true,
    }).ok,
    false,
  );
});

test('validateAssistantPayload caps history length and item size', () => {
  const longHistory = Array.from({ length: MAX_HISTORY_TURNS + 4 }, (_, index) => ({
    role: index % 2 === 0 ? 'user' : 'assistant',
    text: `${index}-${'x'.repeat(MAX_HISTORY_ITEM_LENGTH + 50)}`,
  }));

  const result = validateAssistantPayload({
    question: 'Follow-up question',
    consentAccepted: true,
    history: longHistory,
  });

  assert.equal(result.ok, true);
  assert.equal(result.data.history.length, MAX_HISTORY_TURNS);
  for (const item of result.data.history) {
    assert.ok(item.text.length <= MAX_HISTORY_ITEM_LENGTH);
  }
});

test('detectLikelyPii flags phones, emails, PhilHealth PINs, and ID numbers without flagging currency amounts', () => {
  assert.deepEqual(detectLikelyPii('Call me at 09171234567').reasons, ['phone']);
  assert.deepEqual(detectLikelyPii('My number is +63917-123-4567').reasons, ['phone']);
  assert.deepEqual(detectLikelyPii('Email: sample.user@example.ph').reasons, ['email']);
  assert.deepEqual(detectLikelyPii('PhilHealth 12-345678901-2').reasons, ['philhealth_pin']);
  assert.deepEqual(detectLikelyPii('PIN 123456789012').reasons, ['philhealth_pin']);
  assert.deepEqual(detectLikelyPii('SSS ID 34-1234567-8').reasons, ['id_number']);

  assert.equal(detectLikelyPii('Our hospital bill is ₱150,000').hasLikelyPii, false);
  assert.equal(detectLikelyPii('Total balance 180000 and PhilHealth 50k').hasLikelyPii, false);
  assert.equal(detectLikelyPii('PHP 123456789012').hasLikelyPii, false);
  assert.equal(detectLikelyPii('   ').hasLikelyPii, false);
});

test('buildCivicSystemInstruction covers all six languages and safety invariants', () => {
  assert.equal(ASSISTANT_MODEL, 'gemini-3.5-flash-lite');
  const languages = ['taglish', 'cebuano', 'hil', 'war', 'ilocano', 'en'];
  for (const lang of languages) {
    const prompt = buildCivicSystemInstruction(lang, '/');
    assert.ok(prompt.includes('https://tulongph.vercel.app'));
    assert.ok(prompt.includes('Never guarantee eligibility'));
    assert.ok(prompt.includes('Never ask users for full names'));
    assert.ok(prompt.includes('100% free'));
    assert.equal(prompt.includes('\u2014'), false);
  }
});

test('buildInteractionInput formats single-turn and multi-turn requests cleanly', () => {
  assert.equal(buildInteractionInput([], '  Help with PCSO  '), 'Help with PCSO');

  const multi = buildInteractionInput(
    [
      { role: 'user', text: 'What is Malasakit?' },
      { role: 'assistant', text: 'One-stop shop in public hospitals.' },
    ],
    'What about private hospitals?',
  );
  assert.ok(multi.includes('User: What is Malasakit?'));
  assert.ok(multi.includes('Assistant: One-stop shop in public hospitals.'));
  assert.ok(multi.includes('Current question:\nWhat about private hospitals?'));
});

test('CivicAidAssistant component supports all six languages with zero em-dashes and minimizes on blur', async () => {
  const source = await readFile(
    new URL('../src/components/shared/CivicAidAssistant.tsx', import.meta.url),
    'utf8',
  );
  for (const lang of ['taglish', 'cebuano', 'hil', 'war', 'ilocano', 'en']) {
    assert.ok(source.includes(`  ${lang}: {`), `Missing copy block for ${lang}`);
  }
  assert.ok(source.includes("window.addEventListener('blur'"), 'Must minimize on window blur');
  assert.ok(source.includes("document.addEventListener('visibilitychange'"), 'Must minimize when tab is hidden');
  assert.ok(source.includes('open:flex open:flex-col'), 'CivicDialog must use open:flex open:flex-col so closed dialog stays hidden');
  assert.ok(source.includes('function renderMessageText('), 'CivicAidAssistant must render bold markdown safely with renderMessageText');
  assert.equal(source.includes('dangerouslySetInnerHTML'), false, 'CivicAidAssistant must not use dangerouslySetInnerHTML');
  assert.equal(source.includes('\u2014'), false, 'CivicAidAssistant must not contain em-dashes');

  const routeSource = await readFile(
    new URL('../src/app/api/assistant/route.ts', import.meta.url),
    'utf8',
  );
  assert.ok(routeSource.includes('max_output_tokens: 1400'), 'API route must allow 1400 output tokens to avoid truncation');
});
