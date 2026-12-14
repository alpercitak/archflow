// Offset from the cursor to a dropped node's top-left corner, so the node lands roughly centred on the cursor.
export const DROP_OFFSET = { x: 65, y: 30 };
export const WHEEL_LINE_PX = 16;
export const WHEEL_ZOOM_SPEED = 0.008;
// Caps one mouse wheel notch, which reports far larger deltas than a trackpad pinch.
export const WHEEL_ZOOM_MAX_DELTA = 15;
// Spacing of the background dots, which dragged and dropped nodes snap to.
export { GRID_SIZE } from '@/stores/diagram/constants';
// Smallest size a group box can be resized to.
export const GROUP_MIN_SIZE = { width: 112, height: 84 };
// Pointer travel before a press on a node moves it, so a shaky click does not snap it elsewhere.
export const DRAG_THRESHOLD_PX = 3;
// Arrow-key step with Alt held; without it the arrows step by the grid.
export const FINE_NUDGE_PX = 1;
// Space kept between a keyboard-focused node and the canvas edge when panning it into view.
export const REVEAL_MARGIN_PX = 24;
