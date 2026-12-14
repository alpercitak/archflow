import { BREAKER_PROBE_SHARE } from '@/stores/simulation/constants';
import type { BreakerState, DiagramEdge } from '@/types';
import { breakerRoute } from '@/utils/breaker-route';

/** The share of requests each breaker that isn't closed lets through. */
export const breakerAllowance = (
  states: ReadonlyMap<number, BreakerState>,
  edges: Array<DiagramEdge>,
): Map<number, number> =>
  new Map(
    edges.flatMap((edge) => {
      const state = states.get(edge.id);
      return edge.breaker && state && state.phase !== 'closed' && state.route === breakerRoute(edge)
        ? [[edge.id, state.phase === 'open' ? 0 : BREAKER_PROBE_SHARE] as const]
        : [];
    }),
  );
