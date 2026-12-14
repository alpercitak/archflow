import type { DiagramNode } from '@/types';
import { runningInstances } from '@/utils/running-instances';

/** The diagram as it can serve requests: nodes keep only their running instances. */
export const withoutFailedInstances = (
  nodes: Array<DiagramNode>,
  failed: ReadonlyMap<number, number>,
): Array<DiagramNode> =>
  failed.size === 0
    ? nodes
    : nodes.map((node) =>
        failed.has(node.id) ? { ...node, replicas: runningInstances(node, failed.get(node.id)) } : node,
      );
