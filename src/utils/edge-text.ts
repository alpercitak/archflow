import type { DiagramEdge } from '@/types';

/** The edge's label, plus its traffic share when that is not the full 100% and its retries when it has any. */
export const edgeText = ({ label, sharePct = 100, retries = 0 }: DiagramEdge): string =>
  [
    label,
    sharePct === 100 ? '' : `${sharePct}%`,
    retries === 0 ? '' : `${retries} ${retries === 1 ? 'retry' : 'retries'}`,
  ]
    .filter(Boolean)
    .join(' · ');
