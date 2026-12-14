import { REJECTION_COST } from '@/stores/simulation/constants';

/**
 * Requests per second a node completes. Past capacity, rejecting the excess uses up some of it, so
 * served + REJECTION_COST * rejected = capacity.
 */
export const goodput = (inRps: number, capacity: number): number =>
  inRps <= capacity ? inRps : Math.max(0, (capacity - REJECTION_COST * inRps) / (1 - REJECTION_COST));
