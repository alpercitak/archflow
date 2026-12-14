import { type Atom, atom } from 'jotai';
import { atomWithStorage, createJSONStorage } from 'jotai/utils';
import { contextMenuAtom } from '@/stores/context-menu';
import { showToastAtom } from '@/stores/toast';
import type { ConnectingState, DiagramEdge, DiagramNode, Port, Position } from '@/types';
import { hasUniqueIds, isEdge, isNode } from '@/utils/diagram-guards';
import { groupBounds } from '@/utils/group-bounds';
import { groupContents } from '@/utils/group-contents';
import { getRandomNodePosition } from '@/utils/node-position';
import { getNodeTag } from '@/utils/node-tag';
import { nodesInBox } from '@/utils/nodes-in-box';
import { snapToGrid } from '@/utils/snap-to-grid';
import {
  DEFAULT_EDGES,
  DEFAULT_NODES,
  GRID_SIZE,
  GROUP_DEFAULT_SIZE,
  GROUP_PADDING,
  HISTORY_LIMIT,
  PERSIST_DELAY_MS,
} from './constants';
import type { AddNodeArgs, DiagramSnapshot, NodeSize, UpdateNodeArgs } from './index.types';

const getNextId = (items: Array<DiagramNode | DiagramEdge>): number => {
  if (items.length === 0) {
    return 1;
  }
  const ids = items.map((n) => n.id);
  return Math.max(...ids) + 1;
};

// Writes are delayed so a drag or typing burst saves once; pending writes are flushed when the page is hidden.
const validatedStorage = <T extends { id: number }>(isItem: (value: unknown) => value is T) => {
  const storage = createJSONStorage<Array<T>>(() => localStorage);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let flush = () => {};
  addEventListener('pagehide', () => flush());
  return {
    ...storage,
    getItem: (key: string, initialValue: Array<T>) => {
      const value: unknown = storage.getItem(key, initialValue);
      if (value !== initialValue && Array.isArray(value) && value.every(isItem) && hasUniqueIds(value)) {
        return value;
      }
      // The next edit overwrites the stored value, so keep a copy of data that could not be loaded.
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          localStorage.setItem(`${key}:backup`, raw);
        } catch {
          // Storage is full; loading the example matters more than the copy.
        }
      }
      return initialValue;
    },
    setItem: (key: string, value: Array<T>) => {
      clearTimeout(timer);
      flush = () => {
        clearTimeout(timer);
        flush = () => {};
        storage.setItem(key, value);
      };
      timer = setTimeout(flush, PERSIST_DELAY_MS);
    },
  };
};

// history

const pastAtom = atom<Array<DiagramSnapshot>>([]);
const futureAtom = atom<Array<DiagramSnapshot>>([]);
const lastHistoryKeyAtom = atom<string | null>(null);

// Records the current diagram as an undo step. Consecutive calls with the same key merge into one step.
const checkpointActionAtom = atom(null, (get, set, key: string | null = null) => {
  if (key !== null && key === get(lastHistoryKeyAtom)) {
    return;
  }
  set(lastHistoryKeyAtom, key);
  set(pastAtom, (prev) => [...prev, { nodes: get(nodesAtom), edges: get(edgesAtom) }].slice(-HISTORY_LIMIT));
  set(futureAtom, []);
});

const restoreActionAtom = atom(null, (get, set, direction: 'undo' | 'redo') => {
  const [fromAtom, toAtom] = direction === 'undo' ? [pastAtom, futureAtom] : [futureAtom, pastAtom];
  const snapshot = get(fromAtom).at(-1);
  if (!snapshot) {
    return;
  }
  set(fromAtom, (prev) => prev.slice(0, -1));
  set(toAtom, (prev) => [...prev, { nodes: get(nodesAtom), edges: get(edgesAtom) }]);
  set(lastHistoryKeyAtom, null);
  set(nodesAtom, snapshot.nodes);
  set(edgesAtom, snapshot.edges);
  set(pendingConnectionAtom, null);
  set(contextMenuAtom, null);
});

export const undoActionAtom = atom(null, (_, set) => set(restoreActionAtom, 'undo'));
export const redoActionAtom = atom(null, (_, set) => set(restoreActionAtom, 'redo'));

// nodes

const nodeAtomCache = new Map<number, Atom<DiagramNode | undefined>>();

export const nodeByIdAtom = (id: number) => {
  let nodeAtom = nodeAtomCache.get(id);
  if (!nodeAtom) {
    nodeAtom = atom((get) => get(nodesAtom).find((n) => n.id === id));
    nodeAtomCache.set(id, nodeAtom);
  }
  return nodeAtom;
};

export const nodesAtom = atomWithStorage<Array<DiagramNode>>(
  'archflow:nodes',
  DEFAULT_NODES,
  validatedStorage(isNode),
  { getOnInit: true },
);

export const selectedNodeIdsAtom = atom<ReadonlySet<number>>(new Set<number>());

// Skips ids that undo or import removed from the diagram.
export const selectedNodesAtom = atom((get) => {
  const ids = get(selectedNodeIdsAtom);
  return get(nodesAtom).filter((node) => ids.has(node.id));
});

