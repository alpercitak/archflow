import { CACHING_TYPES } from '@/stores/simulation/constants';
import type { DiagramNode } from '@/types';

/** Settings worth showing beside a node's name, such as "×3" instances or an "80% hit" ratio; empty if none. */
export const nodeBadge = ({ type, replicas = 1, hitPct = 0 }: DiagramNode): string => {
  if (type === 'client' || type === 'note') {
    return '';
  }
  return [replicas > 1 ? `×${replicas}` : '', CACHING_TYPES.has(type) && hitPct > 0 ? `${hitPct}% hit` : '']
    .filter(Boolean)
    .join(' · ');
};
