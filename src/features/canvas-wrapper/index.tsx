import clsx from 'clsx';
import { useAtomValue, useSetAtom } from 'jotai';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { canvasSizeAtom, panXAtom, panYAtom, zoomAtom } from '@/stores/canvas';
import { nodesAtom } from '@/stores/diagram';
import EdgeConnector from './components/edge-connector';
import EdgeLayer from './components/edge-layer';
import GroupItem from './components/group-item';
import NodeItem from './components/node-item';
import SelectionBox from './components/selection-box';
import { GRID_SIZE } from './constants';
import { useCanvasEvents } from './hooks/canvas-events';
import { useCanvasZoom } from './hooks/canvas-zoom';
import { useKeyboardShortcuts } from './hooks/keyboard-shortcuts';
import styles from './index.module.css';

export default function CanvasWrapper() {
  const [mounted, setMounted] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useKeyboardShortcuts();
  const { startDrag, startResize, onPointerDown, onPointerDownCapture, onDrop } = useCanvasEvents(wrapperRef);
  useCanvasZoom(wrapperRef);

  const zoom = useAtomValue(zoomAtom);
  const panX = useAtomValue(panXAtom);
  const panY = useAtomValue(panYAtom);
  const nodes = useAtomValue(nodesAtom);

  const canvasStyle: CSSProperties = {
    transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
  };

  // The dots move with the canvas, so snapped nodes line up with them. Each dot sits 1px into its tile.
  const gridStyle: CSSProperties = {
    backgroundSize: `${GRID_SIZE * zoom}px ${GRID_SIZE * zoom}px`,
    backgroundPosition: `${panX - 1}px ${panY - 1}px`,
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  const setCanvasSize = useSetAtom(canvasSizeAtom);
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return;
    }
    const observer = new ResizeObserver(() =>
      setCanvasSize({ width: wrapper.clientWidth, height: wrapper.clientHeight }),
    );
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [setCanvasSize]);

  return (
    <div
      ref={wrapperRef}
      className={clsx(styles['canvas-wrapper'], styles['canvas-wrapper--panning'])}
      style={gridStyle}
      data-canvas-viewport
      onPointerDown={onPointerDown}
      onPointerDownCapture={onPointerDownCapture}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
    >
      <div className={styles['canvas-wrapper__canvas']} style={canvasStyle}>
        {/* Groups come first so that connections and nodes draw over them. */}
        {nodes.map((node) =>
          node.type === 'group' ? (
            <GroupItem key={node.id} node={node} startDrag={startDrag} startResize={startResize} />
          ) : null,
        )}
        <EdgeConnector />
        {mounted && <EdgeLayer />}
        {nodes.map((node) =>
          node.type === 'group' ? null : <NodeItem key={node.id} node={node} startDrag={startDrag} />,
        )}
        <SelectionBox />
      </div>
    </div>
  );
}
