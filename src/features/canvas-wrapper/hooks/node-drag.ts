import { useSetAtom, useStore } from 'jotai';
import { useCallback, useRef } from 'react';
import { zoomAtom } from '@/stores/canvas';
import { updateNodeActionAtom } from '@/stores/diagram';
import type { DiagramNode } from '@/types';

type DragRef = {
  nodeId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  historyKey: string;
};

export type StartDrag = (e: PointerEvent, node: DiagramNode) => void;

export const useNodeDrag = () => {
  const store = useStore();
  const updateNode = useSetAtom(updateNodeActionAtom);
  const dragRef = useRef<DragRef | null>(null);

  const startDrag = useCallback<StartDrag>((e: PointerEvent, node: DiagramNode) => {
    dragRef.current = {
      nodeId: node.id,
      startX: e.clientX,
      startY: e.clientY,
      originX: node.x,
      originY: node.y,
      historyKey: `drag:${e.timeStamp}`,
    };
  }, []);

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) {
        return;
      }
      const zoom = store.get(zoomAtom);
      const dx = (e.clientX - drag.startX) / zoom;
      const dy = (e.clientY - drag.startY) / zoom;
      updateNode({
        nodeId: drag.nodeId,
        updater: (n) => ({ ...n, x: drag.originX + dx, y: drag.originY + dy }),
        historyKey: drag.historyKey,
      });
    },
    [store, updateNode],
  );

  const onPointerUp = useCallback(() => {
    dragRef.current = null;
  }, []);

  return { startDrag, onPointerMove, onPointerUp, dragRef };
};
