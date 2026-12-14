import { useSetAtom, useStore } from 'jotai';
import { useEffect } from 'react';
import { fitViewActionAtom, resetViewAtom } from '@/stores/canvas';
import { contextMenuAtom } from '@/stores/context-menu';
import {
  cancelConnectingActionAtom,
  deleteNodesActionAtom,
  duplicateNodesActionAtom,
  redoActionAtom,
  selectAllNodesActionAtom,
  selectedNodeIdAtom,
  selectedNodesAtom,
  undoActionAtom,
} from '@/stores/diagram';

export const useKeyboardShortcuts = () => {
  const store = useStore();
  const deleteNodes = useSetAtom(deleteNodesActionAtom);
  const duplicateNodes = useSetAtom(duplicateNodesActionAtom);
  const selectAllNodes = useSetAtom(selectAllNodesActionAtom);
  const cancelConnecting = useSetAtom(cancelConnectingActionAtom);
  const setSelectedNodeId = useSetAtom(selectedNodeIdAtom);
  const setContextMenu = useSetAtom(contextMenuAtom);
  const resetView = useSetAtom(resetViewAtom);
  const fitView = useSetAtom(fitViewActionAtom);
  const undo = useSetAtom(undoActionAtom);
  const redo = useSetAtom(redoActionAtom);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const editing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.getAttribute('contenteditable') === 'true';

      // A dropdown takes no text, so only deletion is blocked there; undo still works.
      const inField = editing || target?.tagName === 'SELECT';

      const selectedIds = store.get(selectedNodesAtom).map((node) => node.id);

      if ((e.key === 'Delete' || e.key === 'Backspace') && !inField && selectedIds.length > 0) {
        deleteNodes(selectedIds);
      }
      if (e.key === 'Escape') {
        cancelConnecting();
        setSelectedNodeId(null);
        setContextMenu(null);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && !editing && selectedIds.length > 0) {
        e.preventDefault();
        duplicateNodes(selectedIds);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a' && !inField) {
        e.preventDefault();
        selectAllNodes();
      }
      // By position, since Shift + 1 types a different character on each layout.
      if (e.shiftKey && e.code === 'Digit1' && !e.metaKey && !e.ctrlKey && !inField) {
        e.preventDefault();
        fitView();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === '0') {
        e.preventDefault();
        resetView();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !editing) {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    store,
    setContextMenu,
    deleteNodes,
    setSelectedNodeId,
    resetView,
    fitView,
    duplicateNodes,
    selectAllNodes,
    cancelConnecting,
    undo,
    redo,
  ]);
};
