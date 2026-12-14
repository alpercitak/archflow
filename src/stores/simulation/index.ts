import { atom } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { edgesAtom, nodesAtom, replaceDiagramActionAtom } from '@/stores/diagram';
import type { DiagramSnapshot } from '@/stores/diagram/index.types';
import type { BreakerState, NodeHealth, SimEvent, SimSample } from '@/types';
import { analyzeCapacity } from '@/utils/analyze-capacity';
import { stepAutoFail } from '@/utils/auto-fail';
import { breakerAllowance } from '@/utils/breaker-allowance';
import { effectiveHealth } from '@/utils/effective-health';
import { healthChanges } from '@/utils/health-changes';
import { runningInstances } from '@/utils/running-instances';
import { sameSimInputs } from '@/utils/same-sim-inputs';
import { simulate } from '@/utils/simulate';
import { stepBreakers } from '@/utils/step-breakers';
import { withoutFailedInstances } from '@/utils/without-failed-instances';
import { SIM_HISTORY_SIZE, type SIM_SPEEDS } from './constants';

export type SimSpeed = (typeof SIM_SPEEDS)[number];

export const simulationEnabledAtom = atom(false);

export const simTimeAtom = atom(0);
export const simPlayingAtom = atom(false);
export const simSpeedAtom = atom<SimSpeed>(1);
export const simHistoryAtom = atom<Array<SimSample>>([]);
export const simHealthAtom = atom<ReadonlyMap<number, NodeHealth>>(new Map());
export const simFailedInstancesAtom = atom<ReadonlyMap<number, number>>(new Map());
export const simAutoFailAtom = atom(true);
export const simOverloadAtom = atom<ReadonlyMap<number, number>>(new Map());
export const simRecoverAtAtom = atom<ReadonlyMap<number, number>>(new Map());
export const simEventsAtom = atom<Array<SimEvent>>([]);
export const simBreakersAtom = atom<ReadonlyMap<number, BreakerState>>(new Map());

const simNodesAtom = selectAtom(nodesAtom, (nodes) => nodes, sameSimInputs);
const NO_FAILED_INSTANCES: ReadonlyMap<number, number> = new Map();

export const failedInstancesAtom = atom((get) =>
  get(simulationEnabledAtom) ? get(simFailedInstancesAtom) : NO_FAILED_INSTANCES,
);
const runningNodesAtom = atom((get) => withoutFailedInstances(get(simNodesAtom), get(failedInstancesAtom)));

export const effectiveHealthAtom = atom((get) =>
  get(simulationEnabledAtom) ? effectiveHealth(get(simNodesAtom), get(simHealthAtom), get(simTimeAtom)) : new Map(),
);

export const simulationResultAtom = atom((get) =>
  get(simulationEnabledAtom)
    ? simulate(
        get(runningNodesAtom),
        get(edgesAtom),
        get(simTimeAtom),
        get(effectiveHealthAtom),
        breakerAllowance(get(simBreakersAtom), get(edgesAtom)),
      )
    : null,
);

export const capacityReportAtom = atom((get) =>
  get(simulationEnabledAtom)
    ? analyzeCapacity(get(runningNodesAtom), get(edgesAtom), get(simTimeAtom), get(effectiveHealthAtom))
    : null,
);

export const tickSimulationActionAtom = atom(null, (get, set, dtS: number) => {
  const healthBefore = get(effectiveHealthAtom);
  const t = get(simTimeAtom) + dtS;
  set(simTimeAtom, t);
  const result = get(simulationResultAtom);
  if (!result) {
    return;
  }
  const latencies = [...result.clientLatencyMs.values()];
  const latencyMs = latencies.length > 0 ? latencies.reduce((sum, ms) => sum + ms, 0) / latencies.length : 0;
  const sample: SimSample = { t, throughputRps: result.throughputRps, droppedRps: result.droppedRps, latencyMs };
  set(simHistoryAtom, (prev) => [...prev, sample].slice(-SIM_HISTORY_SIZE));

  if (get(simAutoFailAtom)) {
    const next = stepAutoFail(
      { health: get(simHealthAtom), overloadS: get(simOverloadAtom), recoverAtS: get(simRecoverAtAtom) },
      result,
      t,
      dtS,
    );
    set(simHealthAtom, next.health);
    set(simOverloadAtom, next.overloadS);
    set(simRecoverAtAtom, next.recoverAtS);
  }

  const events = healthChanges(healthBefore, get(effectiveHealthAtom), t);
  set(simEventsAtom, (prev) => [...prev, ...events].slice(-SIM_HISTORY_SIZE));
  set(simBreakersAtom, stepBreakers(get(simBreakersAtom), get(edgesAtom), result, t, dtS));
});

