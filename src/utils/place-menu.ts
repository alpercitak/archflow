/** Opens a menu after the pointer on one axis, or before it when it would not fit. */
export const placeMenu = (pointer: number, size: number, viewport: number): number =>
  Math.max(0, pointer + size <= viewport ? pointer : Math.min(pointer, viewport) - size);
