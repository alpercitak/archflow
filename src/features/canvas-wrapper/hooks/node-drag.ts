import { useSetAtom, useStore } from 'jotai';
import { useCallback, useRef } from 'react';
import { zoomAtom } from '@/stores/canvas';
import {
  moveNodesActionAtom,
  nodeSizesAtom,
  nodesAtom,
  selectedNodeIdAtom,
  selectedNodeIdsAtom,
  selectedNodesAtom,
  updateNodeActionAtom,
} from '@/stores/diagram';
import type { DiagramNode, Position } from '@/types';
import { groupContents } from '@/utils/group-contents';
import { snapToGrid } from '@/utils/snap-to-grid';
import { DRAG_THRESHOLD_PX, GRID_SIZE, GROUP_MIN_SIZE } from '../constants';

type DragRef = {
  nodeId: number;
  startX: number;
  startY: number;
  origins: ReadonlyArray<{ id: number } & Position>;
  moved: boolean;
  historyKey: string;
  // The group's size when the drag started, when its corner is being dragged to resize it.
  resize?: { width: number; height: number };
};

export type StartDrag = (e: PointerEvent, node: DiagramNode) => void;
export type StartResize = StartDrag;

export const useNodeDrag = () => {
  const store = useStore();
  const moveNodes = useSetAtom(moveNodesActionAtom);
  const selectNode = useSetAtom(selectedNodeIdAtom);
  const updateNode = useSetAtom(updateNodeActionAtom);
  const dragRef = useRef<DragRef | null>(null);

  // A selected node drags the whole selection with it; any other node becomes the selection.
  // Groups also carry whatever lies inside them.
  const startDrag = useCallback<StartDrag>(
    (e: PointerEvent, node: DiagramNode) => {
      if (!store.get(selectedNodeIdsAtom).has(node.id)) {
        selectNode(node.id);
      }
      const selected = store.get(selectedNodesAtom);
      const carried = groupContents(store.get(nodesAtom), store.get(nodeSizesAtom), selected);
      dragRef.current = {
        nodeId: node.id,
        startX: e.clientX,
        startY: e.clientY,
        origins: [...selected, ...carried].map(({ id, x, y }) => ({ id, x, y })),
        moved: false,
        historyKey: `drag:${e.timeStamp}`,
      };
    },
    [store, selectNode],
  );

  const startResize = useCallback<StartResize>(
    (e: PointerEvent, node: DiagramNode) => {
      const size = store.get(nodeSizesAtom).get(node.id);
      if (!size) {
        return;
      }
      selectNode(node.id);
      dragRef.current = {
        nodeId: node.id,
        startX: e.clientX,
        startY: e.clientY,
        origins: [{ id: node.id, x: node.x, y: node.y }],
        moved: false,
        historyKey: `resize:${e.timeStamp}`,
        resize: size,
      };
    },
    [store, selectNode],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) {
        return;
      }
      const zoom = store.get(zoomAtom);
      const travelX = e.clientX - drag.startX;
      const travelY = e.clientY - drag.startY;
      if (!drag.moved && Math.hypot(travelX, travelY) < DRAG_THRESHOLD_PX) {
        return;
      }
      drag.moved = true;
      let dx = travelX / zoom;
      let dy = travelY / zoom;
      const { resize } = drag;
      if (resize) {
        // The dragged corner lands on the grid. Alt sizes freely.
        const fit = (start: number, length: number, min: number) =>
          Math.max(min, e.altKey ? length : snapToGrid(start + length, GRID_SIZE) - start);
        for (const { id, x, y } of drag.origins) {
          updateNode({
            nodeId: id,
            updater: (node) => ({
              ...node,
              width: fit(x, resize.width + dx, GROUP_MIN_SIZE.width),
              height: fit(y, resize.height + dy, GROUP_MIN_SIZE.height),
            }),
            historyKey: drag.historyKey,
          });
        }
        return;
      }
      // The grabbed node lands on the grid and the rest keep their offsets from it. Alt places freely.
      const grabbed = drag.origins.find(({ id }) => id === drag.nodeId);
      if (grabbed && !e.altKey) {
        dx = snapToGrid(grabbed.x + dx, GRID_SIZE) - grabbed.x;
        dy = snapToGrid(grabbed.y + dy, GRID_SIZE) - grabbed.y;
      }
      moveNodes({
        positions: new Map(drag.origins.map(({ id, x, y }) => [id, { x: x + dx, y: y + dy }])),
        historyKey: drag.historyKey,
      });
    },
    [store, moveNodes, updateNode],
  );

  // A click without movement on one of several selected nodes narrows the selection to it.
  const onPointerUp = useCallback(() => {
    const drag = dragRef.current;
    if (drag && !drag.moved) {
      selectNode(drag.nodeId);
    }
    dragRef.current = null;
  }, [selectNode]);

  return { startDrag, startResize, onPointerMove, onPointerUp, dragRef };
};
