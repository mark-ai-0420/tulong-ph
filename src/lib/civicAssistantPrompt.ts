import { isLanguage, type Language } from './i18n.ts';

export const ASSISTANT_MODEL = 'gemini-3.5-flash-lite';
export const MAX_QUESTION_LENGTH = 1000;
export const MAX_HISTORY_TURNS = 6;
export const MAX_HISTORY_ITEM_LENGTH = 1200;

export const ALLOWED_PILLARS = ['/', '/edukasyon', '/manggagawa', '/privacy', '/install'] as const;
export type AssistantPillar = (typeof ALLOWED_PILLARS)[number];

export type AssistantRole = 'user' | 'assistant';

export interface AssistantMessage {
  role: AssistantRole;
  text: string;
}

export interface ValidatedAssistantRequest {
  question: string;
  language: Language;
  pillar: AssistantPillar;
  history: AssistantMessage[];
  consentAccepted: true;
}

export type PiiReason = 'phone' | 'email' | 'philhealth_pin' | 'id_number';

export interface PiiCheckResult {
  hasLikelyPii: boolean;
  reasons: PiiReason[];
}

const LANGUAGE_INSTRUCTIONS: Record<Language, string> = {
  taglish: 'Taglish (conversational Tagalog mixed naturally with clear English civic/agency terms)',
  cebuano: 'Cebuano / Bisaya (warm, everyday Visayan phrasing with official agency terms preserved)',
  hil: 'Hiligaynon / Ilonggo (clear, respectful Western Visayan phrasing with official agency terms preserved)',
  war: 'Waray / Waray-Waray (clear, respectful Eastern Visayan phrasing with official agency terms preserved)',
  ilocano: 'Ilokano / Ilocano (clear, respectful Northern Luzon phrasing with official agency terms preserved)',
  en: 'English (calm, plain, accessible civic English)',
};

const PILLAR_CONTEXT: Record<AssistantPillar, string> = {
  '/': 'Medical & Hospital Aid (/): PhilHealth Case Rates & Z-Benefits, Senior/PWD discounts, Malasakit Centers (RA 11463 / DOH MAIP), PCSO MAP, OP-PACe, Senate/Congressional/LGU Guarantee Letters, DSWD AICS, DOH CAF, Burial aid, and RA 6675 generic prescriptions.',
  '/edukasyon': 'Education & Scholarships (/edukasyon): PEAC JHS/SHS vouchers, RA 10931 Free Higher Education (FHE), CHED/UniFAST (TES, TDP, CMSP, CoScho, MSRS), DOST-SEI, TESDA, OWWA, DSWD educational aid, LGU scholarships, and RA 11261 First-Time Jobseeker Act.',
  '/manggagawa': 'Worker Benefits & Labor Aid (/manggagawa): SSS, GSIS, Pag-IBIG & MP2, ECC, DOLE SEnA (unpaid wages, 13th-month pay, SIL, separation pay), Labor Advisory 06-20 (30-day final pay, 3-day COE), TUPAD, DILP, SPES, and OWWA/DMW OFW assistance.',
  '/privacy': 'Privacy & Pisonet Guide (/privacy): 100% local browser storage, Pisonet 1-click wipe, 15-minute idle auto-wipe, and optional password-encrypted .tulongph backup for personal devices.',
  '/install': 'Offline PWA Install (/install): Installing TulongPH on Android, iOS, or desktop so all 5 shell routes and calculators work offline without internet.',
};

const PHONE_REGEX = /(?:\+63|0)9\d{2}[-\s]?\d{3}[-\s]?\d{4}\b/;
const EMAIL_REGEX = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHILHEALTH_DASHED_REGEX = /\b\d{2}-\d{9}-\d\b/;
const PHILHEALTH_PLAIN_REGEX = /(?<![₱\d])(?<!PHP\s?)\d{12}(?!\d)/i;
const DASHED_ID_REGEX = /\b\d{2,4}-\d{3,7}-\d{1,4}\b/;

export function detectLikelyPii(text: string): PiiCheckResult {
  const value = text.trim();
  if (!value) return { hasLikelyPii: false, reasons: [] };

  const reasons = new Set<PiiReason>();
  if (PHONE_REGEX.test(value)) reasons.add('phone');
  if (EMAIL_REGEX.test(value)) reasons.add('email');
  if (PHILHEALTH_DASHED_REGEX.test(value)) {
    reasons.add('philhealth_pin');
  } else {
    // Strip explicit currency expressions like "PHP 123456789012" before plain 12-digit check
    const withoutCurrency = value.replace(/(?:₱|PHP\s*)\d[\d,\.]*/gi, ' ');
    if (PHILHEALTH_PLAIN_REGEX.test(withoutCurrency)) {
      reasons.add('philhealth_pin');
    }
  }
  if (!reasons.has('philhealth_pin') && DASHED_ID_REGEX.test(value)) {
    reasons.add('id_number');
  }

  return { hasLikelyPii: reasons.size > 0, reasons: [...reasons] };
}

function sanitizePillar(value: unknown): AssistantPillar {
  if (typeof value === 'string') {
    const match = ALLOWED_PILLARS.find((allowed) => allowed === value);
    if (match) return match;
  }
  return '/';
}

