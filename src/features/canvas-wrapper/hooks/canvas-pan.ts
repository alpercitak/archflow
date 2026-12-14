import { useSetAtom } from 'jotai';
import { type PointerEvent as ReactPointerEvent, useCallback, useRef } from 'react';
import { panXAtom, panYAtom } from '@/stores/canvas';

type PanRef = {
  lastX: number;
  lastY: number;
};

export const useCanvasPan = () => {
  const setPanX = useSetAtom(panXAtom);
  const setPanY = useSetAtom(panYAtom);
  const panRef = useRef<PanRef | null>(null);

  const startPan = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    panRef.current = { lastX: e.clientX, lastY: e.clientY };
  }, []);

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const pan = panRef.current;
      if (!pan) {
        return;
      }
      setPanX((x) => x + e.clientX - pan.lastX);
      setPanY((y) => y + e.clientY - pan.lastY);
      panRef.current = { lastX: e.clientX, lastY: e.clientY };
    },
    [setPanX, setPanY],
  );

  const onPointerUp = useCallback(() => {
    panRef.current = null;
  }, []);

  return { startPan, onPointerMove, onPointerUp };
};
