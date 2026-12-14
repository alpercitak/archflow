import { useSetAtom } from 'jotai';
import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useRef } from 'react';
import { panByActionAtom, zoomAtActionAtom } from '@/stores/canvas';
import type { Position } from '@/types';

const spread = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Position, b: Position): Position => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

// Two fingers pan and zoom the canvas.
export const useCanvasPinch = (wrapperRef: RefObject<HTMLDivElement | null>) => {
  const panBy = useSetAtom(panByActionAtom);
  const zoomAt = useSetAtom(zoomAtActionAtom);
  const touchesRef = useRef(new Map<number, Position>());

  /** Records a finger. Returns true when it is not the first one, so it must not start a drag or pan. */
  const addTouch = useCallback((e: ReactPointerEvent) => {
    if (e.pointerType !== 'touch') {
      return false;
    }
    // A primary pointer starts a new gesture; drop anything left from a missed release.
    if (e.isPrimary) {
      touchesRef.current.clear();
    }
    touchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    return touchesRef.current.size > 1;
  }, []);

  /** Returns true while pinching. */
  const moveTouch = useCallback(
    (e: PointerEvent) => {
      const touches = touchesRef.current;
      if (!touches.has(e.pointerId)) {
        return false;
      }
      const [a, b] = touches.values();
      touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [c, d] = touches.values();
      const rect = wrapperRef.current?.getBoundingClientRect();
      if (!a || !b || !c || !d || !rect) {
        return false;
      }
      const from = middle(a, b);
      const to = middle(c, d);
      panBy({ x: to.x - from.x, y: to.y - from.y });
      const before = spread(a, b);
      if (before > 0) {
        zoomAt({ factor: spread(c, d) / before, x: to.x - rect.left, y: to.y - rect.top });
      }
      return true;
    },
    [wrapperRef, panBy, zoomAt],
  );

  const removeTouch = useCallback((e: PointerEvent) => {
    touchesRef.current.delete(e.pointerId);
  }, []);

  return { addTouch, moveTouch, removeTouch };
};