// The one selected node, or null when none or several are. Setting it replaces the whole selection.
export const selectedNodeIdAtom = atom(
  (get) => {
    const [first, second] = get(selectedNodesAtom);
    return first && !second ? first.id : null;
  },
  (_, set, nodeId: number | null) => set(selectedNodeIdsAtom, new Set(nodeId === null ? [] : [nodeId])),
);

export const toggleNodeSelectionActionAtom = atom(null, (_, set, nodeId: number) => {
  set(selectedNodeIdsAtom, (prev) => {
    const next = new Set(prev);
    if (!next.delete(nodeId)) {
      next.add(nodeId);
    }
    return next;
  });
});

export const selectAllNodesActionAtom = atom(null, (get, set) => {
  set(selectedNodeIdsAtom, new Set(get(nodesAtom).map((node) => node.id)));
});

export const addNodeActionAtom = atom(null, (get, set, { item, x, y, width, height }: AddNodeArgs) => {
  const newNode: DiagramNode = {
    id: getNextId(get(nodesAtom)),
    type: item.type,
    label: item.label,
    meta: item.meta,
    tag: item.tag ?? getNodeTag(item.type),
    x: x ?? getRandomNodePosition(),
    y: y ?? getRandomNodePosition(),
    width,
    height,
  };
  set(checkpointActionAtom);
  set(nodesAtom, (prev) => [...prev, newNode]);
  set(selectedNodeIdAtom, newNode.id);
  return newNode;
});

// Wraps the selected nodes in a group box, or places an empty one when nothing is selected.
export const addGroupActionAtom = atom(null, (get, set) => {
  const selected = get(selectedNodesAtom);
  const box =
    selected.length > 0
      ? groupBounds(selected, get(nodeSizesAtom), GROUP_PADDING, GRID_SIZE)
      : {
          x: snapToGrid(getRandomNodePosition(), GRID_SIZE),
          y: snapToGrid(getRandomNodePosition(), GRID_SIZE),
          ...GROUP_DEFAULT_SIZE,
        };
  set(addNodeActionAtom, { item: { type: 'group', label: 'Group', meta: '' }, ...box });
});

export const updateNodeActionAtom = atom(null, (_, set, { nodeId, updater, historyKey }: UpdateNodeArgs) => {
  set(checkpointActionAtom, historyKey);
  set(nodesAtom, (current) => current.map((node) => (node.id === nodeId ? updater(node) : node)));
});

// The rectangle being dragged out on the canvas, in canvas coordinates.
export const selectionBoxAtom = atom<{ a: Position; b: Position } | null>(null);

// `base` is what was selected when the box started; the box adds to it.
export const selectInBoxActionAtom = atom(
  null,
  (get, set, { a, b, base }: { a: Position; b: Position; base: ReadonlySet<number> }) => {
    set(selectionBoxAtom, { a, b });
    set(selectedNodeIdsAtom, new Set([...base, ...nodesInBox(get(nodesAtom), get(nodeSizesAtom), a, b)]));
  },
);

export const moveNodesActionAtom = atom(
  null,
  (_, set, { positions, historyKey }: { positions: ReadonlyMap<number, Position>; historyKey: string }) => {
    set(checkpointActionAtom, historyKey);
    set(nodesAtom, (current) => current.map((node) => ({ ...node, ...positions.get(node.id) })));
  },
);

// Moves the selection by an offset. As when dragging, groups carry whatever lies inside them.
export const nudgeNodesActionAtom = atom(null, (get, set, { x, y, historyKey }: Position & { historyKey: string }) => {
  const selected = get(selectedNodesAtom);
  const carried = groupContents(get(nodesAtom), get(nodeSizesAtom), selected);
  const positions = new Map([...selected, ...carried].map((node) => [node.id, { x: node.x + x, y: node.y + y }]));
  set(moveNodesActionAtom, { positions, historyKey });
});

// Copies keep the connections among themselves, not those to the rest of the diagram.
export const duplicateNodesActionAtom = atom(null, (get, set, nodeIds: ReadonlyArray<number>) => {
  const nodes = get(nodesAtom);
  const originals = nodes.filter((node) => nodeIds.includes(node.id));

  if (originals.length === 0) {
    return;
  }

  const firstNodeId = getNextId(nodes);
  const copyIds = new Map(originals.map((node, index) => [node.id, firstNodeId + index]));
  const copies = originals.map((node, index) => ({
    ...node,
    id: firstNodeId + index,
    label: `${node.label} copy`,
    x: node.x + 30,
    y: node.y + 30,
  }));

  const edges = get(edgesAtom);
  let edgeId = getNextId(edges);
  const edgeCopies = edges.flatMap((edge) => {
    const from = copyIds.get(edge.from);
    const to = copyIds.get(edge.to);
    return from === undefined || to === undefined ? [] : [{ ...edge, id: edgeId++, from, to }];
  });

  set(checkpointActionAtom);
  set(nodesAtom, (prev) => [...prev, ...copies]);
  set(edgesAtom, (prev) => [...prev, ...edgeCopies]);
  set(selectedNodeIdsAtom, new Set(copyIds.values()));
  set(contextMenuAtom, null);

  set(showToastAtom, copies.length === 1 ? 'Node duplicated' : `${copies.length} nodes duplicated`);
});

