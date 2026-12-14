import type { BreakerEvent, BreakerState, DiagramEdge } from '@/types';

/** Events for every connection whose breaker changed phase between two snapshots; a new breaker starts out closed. */
export const breakerChanges = (
  before: ReadonlyMap<number, BreakerState>,
  after: ReadonlyMap<number, BreakerState>,
  edges: Array<DiagramEdge>,
  t: number,
): Array<BreakerEvent> =>
  edges.flatMap(({ id, from, to }) => {
    const next = after.get(id);
    const previous = before.get(id);
    const phase = previous && previous.route === next?.route ? previous.phase : 'closed';
    return next && next.phase !== phase ? [{ t, edgeId: id, from, to, health: `breaker-${next.phase}` }] : [];
  });
