import { useSetAtom, useStore } from 'jotai';
import { type FocusEvent, type KeyboardEvent, useRef } from 'react';
import { panByActionAtom, zoomAtom } from '@/stores/canvas';
import { contextMenuAtom } from '@/stores/context-menu';
import {
  finishConnectingActionAtom,
  nodeSizesAtom,
  nudgeNodesActionAtom,
  pendingConnectionAtom,
  selectedNodeIdAtom,
  selectedNodeIdsAtom,
  toggleNodeSelectionActionAtom,
  updateNodeActionAtom,
} from '@/stores/diagram';
import type { DiagramNode, Position } from '@/types';
import { revealDelta } from '@/utils/reveal-delta';
import { FINE_NUDGE_PX, GRID_SIZE, GROUP_MIN_SIZE, REVEAL_MARGIN_PX } from '../constants';

const ARROWS: Partial<Record<string, Position>> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

/** Selecting, connecting, moving, resizing and the context menu of one focused node. */
export const useNodeKeyboard = (node: DiagramNode) => {
  const store = useStore();
  const selectNode = useSetAtom(selectedNodeIdAtom);
  const toggleSelection = useSetAtom(toggleNodeSelectionActionAtom);
  const finishConnecting = useSetAtom(finishConnectingActionAtom);
  const nudgeNodes = useSetAtom(nudgeNodesActionAtom);
  const updateNode = useSetAtom(updateNodeActionAtom);
  const setContextMenu = useSetAtom(contextMenuAtom);
  const panBy = useSetAtom(panByActionAtom);
  // A held arrow key is one undo step.
  const historyKeyRef = useRef('');

  // `moved` is how far the element is about to move on screen, as it has not rendered there yet.
  const reveal = (element: HTMLElement, moved: Position = { x: 0, y: 0 }) => {
    const view = element.closest('[data-canvas-viewport]');
    if (!view) {
      return;
    }
    const { left, top, right, bottom } = element.getBoundingClientRect();
    const target = { left: left + moved.x, top: top + moved.y, right: right + moved.x, bottom: bottom + moved.y };
    panBy(revealDelta(target, view.getBoundingClientRect(), REVEAL_MARGIN_PX));
  };

  // Only for keyboard focus, so pressing a node with the pointer does not shift the canvas under it.
  const onFocus = (e: FocusEvent<HTMLElement>) => {
    if (e.currentTarget.matches(':focus-visible')) {
      reveal(e.currentTarget);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) {
        return;
      }
      const pending = store.get(pendingConnectionAtom);
      if (pending && node.type !== 'group') {
        finishConnecting({ toNodeId: node.id, toPort: 'left' });
        selectNode(node.id);
      } else if (e.shiftKey || e.metaKey || e.ctrlKey) {
        toggleSelection(node.id);
      } else {
        selectNode(node.id);
      }
      return;
    }

    if (e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) {
      e.preventDefault();
      if (!store.get(selectedNodeIdsAtom).has(node.id)) {
        selectNode(node.id);
      }
      const { left, bottom } = e.currentTarget.getBoundingClientRect();
      setContextMenu({ x: left, y: bottom, nodeId: node.id, returnFocus: e.currentTarget });
      return;
    }

    // Arrows act on the selection, so they do nothing on a node outside it.
    const direction = ARROWS[e.key];
    if (!direction || e.metaKey || e.ctrlKey || !store.get(selectedNodeIdsAtom).has(node.id)) {
      return;
    }
    e.preventDefault();
    if (!e.repeat) {
      historyKeyRef.current = `nudge:${e.timeStamp}`;
    }
    const historyKey = historyKeyRef.current;
    const step = e.altKey ? FINE_NUDGE_PX : GRID_SIZE;
    const x = direction.x * step;
    const y = direction.y * step;

    const size = store.get(nodeSizesAtom).get(node.id);
    if (node.type === 'group' && e.shiftKey && size) {
      updateNode({
        nodeId: node.id,
        updater: (current) => ({
          ...current,
          width: Math.max(GROUP_MIN_SIZE.width, size.width + x),
          height: Math.max(GROUP_MIN_SIZE.height, size.height + y),
        }),
        historyKey,
      });
      return;
    }

    nudgeNodes({ x, y, historyKey });
    const zoom = store.get(zoomAtom);
    reveal(e.currentTarget, { x: x * zoom, y: y * zoom });
  };

  return { onFocus, onKeyDown };
};
