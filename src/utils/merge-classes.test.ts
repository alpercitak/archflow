import { MAX_REQUEST_CLASSES } from '@/stores/simulation/constants';
import { mergeClasses } from '@/utils/merge-classes';
import { describe, expect, test } from 'bun:test';

const mean = (classes: ReturnType<typeof mergeClasses>) => classes.reduce((sum, c) => sum + c.weight * c.ok, 0);

describe('mergeClasses', () => {
  test('joins classes that always succeed and drops empty ones', () => {
    const merged = mergeClasses([
      { weight: 0.8, ok: 1, ms: 0 },
      { weight: 0, ok: 0.5, ms: 0 },
      { weight: 0.2, ok: 1, ms: 0 },
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.weight).toBeCloseTo(1);
  });

  test('limits the number of classes without changing the success rate', () => {
    const classes = Array.from({ length: 20 }, (_, i) => ({ weight: 0.05, ok: i / 20, ms: 0 }));
    const merged = mergeClasses(classes);
    expect(merged).toHaveLength(MAX_REQUEST_CLASSES);
    expect(mean(merged)).toBeCloseTo(mean(classes));
  });

  test('keeps fast and slow requests apart', () => {
    const merged = mergeClasses([
      { weight: 0.8, ok: 1, ms: 2 },
      { weight: 0.2, ok: 1, ms: 500 },
    ]);
    expect(merged).toHaveLength(2);
  });
});
