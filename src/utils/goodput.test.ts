import { goodput } from '@/utils/goodput';
import { describe, expect, test } from 'bun:test';

describe('goodput', () => {
  test('completes everything up to capacity', () => {
    expect(goodput(200, 300)).toBe(200);
    expect(goodput(300, 300)).toBe(300);
  });

  test('falls below capacity as the overload grows, down to nothing', () => {
    expect(goodput(600, 300)).toBeCloseTo(225);
    expect(goodput(1500, 300)).toBe(0);
    expect(goodput(3000, 300)).toBe(0);
  });

  test('handles a node without capacity', () => {
    expect(goodput(100, 0)).toBe(0);
    expect(goodput(0, 0)).toBe(0);
  });
});
