import {
  BREAKER_FAILURE_THRESHOLD,
  BREAKER_OPEN_S,
  BREAKER_PROBE_S,
  BREAKER_TRIP_S,
} from '@/stores/simulation/constants';
import type { BreakerState, DiagramEdge, SimResult } from '@/types';
import { breakerRoute } from '@/utils/breaker-route';

/** Advances every circuit breaker by one tick, judging each on the failures its connection just saw. */
export const stepBreakers = (
  states: ReadonlyMap<number, BreakerState>,
  edges: Array<DiagramEdge>,
  result: SimResult,
  t: number,
  dtS: number,
): Map<number, BreakerState> => {
  const next = new Map<number, BreakerState>();
  for (const edge of edges.filter((e) => e.breaker)) {
    const route = breakerRoute(edge);
    const previous = states.get(edge.id);
    const state: BreakerState =
      previous?.route === route ? previous : { phase: 'closed', untilS: 0, failingS: 0, route };
    // A connection carrying nothing gives no evidence either way.
    const failing =
      (result.edges.get(edge.id) ?? 0) > 0 && (result.edgeFailures.get(edge.id) ?? 0) > BREAKER_FAILURE_THRESHOLD;
    const open: BreakerState = { phase: 'open', untilS: t + BREAKER_OPEN_S, failingS: 0, route };

    if (state.phase === 'closed') {
      const failingS = failing ? state.failingS + dtS : 0;
      next.set(edge.id, failingS >= BREAKER_TRIP_S ? open : { ...state, failingS });
    } else if (state.phase === 'open') {
      next.set(edge.id, t >= state.untilS ? { ...state, phase: 'half-open', untilS: t + BREAKER_PROBE_S } : state);
    } else if (failing) {
      next.set(edge.id, open);
    } else {
      next.set(edge.id, t >= state.untilS ? { ...state, phase: 'closed' } : state);
    }
  }
  return next;
};
