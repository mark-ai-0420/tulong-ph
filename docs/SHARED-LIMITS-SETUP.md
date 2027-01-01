# Shared limits for the TulongPH assistant

By default, each server instance enforces its own limits for `/api/assistant`. The optional Upstash Redis store lets all instances share the same per-client minute and hour windows, active stream limit and UTC daily budgets.

## Why Upstash Redis

Upstash REST works with server-side `fetch` and needs no SDK or schema migration. A Supabase implementation would require a database schema, transactional functions and a migration to manage the same counters and expiry rules. Redis provides sorted sets, key expiry and atomic Lua execution in one service.

Use a **single-shard** Redis database. The admission script derives the daily key inside `EVAL` from Redis `TIME` so that every instance agrees on the UTC day, including requests near midnight. The script checks the daily budget, active leases, minute window and hour window in that order. It reserves the estimated input and maximum output tokens in the same operation as admission.

For planning, use the supplied free-tier allowance of **500,000 commands per month and 256 MB**. Confirm current limits with Upstash before activation. Each admitted request sends two REST commands, one `EVAL` for admission and one for release. A limit denial uses one command. Requests rejected before admission use zero. At the default 500 daily admissions, a 31-day month would use up to 31,000 admission and release calls plus denials. Check provider metering for commands inside Lua and monitor traffic from repeated denials.

## Activation requires Mark's approval

1. After Mark approves, create one Upstash Redis database on the free plan through Vercel Marketplace or the Upstash console.
2. In the TulongPH Vercel project, set these server-only environment variables for **Production**. Use the same database and salt across all instances.

   | Variable | Value |
   | --- | --- |
   | `UPSTASH_REDIS_REST_URL` | HTTPS REST endpoint from the database |
   | `UPSTASH_REDIS_REST_TOKEN` | REST token with read, write and script permissions |
   | `ASSISTANT_LIMIT_SALT` | A private, randomly generated secret of at least 16 characters after trimming |

   The Marketplace aliases `KV_REST_API_URL` and `KV_REST_API_TOKEN` also work. Each nonempty Upstash value takes precedence over its alias. Keep credentials and salt out of source control and client bundles.

3. Update the privacy notice to explain that the assistant uses short-lived salted hashes of client IP addresses to enforce limits.
4. Redeploy Production. The shared counters start fresh on first use. Check the assistant at https://tulongph.vercel.app and monitor Redis usage and HTTP 503 responses.

## Stored data and expiry

The server computes `<key>` as the first 24 hexadecimal characters of HMAC-SHA256 using the private salt and the client IP. Redis receives the identifier, random request IDs, times and counters. Raw IP addresses, questions, conversation history and applicant records stay out of the limit store.

| Redis key | Values | Expiry |
| --- | --- | --- |
| `tulongph:assistant:client:<key>:ts` | Sorted set of random request IDs scored by admission time in milliseconds | 3,660 seconds after the latest admission. Entries at least one hour old are pruned during checks. |
| `tulongph:assistant:client:<key>:leases` | Sorted set of random lease IDs scored by expiry time in milliseconds | 240 seconds after the latest admission. Each lease expires after 120 seconds and release removes it early. |
| `tulongph:assistant:pending:<dayIndex>` | Hash whose fields are the random request IDs admitted that UTC day and not yet released. It lets a release reconcile tokens exactly once, even if the 120 second concurrency lease already expired. | One hour after the next UTC midnight |
| `tulongph:assistant:day:<dayIndex>` | Hash with global `requests` and `tokens`. The day index is the number of whole UTC days since the Unix epoch. | One hour after the next UTC midnight |

Release removes the lease and the pending marker. The pending marker, not the lease, decides whether this is the first release, so a release that arrives after the lease expired still reconciles tokens. On the same UTC day it replaces the reserved output with the emitted character count divided by four, rounded up. A failed release leaves the reservation counted. The lease expires automatically. A release after midnight leaves the new day's counters untouched.

## Failure and deactivation

With all five variables absent, the assistant uses the in-memory guard. Setting any of them requires a complete configuration. A missing URL, missing token, non-HTTPS endpoint or short salt blocks admission. A Redis timeout (two seconds), connection failure, HTTP error or invalid response also blocks admission. The route returns HTTP 503 with `limits_unavailable` and `Retry-After: 30`. Existing limit denials return HTTP 429 with their own retry intervals. Offline tools remain available.

To turn shared limits off, remove all three Production variables and both Marketplace aliases, then redeploy. Each instance resumes counting locally. Existing Redis keys expire on schedule.
