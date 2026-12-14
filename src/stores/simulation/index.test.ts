import { createStore } from 'jotai';
import { DEFAULT_EDGES, DEFAULT_NODES } from '@/stores/diagram/constants';
import { describe, expect, test } from 'bun:test';

const {
  forgetSimNodeActionAtom,
  loadDiagramActionAtom,
  setNodeHealthActionAtom,
  simBreakersAtom,
  simEventsAtom,
  simHealthAtom,
  simulationEnabledAtom,
  simulationResultAtom,
  tickSimulationActionAtom,
} = await import('.');
const { edgesAtom } = await import('@/stores/diagram');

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
    store.set(loadDiagramActionAtom, { nodes: DEFAULT_NODES, edges: DEFAULT_EDGES });
    expect(store.get(simBreakersAtom).size).toBe(0);
  });
});
