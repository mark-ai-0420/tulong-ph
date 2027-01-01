import { createHmac, randomUUID } from 'node:crypto';
import {
  assistantGuard,
  extractClientIp,
  getDefaultGuardConfig,
  MAX_OUTPUT_TOKENS,
  type AssistantGuardConfig,
  type GuardDenyReason,
} from './assistantGuard.ts';

export type LimitDenyReason = GuardDenyReason | 'store_unavailable';
export type LimitAcquireResult =
  | { allowed: true; release: (actualOutputChars?: number) => void | Promise<void> }
  | { allowed: false; reason: LimitDenyReason; retryAfterSeconds: number };

export interface LimitStore {
  acquire(clientKey: string, estimatedInputTokens: number, reservedOutputTokens?: number): Promise<LimitAcquireResult>;
}

type SharedLimitConfig =
  | { mode: 'memory' }
  | { mode: 'misconfigured' }
  | { mode: 'upstash'; url: string; token: string; salt: string };

export function resolveSharedLimitConfig(env: NodeJS.ProcessEnv = process.env): SharedLimitConfig {
  const { UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, KV_REST_API_URL, KV_REST_API_TOKEN, ASSISTANT_LIMIT_SALT } = env;
  if ([UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, KV_REST_API_URL, KV_REST_API_TOKEN, ASSISTANT_LIMIT_SALT]
    .every(value => value === undefined)) {
    return { mode: 'memory' };
  }

  const url = UPSTASH_REDIS_REST_URL?.trim() || KV_REST_API_URL?.trim();
  const token = UPSTASH_REDIS_REST_TOKEN?.trim() || KV_REST_API_TOKEN?.trim();
  const salt = ASSISTANT_LIMIT_SALT?.trim();
  if (!url || !token || !salt || salt.length < 16 || !url.startsWith('https://')) {
    return { mode: 'misconfigured' };
  }
  return { mode: 'upstash', url, token, salt };
}

export function getHmacClientKey(headers: Headers, salt: string): string {
  return createHmac('sha256', salt).update(extractClientIp(headers)).digest('hex').slice(0, 24);
}

export class MemoryLimitStore implements LimitStore {
  private readonly guard;

  constructor(guard = assistantGuard) {
    this.guard = guard;
  }

  async acquire(clientKey: string, estimatedInputTokens: number, reservedOutputTokens = MAX_OUTPUT_TOKENS) {
    return this.guard.acquire(clientKey, estimatedInputTokens, reservedOutputTokens);
  }
}

const PREFIX = 'tulongph:assistant:';

// The day key must be derived inside EVAL so admission cannot race UTC midnight.
export const UPSTASH_ACQUIRE_LUA = `
local timestamps, leases = KEYS[1], KEYS[2]
local prefix, leaseId = ARGV[1], ARGV[2]
local reserved = tonumber(ARGV[3])
local rpm, rph, concurrency = tonumber(ARGV[4]), tonumber(ARGV[5]), tonumber(ARGV[6])
local requestLimit, tokenBudget = tonumber(ARGV[7]), tonumber(ARGV[8])
local clock = redis.call('TIME')
local nowSec = tonumber(clock[1])
local nowMs = nowSec * 1000 + math.floor(tonumber(clock[2]) / 1000)
local dayIndex = math.floor(nowSec / 86400)
local untilMidnight = (dayIndex + 1) * 86400 - nowSec
local day = prefix .. 'day:' .. dayIndex

local counters = redis.call('HMGET', day, 'requests', 'tokens')
local requests = tonumber(counters[1] or 0)
local tokens = tonumber(counters[2] or 0)
if requests >= requestLimit or tokens + reserved > tokenBudget then
  return {'budget_exhausted', untilMidnight}
end

redis.call('ZREMRANGEBYSCORE', leases, '-inf', nowMs)
if redis.call('ZCARD', leases) >= concurrency then
  return {'concurrent_limit', 5}
end

redis.call('ZREMRANGEBYSCORE', timestamps, '-inf', nowMs - 3600000)
local function checkWindow(windowMs, limit)
  local cutoff = '(' .. (nowMs - windowMs)
  if redis.call('ZCOUNT', timestamps, cutoff, '+inf') >= limit then
    local oldest = redis.call('ZRANGEBYSCORE', timestamps, cutoff, '+inf', 'WITHSCORES', 'LIMIT', 0, 1)
    return math.max(1, math.ceil((tonumber(oldest[2]) + windowMs - nowMs) / 1000))
  end
end
local retry = checkWindow(60000, rpm) or checkWindow(3600000, rph)
if retry then return {'rate_limited', retry} end

-- A unique member preserves simultaneous requests with identical timestamps.
redis.call('ZADD', timestamps, nowMs, leaseId)
redis.call('EXPIRE', timestamps, 3660)
redis.call('ZADD', leases, nowMs + 120000, leaseId)
redis.call('EXPIRE', leases, 240)
redis.call('HINCRBY', day, 'requests', 1)
redis.call('HINCRBY', day, 'tokens', reserved)
redis.call('EXPIRE', day, untilMidnight + 3600)
-- Pending marker lets release reconcile tokens once even after the 60s lease expired.
local pending = prefix .. 'pending:' .. dayIndex
redis.call('HSET', pending, leaseId, 1)
redis.call('EXPIRE', pending, untilMidnight + 3600)
return {'allowed', dayIndex}
`;

