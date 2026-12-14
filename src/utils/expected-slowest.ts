/** Mean time of parallel calls where each one is made with probability p: the slowest of those actually made. */
export const expectedSlowest = (calls: Array<{ p: number; ms: number }>): number => {
  let total = 0;
  let noneSlower = 1;
  for (const { p, ms } of calls.toSorted((a, b) => b.ms - a.ms)) {
    total += ms * p * noneSlower;
    noneSlower *= 1 - p;
  }
  return total;
};
