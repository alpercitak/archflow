import { atom } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { edgesAtom, nodesAtom, replaceDiagramActionAtom } from '@/stores/diagram';
import type { DiagramSnapshot } from '@/stores/diagram/index.types';
import type { AutoscaleState, BreakerState, DiagramNode, NodeHealth, SimEvent, SimSample } from '@/types';
import { addedInstances } from '@/utils/added-instances';
import { analyzeCapacity } from '@/utils/analyze-capacity';
import { stepAutoFail } from '@/utils/auto-fail';
import { isAutoscaled } from '@/utils/autoscaling';
import { breakerAllowance } from '@/utils/breaker-allowance';
import { breakerChanges } from '@/utils/breaker-changes';
import { effectiveHealth } from '@/utils/effective-health';
import { healthChanges } from '@/utils/health-changes';
import { runningInstances } from '@/utils/running-instances';
import { sameSimInputs } from '@/utils/same-sim-inputs';
import { simulate } from '@/utils/simulate';
import { stepAutoscale } from '@/utils/step-autoscale';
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
export const simAutoscaleAtom = atom<ReadonlyMap<number, AutoscaleState>>(new Map());

const simNodesAtom = selectAtom(nodesAtom, (nodes) => nodes, sameSimInputs);
const NO_INSTANCES: ReadonlyMap<number, number> = new Map();

export const failedInstancesAtom = atom((get) =>
  get(simulationEnabledAtom) ? get(simFailedInstancesAtom) : NO_INSTANCES,
);

/** Instances the autoscaler has in service on top of each node's own. */
export const addedInstancesAtom = atom((get) => {
  const states = get(simAutoscaleAtom);
  if (!get(simulationEnabledAtom) || states.size === 0) {
    return NO_INSTANCES;
  }
  const failed = get(simFailedInstancesAtom);
  return new Map(
    get(simNodesAtom).map((node) => [
      node.id,
      addedInstances(node, states.get(node.id)?.added ?? 0, failed.get(node.id)),
    ]),
  );
});

const withAdded = (node: DiagramNode, added = 0): DiagramNode =>
  added > 0 ? { ...node, replicas: (node.replicas ?? 1) + added } : node;

const runningNodesAtom = atom((get) => {
  const added = get(addedInstancesAtom);
  return withoutFailedInstances(
    get(simNodesAtom).map((node) => withAdded(node, added.get(node.id))),
    get(failedInstancesAtom),
  );
});

export const effectiveHealthAtom = atom((get) =>
  get(simulationEnabledAtom) ? effectiveHealth(get(simNodesAtom), get(simHealthAtom), get(simTimeAtom)) : new Map(),
);

// Capacity is judged with autoscaled nodes at their maximum, which is what they can grow to.
const fullScaleNodesAtom = atom((get) => {
  const running = get(runningNodesAtom);
  return get(simNodesAtom).map((node, i) =>
    isAutoscaled(node) ? { ...node, replicas: node.maxReplicas } : (running[i] ?? node),
  );
});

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
    ? analyzeCapacity(get(fullScaleNodesAtom), get(edgesAtom), get(simTimeAtom), get(effectiveHealthAtom))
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

  const events: Array<SimEvent> = healthChanges(healthBefore, get(effectiveHealthAtom), t);
  const breakersBefore = get(simBreakersAtom);
  const breakersAfter = stepBreakers(breakersBefore, get(edgesAtom), result, t, dtS);
  set(simBreakersAtom, breakersAfter);
  events.push(...breakerChanges(breakersBefore, breakersAfter, get(edgesAtom), t));

  const addedBefore = get(addedInstancesAtom);
  set(
    simAutoscaleAtom,
    stepAutoscale(
      get(simAutoscaleAtom),
      get(simNodesAtom),
      get(simFailedInstancesAtom),
      get(effectiveHealthAtom),
      result,
      t,
      dtS,
    ),
  );
  const addedAfter = get(addedInstancesAtom);
  for (const node of get(simNodesAtom)) {
    const added = addedAfter.get(node.id) ?? 0;
    if (added !== (addedBefore.get(node.id) ?? 0)) {
      events.push({ t, nodeId: node.id, health: 'scaled', instances: (node.replicas ?? 1) + added });
    }
  }
  set(simEventsAtom, (prev) => [...prev, ...events].slice(-SIM_HISTORY_SIZE));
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
    const events = healthChanges(healthBefore, get(effectiveHealthAtom), t);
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
  if (!node || runningInstances(withAdded(node, get(addedInstancesAtom).get(nodeId)), failed) === 1) {
    return;
  }
  const instancesDown = failed + 1;
  set(simFailedInstancesAtom, (prev) => new Map(prev).set(nodeId, instancesDown));
  const t = get(simTimeAtom);
  // Failures at the same moment, as while paused, are one event.
  set(simEventsAtom, (prev) =>
    [
      ...prev.filter((event) => event.t !== t || event.health !== 'instance-down' || event.nodeId !== nodeId),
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
  set(simAutoscaleAtom, new Map());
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
  set(simAutoscaleAtom, without);
  const involves = (event: SimEvent) =>
    'nodeId' in event ? event.nodeId === nodeId : event.from === nodeId || event.to === nodeId;
  set(simEventsAtom, (prev) => (prev.some(involves) ? prev.filter((event) => !involves(event)) : prev));
});