export const UPSTASH_RELEASE_LUA = `
local clock = redis.call('TIME')
local nowSec = tonumber(clock[1])
local nowMs = nowSec * 1000 + math.floor(tonumber(clock[2]) / 1000)
redis.call('ZREM', KEYS[1], ARGV[2])
local pending = ARGV[1] .. 'pending:' .. ARGV[3]
if redis.call('HDEL', pending, ARGV[2]) ~= 1 then return 0 end
local dayIndex = math.floor(nowSec / 86400)
if dayIndex ~= tonumber(ARGV[3]) then return 0 end
local day = ARGV[1] .. 'day:' .. dayIndex
local tokens = tonumber(redis.call('HGET', day, 'tokens'))
local actual = math.ceil(tonumber(ARGV[5]) / 4)
redis.call('HSET', day, 'tokens', math.max(0, tokens - tonumber(ARGV[4]) + actual))
return 1
`;

// Upstash returns Redis integers as JSON numbers; accept digit strings defensively.
function toNonNegativeInteger(value: unknown): number | null {
  const parsed = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof parsed === 'number' && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function unavailable(): LimitAcquireResult {
  return { allowed: false, reason: 'store_unavailable', retryAfterSeconds: 30 };
}

export class UpstashLimitStore implements LimitStore {
  private readonly connection: { url: string; token: string };
  private readonly limits: AssistantGuardConfig;
  private readonly timeoutMs: number;

  constructor(
    connection: { url: string; token: string },
    limits: AssistantGuardConfig = getDefaultGuardConfig(),
    timeoutMs = 2000,
  ) {
    this.connection = connection;
    this.limits = limits;
    this.timeoutMs = timeoutMs;
  }

  private async evalScript(script: string, keys: string[], args: (string | number)[]): Promise<unknown> {
    const response = await fetch(this.connection.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.connection.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(['EVAL', script, keys.length, ...keys, ...args]),
      signal: AbortSignal.timeout(this.timeoutMs),
      cache: 'no-store',
      redirect: 'error',
    });
    if (!response.ok) throw new Error('Limit store request failed');
    const payload = await response.json();
    if ('error' in payload) throw new Error('Limit store command failed');
    return payload.result;
  }

  async acquire(clientKey: string, estimatedInputTokens: number, reservedOutputTokens = MAX_OUTPUT_TOKENS): Promise<LimitAcquireResult> {
    const client = `${PREFIX}client:${clientKey}`;
    const leases = `${client}:leases`;
    const leaseId = randomUUID();
    const output = Math.max(0, Math.ceil(reservedOutputTokens));
    const reserved = Math.max(0, Math.ceil(estimatedInputTokens)) + output;
    const { rpmLimit, rphLimit, maxConcurrentPerIp, dailyRequestLimit, dailyTokenBudget } = this.limits;
    try {
      const result = await this.evalScript(UPSTASH_ACQUIRE_LUA, [`${client}:ts`, leases], [
        PREFIX, leaseId, reserved, rpmLimit, rphLimit, maxConcurrentPerIp, dailyRequestLimit, dailyTokenBudget,
      ]);
      if (!Array.isArray(result) || result.length !== 2) return unavailable();
      const [reason, rawValue] = result;
      const value = toNonNegativeInteger(rawValue);
      if (value === null) return unavailable();
      if (reason === 'allowed') {
        return {
          allowed: true,
          release: async (actualOutputChars = 0) => {
            // A failed release leaves the reservation counted and the lease expires.
            await this.evalScript(UPSTASH_RELEASE_LUA, [leases], [
              PREFIX, leaseId, value, output, Math.max(0, actualOutputChars),
            ]).catch(() => {});
          },
        };
      }
      if (value > 0 && (reason === 'budget_exhausted' || reason === 'concurrent_limit' || reason === 'rate_limited')) {
        return { allowed: false, reason, retryAfterSeconds: value };
      }
    } catch {
      return unavailable();
    }
    return unavailable();
  }
}

export function createLimitStore(config: SharedLimitConfig): LimitStore {
  if (config.mode === 'memory') return new MemoryLimitStore();
  if (config.mode === 'upstash') return new UpstashLimitStore(config);
  return { acquire: async () => unavailable() };
}

const denialMessages: Record<LimitDenyReason, string> = {
  budget_exhausted: 'Daily Q&A capacity has been reached. All offline calculators and guides remain available.',
  concurrent_limit: 'Please wait for your current answer to finish before sending another question.',
  rate_limited: 'Too many questions sent in a short time. Please wait a moment and try again.',
  store_unavailable: 'The online Q&A assistant is temporarily unavailable. Please try again or use the offline calculators.',
};

export function buildLimitDeniedPayload({ reason, retryAfterSeconds }: Extract<LimitAcquireResult, { allowed: false }>) {
  const unavailable = reason === 'store_unavailable';
  return {
    status: unavailable ? 503 : 429,
    body: {
      error: unavailable ? 'limits_unavailable' : reason,
      retryAfterSeconds,
      message: denialMessages[reason],
    },
  };
}
