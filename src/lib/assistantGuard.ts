import { createHash, randomBytes } from 'node:crypto';

export const APPROVED_ASSISTANT_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-helium',
] as const;

export const DEFAULT_ASSISTANT_MODEL = 'gemini-3.5-flash-lite';
export const MAX_BODY_BYTES = 16_384;
export const MAX_OUTPUT_TOKENS = 1100;

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

export interface AssistantGuardConfig {
  rpmLimit: number;
  rphLimit: number;
  maxConcurrentPerIp: number;
  dailyRequestLimit: number;
  dailyTokenBudget: number;
  maxTrackedClients: number;
}

export type GuardDenyReason = 'rate_limited' | 'concurrent_limit' | 'budget_exhausted';

export type GuardAcquireResult =
  | { allowed: true; release: (actualOutputChars?: number) => void }
  | { allowed: false; reason: GuardDenyReason; retryAfterSeconds: number };

interface ClientState {
  timestamps: number[];
  active: number;
  lastSeen: number;
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function resolveSafeAssistantModel(envValue?: string): string {
  const candidate = envValue?.trim();
  if (candidate && APPROVED_ASSISTANT_MODELS.includes(candidate as (typeof APPROVED_ASSISTANT_MODELS)[number])) {
    return candidate;
  }
  return DEFAULT_ASSISTANT_MODEL;
}

export function isAssistantEnabled(envValue: string | undefined = process.env.ASSISTANT_ENABLED): boolean {
  if (!envValue) return true;
  const normalized = envValue.trim().toLowerCase();
  return normalized !== 'false' && normalized !== '0';
}

export function isAllowedRequestOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get('sec-fetch-site')?.toLowerCase();
  if (secFetchSite === 'cross-site') return false;

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');
  const rawSource = originHeader || refererHeader;

  // Allow non-browser / same-origin calls that omit Origin/Referer when not flagged cross-site.
  if (!rawSource) return true;

  let sourceUrl: URL;
  try {
    sourceUrl = new URL(rawSource);
  } catch {
    return false;
  }

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const hostHeader = forwardedHost || request.headers.get('host')?.trim();
  if (hostHeader && sourceUrl.host.toLowerCase() === hostHeader.toLowerCase()) {
    return true;
  }

  // Allow same-host localhost/loopback during local development and testing.
  if (process.env.NODE_ENV !== 'production') {
    const hostname = sourceUrl.hostname.toLowerCase();
    if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
      return true;
    }
  }

  return false;
}

function getProcessSalt(): string {
  const globalStore = globalThis as typeof globalThis & { __tulongphAssistantSalt?: string };
  if (!globalStore.__tulongphAssistantSalt) {
    globalStore.__tulongphAssistantSalt = randomBytes(16).toString('hex');
  }
  return globalStore.__tulongphAssistantSalt;
}

export function extractClientIp(headers: Headers): string {
  return (
    headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('cf-connecting-ip')?.trim() ||
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip')?.trim() ||
    'local'
  );
}

export function getHashedClientKey(headers: Headers): string {
  const rawIp = extractClientIp(headers);
  return createHash('sha256')
    .update(`${getProcessSalt()}:${rawIp}`)
    .digest('hex')
    .slice(0, 24);
}

function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function secondsUntilNextUtcDay(nowMs: number): number {
  const date = new Date(nowMs);
  const nextMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  return Math.max(1, Math.ceil((nextMidnight - nowMs) / 1000));
}

export function getDefaultGuardConfig(): AssistantGuardConfig {
  return {
    rpmLimit: parsePositiveInt(process.env.ASSISTANT_RPM_LIMIT, 6),
    rphLimit: parsePositiveInt(process.env.ASSISTANT_RPH_LIMIT, 30),
    maxConcurrentPerIp: 1,
    dailyRequestLimit: parsePositiveInt(process.env.ASSISTANT_DAILY_REQUEST_LIMIT, 500),
    dailyTokenBudget: parsePositiveInt(process.env.ASSISTANT_DAILY_TOKEN_BUDGET, 500_000),
    maxTrackedClients: 2000,
  };
}

