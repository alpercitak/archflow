import { expect, test } from 'bun:test';
import { snapToGrid } from './snap-to-grid';

test('rounds to the nearest grid line, on both sides of zero', () => {
  expect([13, 15, 28, -13, -15].map((value) => snapToGrid(value, 28))).toEqual([0, 28, 28, -0, -28]);
});
