import type { RequestClass } from '@/types';
import { expectedAttempts } from '@/utils/expected-attempts';

/**
 * What a caller sees of a target through a connection with these retries and timeout. Response times vary around the
 * mean as they do in a single queue (exponentially), so an attempt misses the timeout with probability
 * exp(-timeout / mean) and lasts mean * (1 - that) on average. A circuit breaker lets only the allowed share of
 * requests through; the rest fail at once.
 */
export const callTarget = (target: Array<RequestClass>, retries: number, timeoutMs: number | undefined, allow = 1) => {
  let failure = 0;
  let attempts = 0;
  let fullMs = 0;
  let waitedMs = 0;
  const classes = target.map(({ weight, ok, ms }): RequestClass => {
    const late = timeoutMs !== undefined && ms > 0 ? Math.exp(-timeoutMs / ms) : 0;
    const attemptOk = ok * (1 - late);
    const waited = ms * (1 - late);
    const tries = expectedAttempts(1 - attemptOk, retries);
    failure += weight * (1 - attemptOk);
    attempts += weight * tries;
    fullMs += weight * ms;
    waitedMs += weight * waited;
    // The request is lost only if every attempt fails.
    return { weight, ok: 1 - (1 - attemptOk) ** (retries + 1), ms: waited * tries };
  });
  // waitRatio: how much of an answer's time the caller actually spends waiting for one attempt.
  return {
    classes:
      allow === 1
        ? classes
        : classes.flatMap((c) => [
            { ...c, weight: c.weight * allow },
            { weight: c.weight * (1 - allow), ok: 0, ms: 0 },
          ]),
    // Per request let through.
    attempts,
    failure,
    waitRatio: allow * (fullMs > 0 ? waitedMs / fullMs : 1),
  };
};
