import { useSetAtom } from 'jotai';
import { type DragEvent, type PointerEvent as ReactPointerEvent, type RefObject, useEffect } from 'react';
import { contextMenuAtom } from '@/stores/context-menu';
import { cursorWorldAtom } from '@/stores/cursor';
import { addNodeActionAtom, cancelConnectingActionAtom, selectedNodeIdAtom } from '@/stores/diagram';
import { showToastAtom } from '@/stores/toast';
import { isNodeTemplate } from '@/utils/diagram-guards';
import { snapToGrid } from '@/utils/snap-to-grid';
import { DROP_OFFSET, GRID_SIZE } from '../constants';
import { useBoxSelect } from './box-select';
import { useCanvasCoords } from './canvas-coords';
import { useCanvasPan } from './canvas-pan';
import { useCanvasPinch } from './canvas-pinch';
import { useNodeDrag } from './node-drag';

export const useCanvasEvents = (wrapperRef: RefObject<HTMLDivElement | null>) => {
  const { startDrag, startResize, onPointerMove: dragMove, onPointerUp: dragUp, dragRef } = useNodeDrag();
  const { startPan, onPointerMove: panMove, onPointerUp: panUp } = useCanvasPan();
  const { addTouch, moveTouch, removeTouch } = useCanvasPinch(wrapperRef);
  const { canvasCoords } = useCanvasCoords(wrapperRef);
  const { startBox, onPointerMove: boxMove, onPointerUp: boxUp } = useBoxSelect(canvasCoords);

  const setContextMenu = useSetAtom(contextMenuAtom);
  const setCursorWorld = useSetAtom(cursorWorldAtom);
  const setSelectedNodeId = useSetAtom(selectedNodeIdAtom);
  const cancelConnecting = useSetAtom(cancelConnectingActionAtom);
  const addNode = useSetAtom(addNodeActionAtom);
  const showToast = useSetAtom(showToastAtom);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (moveTouch(e)) {
        return;
      }
      dragMove(e);
      panMove(e);
      boxMove(e);
      setCursorWorld(canvasCoords(e.clientX, e.clientY));
    };

    const onPointerUp = (e: PointerEvent) => {
      removeTouch(e);
      dragUp();
      panUp();
      boxUp();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [panUp, dragMove, setCursorWorld, panMove, dragUp, boxMove, boxUp, canvasCoords, moveTouch, removeTouch]);

  // Runs before node and port handlers, so a second finger starts a pinch instead of a drag or connection.
  const onPointerDownCapture = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (addTouch(e)) {
      e.stopPropagation();
      dragUp();
      panUp();
      boxUp();
    }
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    if (dragRef.current) {
      return;
    }
    cancelConnecting();
    if (e.shiftKey && e.button === 0) {
      startBox(e);
    } else {
      setSelectedNodeId(null);
      // The right button is for the context menu.
      if (e.button !== 2) {
        startPan(e);
      }
    }
    e.preventDefault();
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('text/plain');
    if (!raw) return;
    let item: unknown;
    try {
      item = JSON.parse(raw);
    } catch {
      showToast('Drop failed');
      return;
    }
    if (!isNodeTemplate(item)) {
      showToast('Drop failed');
      return;
    }
    const pos = canvasCoords(e.clientX, e.clientY);
    const snap = (value: number) => (e.altKey ? value : snapToGrid(value, GRID_SIZE));
    addNode({ item, x: snap(pos.x - DROP_OFFSET.x), y: snap(pos.y - DROP_OFFSET.y) });
  };

  return { startDrag, startResize, onPointerDown, onPointerDownCapture, onDrop };
};
