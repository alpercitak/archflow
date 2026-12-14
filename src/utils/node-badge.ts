import { CACHING_TYPES } from '@/stores/simulation/constants';
import type { DiagramNode } from '@/types';
import { isBlockType } from '@/utils/is-block';
import { runningInstances } from '@/utils/running-instances';

/** Settings worth showing beside a node's name, such as "×3" instances (or "2/3 up") or an "80% hit" ratio. */
export const nodeBadge = (node: DiagramNode, failedInstances = 0): string => {
  const { type, replicas = 1, hitPct = 0 } = node;
  if (type === 'client' || !isBlockType(type)) {
    return '';
  }
  const running = runningInstances(node, failedInstances);
  const instances = running < replicas ? `${running}/${replicas} up` : replicas > 1 ? `×${replicas}` : '';
  return [instances, CACHING_TYPES.has(type) && hitPct > 0 ? `${hitPct}% hit` : ''].filter(Boolean).join(' · ');
};