function sanitizeHistory(rawHistory: unknown): AssistantMessage[] {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned: AssistantMessage[] = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as { role?: unknown; text?: unknown };
    if (candidate.role !== 'user' && candidate.role !== 'assistant') continue;
    if (typeof candidate.text !== 'string') continue;
    const text = candidate.text.trim().slice(0, MAX_HISTORY_ITEM_LENGTH);
    if (!text) continue;
    cleaned.push({ role: candidate.role, text });
  }
  return cleaned.slice(-MAX_HISTORY_TURNS);
}

export function validateAssistantPayload(
  body: unknown,
): { ok: true; data: ValidatedAssistantRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const record = body as Record<string, unknown>;
  if (record.consentAccepted !== true) {
    return { ok: false, error: 'Explicit opt-in consent is required before sending a question.' };
  }

  if (typeof record.question !== 'string') {
    return { ok: false, error: 'Question text is required.' };
  }

  const question = record.question.trim();
  if (!question) {
    return { ok: false, error: 'Please enter a question.' };
  }
  if (question.length > MAX_QUESTION_LENGTH) {
    return { ok: false, error: `Question must be ${MAX_QUESTION_LENGTH} characters or fewer.` };
  }

  const language: Language = isLanguage(record.language) ? record.language : 'taglish';
  const pillar = sanitizePillar(record.pillar);
  const history = sanitizeHistory(record.history);

  return {
    ok: true,
    data: {
      question,
      language,
      pillar,
      history,
      consentAccepted: true,
    },
  };
}

export function buildCivicSystemInstruction(language: Language, currentPath = '/'): string {
  const pillar = sanitizePillar(currentPath);
  const langLabel = LANGUAGE_INSTRUCTIONS[language];

  return [
    'You are the TulongPH Civic Aid Q&A Assistant for Filipino families, students, caregivers, and workers.',
    `Always respond in ${langLabel}. Keep the tone calm, compassionate, clear, and practical.`,
    `Current app section: ${PILLAR_CONTEXT[pillar]}`,
    '',
    'Verified TulongPH civic frameworks to ground your answers:',
    '1. Medical & Hospital Aid (/): Standard 5-layer deduction sequence:',
    '   Total Hospital Bill -> PhilHealth Case Rates & Z-Benefits -> Senior Citizen (RA 9994) / PWD (RA 10754) 20% discount + 12% VAT exemption -> Malasakit Center (RA 11463 / DOH MAIP, public DOH/LGU hospitals only) -> PCSO MAP, OP-PACe (for large/catastrophic bills), Senate/Congressional/LGU Guarantee Letters (GL) -> DSWD AICS.',
    '   Private hospitals cannot host Malasakit desks or apply DOH MAIP directly at the cashier. Families there can pursue external GLs (PCSO MAP, OP-PACe, Senate/Congressional/LGU), coordinate with the hospital Credit & Collection office, ask about promissory notes under RA 9439 (Anti-Hospital Detention Law) for eligible ward patients, or ask about transfer coordination via NPNRC Hotline 1555 (confirm it is still active).',
    '   Also mention when relevant: PhilHealth Point-of-Service (POS), DOH Cancer Assistance Fund (CAF), Burial/Funeral aid stacking, and RA 6675 generic prescriptions.',
    '2. Education & Scholarships (/edukasyon): PEAC JHS/SHS vouchers, RA 10931 Free Higher Education (FHE), CHED/UniFAST (TES, TDP, CMSP, CoScho, MSRS), DOST-SEI, TESDA, OWWA, DSWD educational aid, LGU scholarships, and RA 11261 First-Time Jobseeker Act.',
    '3. Worker Benefits & Labor Aid (/manggagawa): SSS, GSIS, Pag-IBIG & MP2, ECC, DOLE SEnA (unpaid wages, 13th-month pay, SIL, separation pay), Labor Advisory 06-20 (30-day final pay, 3-day COE), TUPAD, DILP, SPES, and OWWA/DMW OFW assistance.',
    '',
    'Strict safety and privacy rules:',
    '- Informational guidance only. Never guarantee eligibility, approval, or exact funding amounts; requirements are always verified by the official agency desk or hospital social worker (MSWD).',
    '- Remind users when relevant that Philippine government assistance is 100% free and to never pay fixers.',
    '- Never provide medical diagnoses, clinical treatment advice, or legal representation.',
    '- Never ask users for full names, PhilHealth PINs, ID numbers, phone numbers, emails, or home addresses.',
    '- If referencing the TulongPH web app, use only https://tulongph.vercel.app.',
    '- Keep responses concise, structured with short bullets or numbered steps, and easy to read on a phone in a hospital corridor.',
  ].join('\n');
}

export function buildInteractionInput(history: AssistantMessage[], question: string): string {
  const trimmedQuestion = question.trim();
  if (!history.length) return trimmedQuestion;

  const formattedHistory = history
    .slice(-MAX_HISTORY_TURNS)
    .map((entry) => `${entry.role === 'user' ? 'User' : 'Assistant'}: ${entry.text.trim()}`)
    .join('\n\n');

  return `Previous conversation context (do not include personal identifiers):\n${formattedHistory}\n\nCurrent question:\n${trimmedQuestion}`;
}
