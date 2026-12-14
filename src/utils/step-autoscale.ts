import { AUTOSCALE_BOOT_S, AUTOSCALE_IN_AFTER_S, AUTOSCALE_TARGET_UTILIZATION } from '@/stores/simulation/constants';
import type { AutoscaleState, DiagramNode, NodeHealth, SimResult } from '@/types';
import { addedInstances } from '@/utils/added-instances';
import { isAutoscaled } from '@/utils/autoscaling';
import { isBlock } from '@/utils/is-block';
import { capacityOf } from '@/utils/simulate';

// Absorbs floating point error, so an exact fit doesn't ask for one more instance.
const ROUNDING = 1e-9;

/**
 * Advances every autoscaled node by one tick. Running instances are what counts, so failed ones get replaced. A node
 * that is down has nothing to measure and is left as it was.
 */
export const stepAutoscale = (
  states: ReadonlyMap<number, AutoscaleState>,
  nodes: Array<DiagramNode>,
  failed: ReadonlyMap<number, number>,
  health: ReadonlyMap<number, NodeHealth>,
  result: SimResult,
  t: number,
  dtS: number,
): Map<number, AutoscaleState> => {
  const next = new Map<number, AutoscaleState>();
  for (const node of nodes) {
    if (!isBlock(node) || !isAutoscaled(node)) {
      continue;
    }
    const state = states.get(node.id) ?? { added: 0, readyAtS: [], surplusS: 0 };
    const nodeHealth = health.get(node.id);
    const perInstance = capacityOf({ ...node, type: node.type, replicas: 1 }, nodeHealth);
    if (nodeHealth === 'down' || perInstance === 0) {
      next.set(node.id, state);
      continue;
    }

    const lost = failed.get(node.id) ?? 0;
    const inRps = result.nodes.get(node.id)?.inRps ?? 0;
    const wanted = Math.min(
      Math.ceil(inRps / (perInstance * AUTOSCALE_TARGET_UTILIZATION) - ROUNDING),
      node.maxReplicas ?? 1,
    );
    const wantedAdded = Math.max(0, wanted - ((node.replicas ?? 1) - lost));

    const booting = state.readyAtS.filter((readyAt) => readyAt > t);
    const added = addedInstances(node, state.added + state.readyAtS.length - booting.length, lost);
    const missing = wantedAdded - added - booting.length;
    const readyAtS =
      missing > 0
        ? [...booting, ...Array<number>(missing).fill(t + AUTOSCALE_BOOT_S)]
        : booting.slice(0, Math.max(0, wantedAdded - added));
    const surplusS = wantedAdded < added ? state.surplusS + dtS : 0;

    next.set(
      node.id,
      surplusS >= AUTOSCALE_IN_AFTER_S ? { added: wantedAdded, readyAtS, surplusS: 0 } : { added, readyAtS, surplusS },
    );
  }
  return next;
};
