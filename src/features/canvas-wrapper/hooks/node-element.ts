import { useAtom, useSetAtom } from 'jotai';
import { type MouseEvent, type PointerEvent as ReactPointerEvent, useLayoutEffect, useRef } from 'react';
import { contextMenuAtom } from '@/stores/context-menu';
import {
  forgetNodeActionAtom,
  selectedNodeIdsAtom,
  setNodeSizeActionAtom,
  toggleNodeSelectionActionAtom,
} from '@/stores/diagram';
import { forgetSimNodeActionAtom } from '@/stores/simulation';
import type { DiagramNode } from '@/types';
import type { StartDrag } from './node-drag';
import { useNodeKeyboard } from './node-keyboard';

/** Size reporting, selection, dragging, keyboard handling and the context menu of one node on the canvas. */
export const useNodeElement = (node: DiagramNode, startDrag: StartDrag) => {
  const [selectedNodeIds, setSelectedNodeIds] = useAtom(selectedNodeIdsAtom);
  const toggleSelection = useSetAtom(toggleNodeSelectionActionAtom);
  const setContextMenu = useSetAtom(contextMenuAtom);
  const setNodeSize = useSetAtom(setNodeSizeActionAtom);
  const forgetNode = useSetAtom(forgetNodeActionAtom);
  const forgetSimNode = useSetAtom(forgetSimNodeActionAtom);
  const ref = useRef<HTMLDivElement>(null);
  const { onFocus, onKeyDown } = useNodeKeyboard(node);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const report = () => setNodeSize({ nodeId: node.id, width: el.offsetWidth, height: el.offsetHeight });
    report();
    const observer = new ResizeObserver(report);
    observer.observe(el);
    return () => {
      observer.disconnect();
      forgetNode(node.id);
      forgetSimNode(node.id);
    };
  }, [node.id, setNodeSize, forgetNode, forgetSimNode]);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) {
      return;
    }
    if (e.shiftKey || e.metaKey) {
      // Kept from the canvas, which would clear the selection or start a pan.
      e.stopPropagation();
      e.preventDefault();
      setContextMenu(null);
      toggleSelection(node.id);
      return;
    }
    startDrag(e.nativeEvent, node);
  };

  const onContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!selectedNodeIds.has(node.id)) {
      setSelectedNodeIds(new Set([node.id]));
    }
    setContextMenu({ x: event.clientX, y: event.clientY, nodeId: node.id });
  };

  return { ref, selected: selectedNodeIds.has(node.id), onPointerDown, onContextMenu, onFocus, onKeyDown };
};
