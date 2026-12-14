import type { DiagramNode } from '@/types';
import { isAutoscaled } from '@/utils/autoscaling';

/** The autoscaler's extra instances, held within the node's maximum even if it was edited since they were added. */
export const addedInstances = (node: DiagramNode, added: number, failed = 0): number =>
  isAutoscaled(node) ? Math.min(added, (node.maxReplicas ?? 1) - (node.replicas ?? 1) + failed) : 0;
