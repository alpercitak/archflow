import type { DiagramEdge } from '@/types';

/** The edge's label, plus its traffic share when that is not the full 100% and its retries, timeout and circuit breaker when set. */
export const edgeText = ({ label, sharePct = 100, retries = 0, timeoutMs, breaker }: DiagramEdge): string =>
  [
    label,
    sharePct === 100 ? '' : `${sharePct}%`,
    retries === 0 ? '' : `${retries} ${retries === 1 ? 'retry' : 'retries'}`,
    timeoutMs ? `${timeoutMs} ms timeout` : '',
    breaker ? 'breaker' : '',
  ]
    .filter(Boolean)
    .join(' · ');
