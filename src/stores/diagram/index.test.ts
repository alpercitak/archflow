import { createStore } from 'jotai';
import { beforeEach, describe, expect, test } from 'bun:test';
import { DEFAULT_EDGES, DEFAULT_NODES } from './constants';

const {
  addNodeActionAtom,
  deleteEdgeActionAtom,
  deleteNodesActionAtom,
  duplicateNodesActionAtom,
  edgesAtom,
  moveNodesActionAtom,
  nodeSizesAtom,
  nodesAtom,
  nudgeNodesActionAtom,
  redoActionAtom,
  selectAllNodesActionAtom,
  selectedNodeIdAtom,
  selectedNodesAtom,
  selectInBoxActionAtom,
  toggleNodeSelectionActionAtom,
  undoActionAtom,
  updateEdgeLabelActionAtom,
  updateNodeActionAtom,
} = await import('.');

const moveTo = (x: number, historyKey?: string) => ({
  nodeId: 1,
  updater: (n: (typeof DEFAULT_NODES)[number]) => ({ ...n, x }),
  historyKey,
});

describe('diagram history', () => {
  beforeEach(() => localStorage.clear());

  test('undoes and redoes a delete', () => {
    const store = createStore();
    store.set(deleteNodesActionAtom, [1]);
    expect(store.get(nodesAtom).some((n) => n.id === 1)).toBe(false);
    store.set(undoActionAtom);
    expect(store.get(nodesAtom)).toEqual(DEFAULT_NODES);
    store.set(redoActionAtom);
    expect(store.get(nodesAtom).some((n) => n.id === 1)).toBe(false);
  });

  test('merges a whole drag into one step, but not two drags', () => {
    const store = createStore();
    store.set(updateNodeActionAtom, moveTo(100, 'drag:1'));
    store.set(updateNodeActionAtom, moveTo(200, 'drag:1'));
    store.set(updateNodeActionAtom, moveTo(300, 'drag:2'));
    store.set(undoActionAtom);
    expect(store.get(nodesAtom).find((n) => n.id === 1)?.x).toBe(200);
    store.set(undoActionAtom);
    expect(store.get(nodesAtom)).toEqual(DEFAULT_NODES);
  });

  test('keeps unkeyed updates as separate steps', () => {
    const store = createStore();
    store.set(updateNodeActionAtom, moveTo(100));
    store.set(updateNodeActionAtom, moveTo(200));
    store.set(undoActionAtom);
    expect(store.get(nodesAtom).find((n) => n.id === 1)?.x).toBe(100);
  });

  test('ignores stored nodes with duplicate ids', () => {
    const node = { ...DEFAULT_NODES[0] };
    localStorage.setItem('archflow:nodes', JSON.stringify([node, node]));
    expect(createStore().get(nodesAtom)).toEqual(DEFAULT_NODES);
  });

  test('keeps a copy of stored data it cannot load', () => {
    for (const raw of ['[{"id":1,"x":null}]', 'not json']) {
      localStorage.setItem('archflow:nodes', raw);
      // Storage is read on import and again on subscribe.
      const store = createStore();
      const unsubscribe = store.sub(nodesAtom, () => {});
      expect(store.get(nodesAtom)).toEqual(DEFAULT_NODES);
      expect(localStorage.getItem('archflow:nodes:backup')).toBe(raw);
      unsubscribe();
    }
  });

  test('duplicating keeps the node settings', () => {
    const store = createStore();
    store.set(updateNodeActionAtom, { nodeId: 6, updater: (n) => ({ ...n, capacity: 50, replicas: 3 }) });
    store.set(duplicateNodesActionAtom, [6]);
    expect(store.get(nodesAtom).at(-1)).toMatchObject({ label: 'Auth Service copy', capacity: 50, replicas: 3 });
  });

  test('a new change clears redo', () => {
    const store = createStore();
    store.set(deleteNodesActionAtom, [1]);
    store.set(undoActionAtom);
    store.set(addNodeActionAtom, { item: { type: 'note', label: 'Note', meta: '' } });
    store.set(redoActionAtom);
    expect(store.get(nodesAtom).some((n) => n.id === 1)).toBe(true);
  });
});

