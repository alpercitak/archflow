import { MAX_REQUEST_CLASSES } from '@/stores/simulation/constants';
import type { RequestClass } from '@/types';

const SAME = 1e-9;

/** Drops empty classes and merges ones that are (nearly) alike, keeping the overall success rate and time. */
export const mergeClasses = (classes: Array<RequestClass>): Array<RequestClass> => {
  const sorted = classes.filter((c) => c.weight > 0).sort((a, b) => a.ok - b.ok || a.ms - b.ms);
  const merged: Array<RequestClass> = [];
  const join = (a: RequestClass, b: RequestClass): RequestClass => {
    const weight = a.weight + b.weight;
    return {
      weight,
      ok: (a.weight * a.ok + b.weight * b.ok) / weight,
      ms: (a.weight * a.ms + b.weight * b.ms) / weight,
    };
  };
  for (const next of sorted) {
    const last = merged.at(-1);
    if (last && next.ok - last.ok < SAME && Math.abs(next.ms - last.ms) < SAME) {
      merged[merged.length - 1] = join(last, next);
    } else {
      merged.push(next);
    }
  }
  const slowest = Math.max(1, ...merged.map((c) => c.ms));
  while (merged.length > MAX_REQUEST_CLASSES) {
    let closest = 0;
    let gap = Number.POSITIVE_INFINITY;
    for (let i = 1; i < merged.length; i++) {
      const distance =
        (merged[i]?.ok ?? 0) -
        (merged[i - 1]?.ok ?? 0) +
        Math.abs((merged[i]?.ms ?? 0) - (merged[i - 1]?.ms ?? 0)) / slowest;
      if (distance < gap) {
        gap = distance;
        closest = i - 1;
      }
    }
    const [a, b] = merged.slice(closest, closest + 2);
    if (!a || !b) {
      break;
    }
    merged.splice(closest, 2, join(a, b));
  }
  return merged;
};
