import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import {
  assistantGuard,
  getHashedClientKey,
  isAllowedRequestOrigin,
  isAssistantEnabled,
  MAX_BODY_BYTES,
  MAX_OUTPUT_TOKENS,
  resolveSafeAssistantModel,
} from '@/lib/assistantGuard';
import {
  buildCivicSystemInstruction,
  buildInteractionInput,
  detectPromptInjection,
  validateAssistantPayload,
} from '@/lib/civicAssistantPrompt';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const JSON_SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function getApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  return key && key.trim().length > 0 ? key.trim() : undefined;
}

export async function GET() {
  const enabled = isAssistantEnabled();
  const configured = enabled && Boolean(getApiKey());
  return NextResponse.json(
    {
      configured,
      enabled,
      model: resolveSafeAssistantModel(process.env.GEMINI_MODEL),
    },
    { headers: JSON_SECURITY_HEADERS },
  );
}

export async function POST(request: Request) {
  if (!isAssistantEnabled()) {
    return NextResponse.json(
      {
        error: 'disabled',
        message: 'The online Q&A assistant is temporarily paused. Offline calculators remain available.',
      },
      { status: 503, headers: JSON_SECURITY_HEADERS },
    );
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'not_configured',
        message: 'GEMINI_API_KEY is not configured on this server.',
      },
      { status: 503, headers: JSON_SECURITY_HEADERS },
    );
  }

  if (!isAllowedRequestOrigin(request)) {
    return NextResponse.json(
      {
        error: 'forbidden_origin',
        message: 'Cross-origin requests are not allowed.',
      },
      { status: 403, headers: JSON_SECURITY_HEADERS },
    );
  }

  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'payload_too_large', message: 'Request payload is too large.' },
        { status: 413, headers: JSON_SECURITY_HEADERS },
      );
    }
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return NextResponse.json(
      { error: 'invalid_body', message: 'Unable to read request body.' },
      { status: 400, headers: JSON_SECURITY_HEADERS },
    );
  }

  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: 'payload_too_large', message: 'Request payload is too large.' },
      { status: 413, headers: JSON_SECURITY_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: 'invalid_json', message: 'Invalid JSON request body.' },
      { status: 400, headers: JSON_SECURITY_HEADERS },
    );
  }

  const validation = validateAssistantPayload(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: 'invalid_request', message: validation.error },
      { status: 400, headers: JSON_SECURITY_HEADERS },
    );
  }

  const { question, language, pillar, history } = validation.data;

  // Reject clear prompt-injection attempts before consuming any Gemini tokens.
  const questionCheck = detectPromptInjection(question);
  const historyBlocked = history.some((entry) => entry.role === 'user' && detectPromptInjection(entry.text).isInjection);
  if (questionCheck.isInjection || historyBlocked) {
    return NextResponse.json(
      {
        error: 'prompt_blocked',
        message: 'This assistant only answers questions about Philippine medical, education, and worker assistance.',
      },
      { status: 400, headers: JSON_SECURITY_HEADERS },
    );
  }

  const systemInstruction = buildCivicSystemInstruction(language, pillar);
  const interactionInput = buildInteractionInput(history, question);
  const estimatedInputTokens = Math.ceil((systemInstruction.length + interactionInput.length) / 4);
  const clientKey = getHashedClientKey(request.headers);

  const guardResult = assistantGuard.acquire(clientKey, estimatedInputTokens, MAX_OUTPUT_TOKENS);
  if (!guardResult.allowed) {
    const message =
      guardResult.reason === 'budget_exhausted'
        ? 'Daily Q&A capacity has been reached. All offline calculators and guides remain available.'
        : guardResult.reason === 'concurrent_limit'
          ? 'Please wait for your current answer to finish before sending another question.'
          : 'Too many questions sent in a short time. Please wait a moment and try again.';
    return NextResponse.json(
      {
        error: guardResult.reason,
        retryAfterSeconds: guardResult.retryAfterSeconds,
        message,
      },
      {
        status: 429,
        headers: {
          ...JSON_SECURITY_HEADERS,
          'Retry-After': String(guardResult.retryAfterSeconds),
        },
      },
    );
  }

  const encoder = new TextEncoder();
  const model = resolveSafeAssistantModel(process.env.GEMINI_MODEL);

  const stream = new ReadableStream({
    async start(controller) {
      let emittedChars = 0;
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 25_000 } });
        const interactionStream = await ai.interactions.create({
          model,
          input: interactionInput,
          system_instruction: systemInstruction,
          store: false,
          stream: true,
          generation_config: {
            max_output_tokens: MAX_OUTPUT_TOKENS,
            temperature: 0.3,
          },
        });

        let emittedText = false;
        for await (const event of interactionStream) {
          if (request.signal.aborted) break;
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            emittedText = true;
            emittedChars += event.delta.text.length;
            sendEvent({ type: 'delta', text: event.delta.text });
          }
        }

        if (!request.signal.aborted) {
          if (!emittedText) {
            sendEvent({
              type: 'error',
              message: 'No response was returned by Gemini. Please try again.',
            });
          } else {
            sendEvent({ type: 'done' });
          }
        }
      } catch {
        if (!request.signal.aborted) {
          sendEvent({
            type: 'error',
            message: 'Unable to reach Gemini right now. Please try again or use the offline calculators.',
          });
        }
      } finally {
        guardResult.release(emittedChars);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
