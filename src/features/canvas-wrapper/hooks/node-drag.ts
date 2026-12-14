import { useSetAtom, useStore } from 'jotai';
import { useCallback, useRef } from 'react';
import { zoomAtom } from '@/stores/canvas';
import { moveNodesActionAtom, selectedNodeIdAtom, selectedNodeIdsAtom, selectedNodesAtom } from '@/stores/diagram';
import type { DiagramNode, Position } from '@/types';
import { snapToGrid } from '@/utils/snap-to-grid';
import { DRAG_THRESHOLD_PX, GRID_SIZE } from '../constants';

type DragRef = {
  nodeId: number;
  startX: number;
  startY: number;
  origins: ReadonlyArray<{ id: number } & Position>;
  moved: boolean;
  historyKey: string;
};

export type StartDrag = (e: PointerEvent, node: DiagramNode) => void;

export const useNodeDrag = () => {
  const store = useStore();
  const moveNodes = useSetAtom(moveNodesActionAtom);
  const selectNode = useSetAtom(selectedNodeIdAtom);
  const dragRef = useRef<DragRef | null>(null);

  // A selected node drags the whole selection with it; any other node becomes the selection.
  const startDrag = useCallback<StartDrag>(
    (e: PointerEvent, node: DiagramNode) => {
      if (!store.get(selectedNodeIdsAtom).has(node.id)) {
        selectNode(node.id);
      }
      dragRef.current = {
        nodeId: node.id,
        startX: e.clientX,
        startY: e.clientY,
        origins: store.get(selectedNodesAtom).map(({ id, x, y }) => ({ id, x, y })),
        moved: false,
        historyKey: `drag:${e.timeStamp}`,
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
    [store, moveNodes],
  );

  // A click without movement on one of several selected nodes narrows the selection to it.
  const onPointerUp = useCallback(() => {
    const drag = dragRef.current;
    if (drag && !drag.moved) {
      selectNode(drag.nodeId);
    }
    dragRef.current = null;
  }, [selectNode]);

  return { startDrag, onPointerMove, onPointerUp, dragRef };
};
