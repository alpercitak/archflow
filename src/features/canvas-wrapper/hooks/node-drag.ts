import { useSetAtom, useStore } from 'jotai';
import { useCallback, useRef } from 'react';
import { zoomAtom } from '@/stores/canvas';
import { moveNodesActionAtom, selectedNodeIdAtom, selectedNodeIdsAtom, selectedNodesAtom } from '@/stores/diagram';
import type { DiagramNode, Position } from '@/types';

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
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      if (!drag.moved && dx === 0 && dy === 0) {
        return;
      }
      drag.moved = true;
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
