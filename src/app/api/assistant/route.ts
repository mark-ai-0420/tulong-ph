import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import {
  ASSISTANT_MODEL,
  buildCivicSystemInstruction,
  buildInteractionInput,
  validateAssistantPayload,
} from '@/lib/civicAssistantPrompt';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  return key && key.trim().length > 0 ? key.trim() : undefined;
}

function getModel(): string {
  const override = process.env.GEMINI_MODEL?.trim();
  return override && override.length > 0 ? override : ASSISTANT_MODEL;
}

export async function GET() {
  return NextResponse.json(
    {
      configured: Boolean(getApiKey()),
      model: getModel(),
    },
    {
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}

export async function POST(request: Request) {
  const apiKey = getApiKey();
  if (!apiKey) {
    return NextResponse.json(
      {
        error: 'not_configured',
        message: 'GEMINI_API_KEY is not configured on this server.',
      },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'invalid_json', message: 'Invalid JSON request body.' },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const validation = validateAssistantPayload(body);
  if (!validation.ok) {
    return NextResponse.json(
      { error: 'invalid_request', message: validation.error },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const { question, language, pillar, history } = validation.data;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        const ai = new GoogleGenAI({ apiKey, httpOptions: { timeout: 25_000 } });
        const interactionStream = await ai.interactions.create({
          model: getModel(),
          input: buildInteractionInput(history, question),
          system_instruction: buildCivicSystemInstruction(language, pillar),
          store: false,
          stream: true,
          generation_config: {
            max_output_tokens: 1400,
            temperature: 0.3,
          },
        });

        let emittedText = false;
        for await (const event of interactionStream) {
          if (request.signal.aborted) break;
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            emittedText = true;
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
