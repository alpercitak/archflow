import { expectedAttempts } from '@/utils/expected-attempts';
import { describe, expect, test } from 'bun:test';

describe('expectedAttempts', () => {
  test('sends once without retries or failures', () => {
    expect(expectedAttempts(0.5, 0)).toBe(1);
    expect(expectedAttempts(0, 3)).toBe(1);
  });

  test('uses every attempt against a certain failure', () => {
    expect(expectedAttempts(1, 3)).toBe(4);
  });

  test('retries only the failed share', () => {
    expect(expectedAttempts(0.5, 2)).toBe(1.75);
  });
});
