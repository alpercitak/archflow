import type { DiagramEdge } from '@/types';

/** The edge's label, plus its traffic share when that is not the full 100%. */
export const edgeText = ({ label, sharePct = 100 }: DiagramEdge): string =>
  [label, sharePct === 100 ? '' : `${sharePct}%`].filter(Boolean).join(' · ');
