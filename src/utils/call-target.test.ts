import { callTarget } from '@/utils/call-target';
import { describe, expect, test } from 'bun:test';

describe('callTarget', () => {
  const target = [{ weight: 1, ok: 1, ms: 100 }];

  test('passes a target through without retries or timeout', () => {
    expect(callTarget(target, 0, undefined)).toEqual({ classes: target, attempts: 1, failure: 0, waitRatio: 1 });
  });

  test('fails the slow tail of answers and stops waiting for it', () => {
    const late = Math.exp(-2);
    const { classes, waitRatio } = callTarget(target, 0, 200);
    expect(classes[0]?.ok).toBeCloseTo(1 - late);
    expect(classes[0]?.ms).toBeCloseTo(100 * (1 - late));
    expect(waitRatio).toBeCloseTo(1 - late);
  });

  test('retries what timed out', () => {
    const late = Math.exp(-1);
    const { classes, attempts } = callTarget(target, 1, 100);
    expect(attempts).toBeCloseTo(1 + late);
    expect(classes[0]?.ok).toBeCloseTo(1 - late ** 2);
  });
});
