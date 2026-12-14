import { expectedSlowest } from '@/utils/expected-slowest';
import { describe, expect, test } from 'bun:test';

describe('expectedSlowest', () => {
  test('is the maximum when every call is made', () => {
    expect(
      expectedSlowest([
        { p: 1, ms: 5 },
        { p: 1, ms: 20 },
      ]),
    ).toBe(20);
  });

  test('weights optional calls by how often they are the slowest', () => {
    expect(
      expectedSlowest([
        { p: 1, ms: 2 },
        { p: 0.25, ms: 10 },
      ]),
    ).toBe(4);
  });
});