export const setNodeHealthActionAtom = atom(
  null,
  (get, set, { nodeId, health }: { nodeId: number; health: NodeHealth | null }) => {
    const healthBefore = get(effectiveHealthAtom);
    const next = new Map(get(simHealthAtom));
    if (health === null) {
      next.delete(nodeId);
    } else {
      next.set(nodeId, health);
    }
    set(simHealthAtom, next);
    // A manual change overrides any pending auto-fail crash or recovery for this node.
    set(simOverloadAtom, (prev) => new Map([...prev].filter(([id]) => id !== nodeId)));
    set(simRecoverAtAtom, (prev) => new Map([...prev].filter(([id]) => id !== nodeId)));
    const t = get(simTimeAtom);
    const events: Array<SimEvent> = healthChanges(healthBefore, get(effectiveHealthAtom), t);
    // Recovering a node brings its failed instances back too.
    if (health === null && get(simFailedInstancesAtom).has(nodeId)) {
      set(simFailedInstancesAtom, (prev) => new Map([...prev].filter(([id]) => id !== nodeId)));
      if (!get(effectiveHealthAtom).has(nodeId) && !events.some((event) => event.nodeId === nodeId)) {
        events.push({ t, nodeId, health: 'recovered' });
      }
    }
    set(simEventsAtom, (prev) => [...prev, ...events].slice(-SIM_HISTORY_SIZE));
  },
);

export const failInstanceActionAtom = atom(null, (get, set, nodeId: number) => {
  const node = get(nodesAtom).find((n) => n.id === nodeId);
  const failed = get(simFailedInstancesAtom).get(nodeId) ?? 0;
  if (!node || runningInstances(node, failed) === 1) {
    return;
  }
  const instancesDown = failed + 1;
  set(simFailedInstancesAtom, (prev) => new Map(prev).set(nodeId, instancesDown));
  const t = get(simTimeAtom);
  // Failures at the same moment, as while paused, are one event.
  set(simEventsAtom, (prev) =>
    [
      ...prev.filter((event) => event.t !== t || event.nodeId !== nodeId || event.health !== 'instance-down'),
      { t, nodeId, health: 'instance-down' as const, instancesDown },
    ].slice(-SIM_HISTORY_SIZE),
  );
});

export const resetSimulationActionAtom = atom(null, (_, set) => {
  set(simTimeAtom, 0);
  set(simPlayingAtom, false);
  set(simHistoryAtom, []);
  set(simHealthAtom, new Map());
  set(simFailedInstancesAtom, new Map());
  set(simOverloadAtom, new Map());
  set(simRecoverAtAtom, new Map());
  set(simEventsAtom, []);
  set(simBreakersAtom, new Map());
});

// Loads a different diagram. Node ids repeat between diagrams, so no simulation state may carry over.
export const loadDiagramActionAtom = atom(null, (_, set, diagram: DiagramSnapshot) => {
  set(replaceDiagramActionAtom, diagram);
  set(resetSimulationActionAtom);
});

// A removed node's id can be given to the next node added.
export const forgetSimNodeActionAtom = atom(null, (_, set, nodeId: number) => {
  const without = <T>(map: ReadonlyMap<number, T>) =>
    map.has(nodeId) ? new Map([...map].filter(([id]) => id !== nodeId)) : map;
  set(simHealthAtom, without);
  set(simFailedInstancesAtom, without);
  set(simOverloadAtom, without);
  set(simRecoverAtAtom, without);
  set(simEventsAtom, (prev) =>
    prev.some((event) => event.nodeId === nodeId) ? prev.filter((event) => event.nodeId !== nodeId) : prev,
  );
});
