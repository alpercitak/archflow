import { atom } from 'jotai';
import type { Position } from '@/types';
import { clamp } from '@/utils/clamp';

const INITIAL_PAN_X = 30 as const;
const INITIAL_PAN_Y = 30 as const;
const INITIAL_ZOOM = 0.85 as const;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;

export const zoomAtom = atom<number>(INITIAL_ZOOM);
export const panXAtom = atom<number>(INITIAL_PAN_X);
export const panYAtom = atom<number>(INITIAL_PAN_Y);

export const resetViewAtom = atom(null, (_, set) => {
  set(zoomAtom, INITIAL_ZOOM);
  set(panXAtom, INITIAL_PAN_X);
  set(panYAtom, INITIAL_PAN_Y);
});

export const canvasSizeAtom = atom({ width: 0, height: 0 });

export const panByActionAtom = atom(null, (_, set, { x, y }: Position) => {
  set(panXAtom, (prev) => prev + x);
  set(panYAtom, (prev) => prev + y);
});

// Zooms by a factor while keeping the given point, relative to the canvas element, in place.
export const zoomAtActionAtom = atom(null, (get, set, { factor, x, y }: { factor: number } & Position) => {
  const zoom = get(zoomAtom);
  const next = clamp(zoom * factor, MIN_ZOOM, MAX_ZOOM);
  const ratio = next / zoom;
  set(zoomAtom, next);
  set(panXAtom, x - (x - get(panXAtom)) * ratio);
  set(panYAtom, y - (y - get(panYAtom)) * ratio);
});
