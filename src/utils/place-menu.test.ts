import { placeMenu } from '@/utils/place-menu';
import { describe, expect, test } from 'bun:test';

describe('placeMenu', () => {
  test('opens after the pointer when it fits', () => {
    expect(placeMenu(100, 200, 768)).toBe(100);
  });

  test('flips before the pointer at the far edge', () => {
    expect(placeMenu(740, 150, 768)).toBe(590);
  });

  test('stays on screen when neither side fits', () => {
    expect(placeMenu(100, 200, 150)).toBe(0);
  });
});