export function createAssistantGuard(
  overrides?: Partial<AssistantGuardConfig>,
  clock: () => number = Date.now,
) {
  const config: AssistantGuardConfig = {
    ...getDefaultGuardConfig(),
    ...overrides,
  };

  const clients = new Map<string, ClientState>();
  let currentDay = utcDayKey(clock());
  let dailyRequests = 0;
  let dailyTokens = 0;

  function rolloverIfNeeded(nowMs: number) {
    const day = utcDayKey(nowMs);
    if (day > currentDay) {
      currentDay = day;
      dailyRequests = 0;
      dailyTokens = 0;
    }
  }

  function evictOldestIfNeeded() {
    while (clients.size >= config.maxTrackedClients) {
      let oldestKey: string | undefined;
      let oldestSeen = Number.POSITIVE_INFINITY;
      for (const [key, state] of clients.entries()) {
        if (state.active === 0 && state.lastSeen < oldestSeen) {
          oldestSeen = state.lastSeen;
          oldestKey = key;
        }
      }
      if (!oldestKey) {
        oldestKey = clients.keys().next().value;
      }
      if (!oldestKey) break;
      clients.delete(oldestKey);
    }
  }

  return {
    acquire(
      clientKey: string,
      estimatedInputTokens: number,
      reservedOutputTokens: number = MAX_OUTPUT_TOKENS,
      nowMs: number = clock(),
    ): GuardAcquireResult {
      rolloverIfNeeded(nowMs);

      const safeEstimatedInput = Math.max(0, Math.ceil(estimatedInputTokens));
      const safeReservedOutput = Math.max(0, Math.ceil(reservedOutputTokens));
      const totalReserved = safeEstimatedInput + safeReservedOutput;
      if (dailyRequests >= config.dailyRequestLimit || dailyTokens + totalReserved > config.dailyTokenBudget) {
        return {
          allowed: false,
          reason: 'budget_exhausted',
          retryAfterSeconds: secondsUntilNextUtcDay(nowMs),
        };
      }

      let state = clients.get(clientKey);
      if (!state) {
        evictOldestIfNeeded();
        state = { timestamps: [], active: 0, lastSeen: nowMs };
        clients.set(clientKey, state);
      }

      // Prune timestamps older than 1 hour.
      state.timestamps = state.timestamps.filter((ts) => nowMs - ts < HOUR_MS);
      state.lastSeen = nowMs;

      if (state.active >= config.maxConcurrentPerIp) {
        return {
          allowed: false,
          reason: 'concurrent_limit',
          retryAfterSeconds: 5,
        };
      }

      const lastMinute = state.timestamps.filter((ts) => nowMs - ts < MINUTE_MS);
      if (lastMinute.length >= config.rpmLimit) {
        const oldestInMinute = lastMinute[0];
        const retryAfterSeconds = Math.max(1, Math.ceil((MINUTE_MS - (nowMs - oldestInMinute)) / 1000));
        return {
          allowed: false,
          reason: 'rate_limited',
          retryAfterSeconds,
        };
      }

      if (state.timestamps.length >= config.rphLimit) {
        const oldestInHour = state.timestamps[0];
        const retryAfterSeconds = Math.max(1, Math.ceil((HOUR_MS - (nowMs - oldestInHour)) / 1000));
        return {
          allowed: false,
          reason: 'rate_limited',
          retryAfterSeconds,
        };
      }

      const acquiredDay = currentDay;
      state.timestamps.push(nowMs);
      state.active += 1;
      dailyRequests += 1;
      dailyTokens += totalReserved;

      let released = false;
      return {
        allowed: true,
        release(actualOutputChars = 0, releaseNowMs: number = clock()) {
          if (released) return;
          released = true;
          const current = clients.get(clientKey);
          if (current) {
            current.active = Math.max(0, current.active - 1);
            current.lastSeen = Math.max(current.lastSeen, releaseNowMs);
          }
          rolloverIfNeeded(releaseNowMs);
          if (currentDay === acquiredDay) {
            const actualOutputTokens = actualOutputChars > 0 ? Math.ceil(actualOutputChars / 4) : 0;
            dailyTokens = Math.max(0, dailyTokens - safeReservedOutput + actualOutputTokens);
          }
        },
      };
    },
    getSnapshot(nowMs: number = clock()) {
      rolloverIfNeeded(nowMs);
      return {
        day: currentDay,
        dailyRequests,
        dailyTokens,
        trackedClients: clients.size,
      };
    },
  };
}

const globalGuardStore = globalThis as typeof globalThis & {
  __tulongphAssistantGuard?: ReturnType<typeof createAssistantGuard>;
};

export const assistantGuard =
  globalGuardStore.__tulongphAssistantGuard ?? (globalGuardStore.__tulongphAssistantGuard = createAssistantGuard());
