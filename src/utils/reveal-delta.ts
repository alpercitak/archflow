type Box = { left: number; top: number; right: number; bottom: number };

// A target too long to fit is aligned by its start.
const shift = (start: number, end: number, min: number, max: number) =>
  start < min || end - start > max - min ? min - start : end > max ? max - end : 0;

/** How far to pan so the target lies inside the view, keeping a margin around it. */
export const revealDelta = (target: Box, view: Box, margin: number) => ({
  x: shift(target.left, target.right, view.left + margin, view.right - margin),
  y: shift(target.top, target.bottom, view.top + margin, view.bottom - margin),
});
