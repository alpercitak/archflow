import type { DiagramEdge, DiagramNode, NodeHealth } from '@/types';
import { isBlock } from '@/utils/is-block';
import { capacityOf, simulate } from '@/utils/simulate';

export interface NodeDemand {
  nodeId: number;
  demandRps: number;
  // Demand over capacity; above 1 the node drops traffic.
  utilization: number;
  // Instances that would carry the demand; null when an instance has no capacity.
  instancesNeeded: number | null;
  instances: number;
}

export interface CapacityReport {
  loadRps: number;
  // Highest total client load, in the current mix, at which no node drops traffic; null without any demand.
  maxLoadRps: number | null;
  // Healthy nodes receiving traffic, the closest to their limit first.
  nodes: Array<NodeDemand>;
  // Failed nodes that would receive traffic.
  downNodeIds: Array<number>;
}

// Large enough to never limit, small enough to stay finite when multiplied by an instance count.
const UNLIMITED = 1e15;
// Absorbs floating point error, so an exact fit doesn't ask for one more instance.
const ROUNDING = 1e-9;

/**
 * What each node would receive if nothing were ever dropped, compared with what it can take. Below saturation traffic
 * grows in proportion to client load, so the busiest node sets the maximum.
 */
export const analyzeCapacity = (
  nodes: Array<DiagramNode>,
  edges: Array<DiagramEdge>,
  t = 0,
  health: ReadonlyMap<number, NodeHealth> = new Map(),
): CapacityReport => {
  const unlimited = nodes.map((node) =>
    node.type === 'client' || !isBlock(node) ? node : { ...node, capacity: UNLIMITED },
  );
  const demand = simulate(unlimited, edges, t, health);
  const loadRps = demand.throughputRps + demand.droppedRps;

  const demands: Array<NodeDemand> = [];
  const downNodeIds: Array<number> = [];
  for (const node of nodes) {
    const demandRps = demand.nodes.get(node.id)?.inRps ?? 0;
    if (node.type === 'client' || !isBlock(node) || demandRps === 0) {
      continue;
    }
    const nodeHealth = health.get(node.id);
    if (nodeHealth === 'down') {
      downNodeIds.push(node.id);
      continue;
    }
    const perInstance = capacityOf({ ...node, type: node.type, replicas: 1 }, nodeHealth);
    const instances = node.replicas ?? 1;
    demands.push({
      nodeId: node.id,
      demandRps,
      utilization: demandRps / (perInstance * instances),
      instancesNeeded: perInstance > 0 ? Math.ceil(demandRps / perInstance - ROUNDING) : null,
      instances,
    });
  }
  demands.sort((a, b) => b.utilization - a.utilization);

  const busiest = demands[0];
  return {
    loadRps,
    maxLoadRps: busiest && loadRps > 0 ? loadRps / busiest.utilization : null,
    nodes: demands,
    downNodeIds,
  };
};