describe('multi-select', () => {
  beforeEach(() => localStorage.clear());

  const idsOf = (store: ReturnType<typeof createStore>) => store.get(selectedNodesAtom).map((node) => node.id);

  test('toggles nodes in and out, with a single id only when one is selected', () => {
    const store = createStore();
    store.set(selectedNodeIdAtom, 1);
    store.set(toggleNodeSelectionActionAtom, 2);
    expect(idsOf(store)).toEqual([1, 2]);
    expect(store.get(selectedNodeIdAtom)).toBeNull();
    store.set(toggleNodeSelectionActionAtom, 1);
    expect(store.get(selectedNodeIdAtom)).toBe(2);
  });

  test('a box adds the nodes it touches to what was selected', () => {
    const store = createStore();
    store.set(selectInBoxActionAtom, { a: { x: 50, y: 350 }, b: { x: 0, y: 190 }, base: new Set([12]) });
    expect(idsOf(store)).toEqual([1, 2, 12]);
  });

  test('deletes the selection and its connections in one undo step', () => {
    const store = createStore();
    store.set(selectAllNodesActionAtom);
    store.set(deleteNodesActionAtom, idsOf(store));
    expect(store.get(nodesAtom)).toEqual([]);
    expect(store.get(edgesAtom)).toEqual([]);
    store.set(undoActionAtom);
    expect(store.get(nodesAtom)).toEqual(DEFAULT_NODES);
    expect(store.get(edgesAtom)).toEqual(DEFAULT_EDGES);
  });

  test('duplicates the connections among the copies only, and selects the copies', () => {
    const store = createStore();
    store.set(duplicateNodesActionAtom, [4, 5]);
    expect(idsOf(store)).toEqual([13, 14]);
    expect(store.get(edgesAtom).slice(DEFAULT_EDGES.length)).toMatchObject([{ id: 13, from: 13, to: 14 }]);
  });

  test('moves several nodes as one drag step', () => {
    const store = createStore();
    const move = (x: number) => ({
      positions: new Map([
        [1, { x, y: 0 }],
        [2, { x, y: 10 }],
      ]),
      historyKey: 'drag:1',
    });
    store.set(moveNodesActionAtom, move(100));
    store.set(moveNodesActionAtom, move(200));
    expect(store.get(nodesAtom).slice(0, 2)).toMatchObject([
      { x: 200, y: 0 },
      { x: 200, y: 10 },
    ]);
    store.set(undoActionAtom);
    expect(store.get(nodesAtom)).toEqual(DEFAULT_NODES);
  });
});

describe('edge actions', () => {
  beforeEach(() => localStorage.clear());

  const labelOf = (store: ReturnType<typeof createStore>) => store.get(edgesAtom).find((e) => e.id === 1)?.label;

  test('merges label typing within one focus into one undo step', () => {
    const store = createStore();
    store.set(updateEdgeLabelActionAtom, { edgeId: 1, label: 'H', historyKey: 'edit:1' });
    store.set(updateEdgeLabelActionAtom, { edgeId: 1, label: 'HTTP', historyKey: 'edit:1' });
    store.set(updateEdgeLabelActionAtom, { edgeId: 1, label: 'HTTPS', historyKey: 'edit:2' });
    expect(labelOf(store)).toBe('HTTPS');
    store.set(undoActionAtom);
    expect(labelOf(store)).toBe('HTTP');
    store.set(undoActionAtom);
    expect(store.get(edgesAtom)).toEqual(DEFAULT_EDGES);
  });

  test('deletes an edge, and undo restores it', () => {
    const store = createStore();
    store.set(deleteEdgeActionAtom, 1);
    expect(store.get(edgesAtom).some((e) => e.id === 1)).toBe(false);
    expect(store.get(edgesAtom)).toHaveLength(DEFAULT_EDGES.length - 1);
    store.set(undoActionAtom);
    expect(store.get(edgesAtom)).toEqual(DEFAULT_EDGES);
  });
});

describe('keyboard nudge', () => {
  beforeEach(() => localStorage.clear());

  test('moves a group with what lies inside it, as one undo step per key', () => {
    const store = createStore();
    const node = { type: 'service', label: '', meta: '', tag: '' } as const;
    store.set(nodesAtom, [
      { ...node, id: 1, type: 'group', x: 0, y: 0 },
      { ...node, id: 2, x: 28, y: 28 },
      { ...node, id: 3, x: 560, y: 0 },
    ]);
    store.set(
      nodeSizesAtom,
      new Map([
        [1, { width: 280, height: 280 }],
        [2, { width: 130, height: 60 }],
        [3, { width: 130, height: 60 }],
      ]),
    );
    store.set(selectedNodeIdAtom, 1);
    store.set(nudgeNodesActionAtom, { x: 28, y: 0, historyKey: 'nudge:1' });
    store.set(nudgeNodesActionAtom, { x: 28, y: 0, historyKey: 'nudge:1' });
    expect(store.get(nodesAtom).map((n) => n.x)).toEqual([56, 84, 560]);
    store.set(undoActionAtom);
    expect(store.get(nodesAtom).map((n) => n.x)).toEqual([0, 28, 560]);
  });
});
