import { createStore } from 'jotai';
import { DEFAULT_EDGES, DEFAULT_NODES } from '@/stores/diagram/constants';
import { describe, expect, test } from 'bun:test';

const {
  addedInstancesAtom,
  capacityReportAtom,
  failInstanceActionAtom,
  forgetSimNodeActionAtom,
  loadDiagramActionAtom,
  setNodeHealthActionAtom,
  simBreakersAtom,
  simEventsAtom,
  simFailedInstancesAtom,
  simHealthAtom,
  simulationEnabledAtom,
  simulationResultAtom,
  tickSimulationActionAtom,
} = await import('.');
const { edgesAtom, nodesAtom } = await import('@/stores/diagram');

const failedStore = () => {
  const store = createStore();
  store.set(setNodeHealthActionAtom, { nodeId: 6, health: 'down' });
  return store;
};

describe('simulation state and node ids', () => {
  test('loading a diagram clears failures', () => {
    const store = failedStore();
    store.set(loadDiagramActionAtom, { nodes: DEFAULT_NODES, edges: DEFAULT_EDGES });
    expect(store.get(simHealthAtom).size).toBe(0);
    expect(store.get(simEventsAtom)).toEqual([]);
  });

  test('forgetting a removed node clears its failure', () => {
    const store = failedStore();
    store.set(forgetSimNodeActionAtom, 6);
    expect(store.get(simHealthAtom).has(6)).toBe(false);
  });
});

describe('circuit breakers while playing', () => {
  test('open on a failed target and close again on reset', () => {
    const store = createStore();
    store.set(
      edgesAtom,
      DEFAULT_EDGES.map((edge) => ({ ...edge, breaker: true })),
    );
    store.set(simulationEnabledAtom, true);
    store.set(setNodeHealthActionAtom, { nodeId: 4, health: 'down' });
    for (let i = 0; i < 3; i++) {
      store.set(tickSimulationActionAtom, 1);
    }
    const open = [...store.get(simBreakersAtom)].filter(([, state]) => state.phase === 'open').map(([id]) => id);
    expect(open.length).toBeGreaterThan(0);
    expect(store.get(simulationResultAtom)?.edges.get(open[0] ?? 0)).toBe(0);
    const opened = store.get(simEventsAtom).filter((event) => 'edgeId' in event);
    expect(opened.map((event) => [event.edgeId, event.health])).toEqual(open.map((id) => [id, 'breaker-open']));
    store.set(forgetSimNodeActionAtom, 4);
    expect(store.get(simEventsAtom).filter((event) => 'edgeId' in event && event.to === 4)).toEqual([]);
    store.set(loadDiagramActionAtom, { nodes: DEFAULT_NODES, edges: DEFAULT_EDGES });
    expect(store.get(simBreakersAtom).size).toBe(0);
  });
});

describe('failing single instances', () => {
  const replicatedStore = () => {
    const store = createStore();
    store.set(
      nodesAtom,
      DEFAULT_NODES.map((node) => (node.id === 6 ? { ...node, replicas: 3 } : node)),
    );
    store.set(simulationEnabledAtom, true);
    return store;
  };
  const demandOf = (store: ReturnType<typeof createStore>) =>
    store.get(capacityReportAtom)?.nodes.find((node) => node.nodeId === 6);

  test('takes capacity away one instance at a time, keeping the last', () => {
    const store = replicatedStore();
    const before = demandOf(store)?.utilization ?? 0;
    for (let i = 0; i < 3; i++) {
      store.set(failInstanceActionAtom, 6);
    }
    expect(demandOf(store)?.instances).toBe(1);
    expect(demandOf(store)?.utilization).toBeCloseTo(before * 3);
    expect(store.get(simHealthAtom).has(6)).toBe(false);
    expect(store.get(simEventsAtom)).toEqual([{ t: 0, nodeId: 6, health: 'instance-down', instancesDown: 2 }]);
  });

  test('recovering the node brings them back', () => {
    const store = replicatedStore();
    store.set(failInstanceActionAtom, 6);
    store.set(setNodeHealthActionAtom, { nodeId: 6, health: null });
    expect(store.get(simFailedInstancesAtom).size).toBe(0);
    expect(demandOf(store)?.instances).toBe(3);
    expect(store.get(simEventsAtom).at(-1)?.health).toBe('recovered');
  });
});

describe('autoscaling', () => {
  const scalingStore = () => {
    const store = createStore();
    store.set(nodesAtom, [
      { id: 1, type: 'client', label: 'Client', meta: '', tag: '', x: 0, y: 0, load: 1000 },
      { id: 2, type: 'service', label: 'API', meta: '', tag: '', x: 0, y: 0, capacity: 300, maxReplicas: 4 },
    ]);
    store.set(edgesAtom, [{ id: 1, label: '', from: 1, to: 2, fromPort: 'right', toPort: 'left' }]);
    store.set(simulationEnabledAtom, true);
    return store;
  };
  const tick = (store: ReturnType<typeof createStore>, seconds: number) => {
    for (let i = 0; i < seconds; i++) {
      store.set(tickSimulationActionAtom, 1);
    }
  };
  const setLoad = (store: ReturnType<typeof createStore>, load: number) =>
    store.set(nodesAtom, (nodes) => nodes.map((node) => (node.id === 1 ? { ...node, load } : node)));

  test('adds instances once they have booted', () => {
    const store = scalingStore();
    tick(store, 3);
    expect(store.get(addedInstancesAtom).get(2) ?? 0).toBe(0);
    tick(store, 1);
    expect(store.get(addedInstancesAtom).get(2)).toBe(3);
    expect(store.get(simulationResultAtom)?.droppedRps).toBe(0);
    expect(store.get(simEventsAtom)).toEqual([{ t: 4, nodeId: 2, health: 'scaled', instances: 4 }]);
  });

  test('removes them only after a lull', () => {
    const store = scalingStore();
    tick(store, 5);
    setLoad(store, 100);
    tick(store, 9);
    expect(store.get(addedInstancesAtom).get(2)).toBe(3);
    tick(store, 1);
    expect(store.get(addedInstancesAtom).get(2)).toBe(0);
  });

  test('replaces a failed instance, within the maximum', () => {
    const store = scalingStore();
    tick(store, 5);
    store.set(failInstanceActionAtom, 2);
    tick(store, 5);
    expect(store.get(addedInstancesAtom).get(2)).toBe(4);
    expect(store.get(simulationResultAtom)?.droppedRps).toBe(0);
  });

  test('reports capacity at the maximum size', () => {
    expect(scalingStore().get(capacityReportAtom)?.maxLoadRps).toBe(1200);
  });
});
