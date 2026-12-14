/** Runs once the current changes are on screen, so new nodes have been measured. */
export const afterPaint = (run: () => void): void => {
  requestAnimationFrame(() => requestAnimationFrame(run));
};
