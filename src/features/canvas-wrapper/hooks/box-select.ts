import { useSetAtom, useStore } from 'jotai';
import { useCallback, useRef } from 'react';
import { selectedNodeIdsAtom, selectInBoxActionAtom, selectionBoxAtom } from '@/stores/diagram';
import type { Position } from '@/types';

type BoxRef = {
  start: Position;
  base: ReadonlySet<number>;
};

export const useBoxSelect = (canvasCoords: (clientX: number, clientY: number) => Position) => {
  const store = useStore();
  const selectInBox = useSetAtom(selectInBoxActionAtom);
  const setSelectionBox = useSetAtom(selectionBoxAtom);
  const boxRef = useRef<BoxRef | null>(null);

  const startBox = useCallback(
    (e: { clientX: number; clientY: number }) => {
      boxRef.current = { start: canvasCoords(e.clientX, e.clientY), base: store.get(selectedNodeIdsAtom) };
    },
    [store, canvasCoords],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const box = boxRef.current;
      if (!box) {
        return;
      }
      selectInBox({ a: box.start, b: canvasCoords(e.clientX, e.clientY), base: box.base });
    },
    [canvasCoords, selectInBox],
  );

  const onPointerUp = useCallback(() => {
    boxRef.current = null;
    setSelectionBox(null);
  }, [setSelectionBox]);

  return { startBox, onPointerMove, onPointerUp };
};
