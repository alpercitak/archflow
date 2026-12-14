import { useSetAtom } from 'jotai';
import { type RefObject, useEffect } from 'react';
import { panByActionAtom, zoomAtActionAtom } from '@/stores/canvas';
import { clamp } from '@/utils/clamp';
import { WHEEL_LINE_PX, WHEEL_ZOOM_MAX_DELTA, WHEEL_ZOOM_SPEED } from '../constants';

// Scrolling pans; a pinch (reported as ctrl + wheel) or ⌘/Ctrl + scroll zooms.
export const useCanvasZoom = (canvasWrapperRef: RefObject<HTMLDivElement | null>) => {
  const panBy = useSetAtom(panByActionAtom);
  const zoomAt = useSetAtom(zoomAtActionAtom);

  useEffect(() => {
    const wrapper = canvasWrapperRef.current;
    if (!wrapper) {
      return;
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1;
      if (!e.ctrlKey && !e.metaKey) {
        panBy({ x: -e.deltaX * unit, y: -e.deltaY * unit });
        return;
      }
      const rect = wrapper.getBoundingClientRect();
      const delta = clamp(e.deltaY * unit, -WHEEL_ZOOM_MAX_DELTA, WHEEL_ZOOM_MAX_DELTA);
      zoomAt({ factor: Math.exp(-delta * WHEEL_ZOOM_SPEED), x: e.clientX - rect.left, y: e.clientY - rect.top });
    };

    wrapper.addEventListener('wheel', onWheel, { passive: false });
    return () => wrapper.removeEventListener('wheel', onWheel);
  }, [canvasWrapperRef, panBy, zoomAt]);
};
