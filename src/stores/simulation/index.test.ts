import { createStore } from 'jotai';
import { DEFAULT_EDGES, DEFAULT_NODES } from '@/stores/diagram/constants';
import { describe, expect, test } from 'bun:test';

const memory = new Map<string, string>();
globalThis.localStorage = {
  get length() {
    return memory.size;
  },
  key: (index) => [...memory.keys()][index] ?? null,
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: (key) => void memory.delete(key),
  clear: () => memory.clear(),
};

const { forgetSimNodeActionAtom, loadDiagramActionAtom, setNodeHealthActionAtom, simEventsAtom, simHealthAtom } =
  await import('.');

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
