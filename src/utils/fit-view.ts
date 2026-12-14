import { FIT_PADDING, MAX_FIT_ZOOM, MIN_ZOOM } from '@/stores/canvas/constants';
import { FALLBACK_NODE_SIZE } from '@/stores/diagram/constants';
import type { NodeSize } from '@/stores/diagram/index.types';
import type { DiagramNode } from '@/types';
import { clamp } from '@/utils/clamp';

/** The zoom and pan that centre every node in the canvas; null when there is nothing, or nowhere, to show. */
export const fitView = (
  nodes: Array<DiagramNode>,
  sizes: ReadonlyMap<number, NodeSize>,
  canvas: NodeSize,
): { zoom: number; panX: number; panY: number } | null => {
  if (nodes.length === 0 || canvas.width === 0 || canvas.height === 0) {
    return null;
  }
  const sizeOf = (node: DiagramNode) => sizes.get(node.id) ?? FALLBACK_NODE_SIZE;
  const left = Math.min(...nodes.map((n) => n.x));
  const top = Math.min(...nodes.map((n) => n.y));
  const width = Math.max(...nodes.map((n) => n.x + sizeOf(n).width)) - left;
  const height = Math.max(...nodes.map((n) => n.y + sizeOf(n).height)) - top;
  const zoom = clamp(
    Math.min((canvas.width - 2 * FIT_PADDING) / width, (canvas.height - 2 * FIT_PADDING) / height),
    MIN_ZOOM,
    MAX_FIT_ZOOM,
  );
  return {
    zoom,
    panX: (canvas.width - width * zoom) / 2 - left * zoom,
    panY: (canvas.height - height * zoom) / 2 - top * zoom,
  };
};
