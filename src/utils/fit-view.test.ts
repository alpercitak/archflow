import { MIN_ZOOM } from '@/stores/canvas/constants';
import type { DiagramNode } from '@/types';
import { fitView } from '@/utils/fit-view';
import { describe, expect, test } from 'bun:test';

const node = (id: number, x: number, y: number): DiagramNode => ({
  id,
  type: 'service',
  label: '',
  meta: '',
  tag: '',
  x,
  y,
});
const sizes = new Map([
  [1, { width: 100, height: 50 }],
  [2, { width: 100, height: 50 }],
]);
const canvas = { width: 500, height: 400 };

describe('fitView', () => {
  test('shrinks a wide diagram to fit and centres it', () => {
    const view = fitView([node(1, -500, 0), node(2, 772, 0)], sizes, canvas);
    expect(view?.zoom).toBeCloseTo((500 - 64) / 1372);
    expect((view?.panX ?? 0) + -500 * (view?.zoom ?? 0)).toBeCloseTo(32);
  });

  test('centres a small diagram without zooming past 100%', () => {
    expect(fitView([node(1, 1000, 1000)], sizes, canvas)).toEqual({ zoom: 1, panX: -800, panY: -825 });
  });

  test('stops at the minimum zoom', () => {
    expect(fitView([node(1, 0, 0), node(2, 100_000, 0)], sizes, canvas)?.zoom).toBe(MIN_ZOOM);
  });

  test('does nothing without nodes or a measured canvas', () => {
    expect(fitView([], sizes, canvas)).toBeNull();
    expect(fitView([node(1, 0, 0)], sizes, { width: 0, height: 0 })).toBeNull();
  });
});
