import { atom } from 'jotai';
import type { Position } from '@/types';

type ContextMenuState = Position &
  ({ nodeId: number } | { edgeId: number }) & {
    // Set when opened from the keyboard: the menu takes focus and gives it back here on closing.
    returnFocus?: HTMLElement;
  };

export const contextMenuAtom = atom<ContextMenuState | null>(null);