export const deleteNodesActionAtom = atom(null, (get, set, nodeIds: ReadonlyArray<number>) => {
  const ids = new Set(nodeIds);
  set(checkpointActionAtom);
  set(nodesAtom, (prev) => prev.filter((node) => !ids.has(node.id)));
  set(edgesAtom, (prev) => prev.filter((edge) => !ids.has(edge.from) && !ids.has(edge.to)));
  set(selectedNodeIdsAtom, (prev) => new Set([...prev].filter((id) => !ids.has(id))));

  const pending = get(pendingConnectionAtom);
  if (pending && ids.has(pending.nodeId)) {
    set(pendingConnectionAtom, null);
  }

  set(showToastAtom, ids.size === 1 ? 'Node deleted' : `${ids.size} nodes deleted`);
  set(contextMenuAtom, null);
});

export const nodeSizesAtom = atom<ReadonlyMap<number, NodeSize>>(new Map());

export const setNodeSizeActionAtom = atom(
  null,
  (get, set, { nodeId, width, height }: { nodeId: number } & NodeSize) => {
    const current = get(nodeSizesAtom).get(nodeId);
    if (current?.width === width && current.height === height) {
      return;
    }
    set(nodeSizesAtom, (prev) => new Map(prev).set(nodeId, { width, height }));
  },
);

// Called when a node leaves the canvas (delete, undo, import) so per-node caches don't grow forever.
export const forgetNodeActionAtom = atom(null, (_, set, nodeId: number) => {
  nodeAtomCache.delete(nodeId);
  set(nodeSizesAtom, (prev) => {
    const next = new Map(prev);
    next.delete(nodeId);
    return next;
  });
});

// edges

export const edgesAtom = atomWithStorage<Array<DiagramEdge>>(
  'archflow:edges',
  DEFAULT_EDGES,
  validatedStorage(isEdge),
  { getOnInit: true },
);

export const updateEdgeLabelActionAtom = atom(
  null,
  (_, set, { edgeId, label, historyKey }: { edgeId: number; label: string; historyKey?: string }) => {
    set(checkpointActionAtom, historyKey);
    set(edgesAtom, (prev) => prev.map((edge) => (edge.id === edgeId ? { ...edge, label } : edge)));
  },
);

export const updateEdgeSettingsActionAtom = atom(
  null,
  (
    _,
    set,
    {
      edgeId,
      settings,
      historyKey,
    }: {
      edgeId: number;
      settings: Partial<Pick<DiagramEdge, 'sharePct' | 'retries' | 'timeoutMs' | 'breaker'>>;
      historyKey?: string;
    },
  ) => {
    set(checkpointActionAtom, historyKey);
    set(edgesAtom, (prev) => prev.map((edge) => (edge.id === edgeId ? { ...edge, ...settings } : edge)));
  },
);

export const deleteEdgeActionAtom = atom(null, (_, set, edgeId: number) => {
  set(checkpointActionAtom);
  set(edgesAtom, (prev) => prev.filter((edge) => edge.id !== edgeId));
  set(contextMenuAtom, null);
  set(showToastAtom, 'Connection deleted');
});

// connection

export const pendingConnectionAtom = atom<ConnectingState | null>(null);

export const startConnectingActionAtom = atom(null, (_, set, { nodeId, port }: { nodeId: number; port: Port }) => {
  set(pendingConnectionAtom, { nodeId, port });
  set(selectedNodeIdAtom, nodeId);
  set(contextMenuAtom, null);
  set(showToastAtom, 'Click another port to connect');
});

export const cancelConnectingActionAtom = atom(null, (_, set) => {
  set(pendingConnectionAtom, null);
});

export const finishConnectingActionAtom = atom(null, (get, set, payload: { toNodeId: number; toPort: Port }) => {
  const pending = get(pendingConnectionAtom);
  const edges = get(edgesAtom);

  if (!pending || pending.nodeId === payload.toNodeId) {
    set(pendingConnectionAtom, null);
    return;
  }

  const exists = edges.some((e) => e.from === pending.nodeId && e.to === payload.toNodeId);

  if (exists) {
    set(showToastAtom, 'Already connected');
  } else {
    const nextId = getNextId(edges);
    set(checkpointActionAtom);
    set(edgesAtom, (current) => [
      ...current,
      {
        id: nextId,
        from: pending.nodeId,
        fromPort: pending.port,
        to: payload.toNodeId,
        toPort: payload.toPort,
        label: '',
      },
    ]);
    set(showToastAtom, 'Connected!');
  }

  set(pendingConnectionAtom, null);
});

export const replaceDiagramActionAtom = atom(null, (_, set, { nodes, edges }: DiagramSnapshot) => {
  set(checkpointActionAtom);
  set(nodesAtom, nodes);
  set(edgesAtom, edges);
  set(selectedNodeIdAtom, null);
  set(pendingConnectionAtom, null);
  set(contextMenuAtom, null);
});
