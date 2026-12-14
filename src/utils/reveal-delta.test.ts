import { describe, expect, test } from 'bun:test';
import { revealDelta } from './reveal-delta';

const view = { left: 100, top: 0, right: 500, bottom: 300 };

describe('revealDelta', () => {
  test('leaves a target that is in view', () => {
    expect(revealDelta({ left: 200, top: 100, right: 300, bottom: 150 }, view, 20)).toEqual({ x: 0, y: 0 });
  });

  test('pans a target back from past either edge', () => {
    expect(revealDelta({ left: 40, top: 280, right: 140, bottom: 340 }, view, 20)).toEqual({ x: 80, y: -60 });
  });

  test('aligns the start of a target larger than the view', () => {
    expect(revealDelta({ left: 300, top: 0, right: 900, bottom: 50 }, view, 20)).toEqual({ x: -180, y: 20 });
  });
});
