import type { DiagramNode, Position } from '@/types';

type Size = { width: number; height: number };

/** A box around the nodes with room to spare, its edges on multiples of `grid`. */
export const groupBounds = (
  nodes: ReadonlyArray<DiagramNode>,
  sizes: ReadonlyMap<number, Size>,
  padding: number,
  grid: number,
): Position & Size => {
  const x = Math.floor((Math.min(...nodes.map((node) => node.x)) - padding) / grid) * grid;
  const y = Math.floor((Math.min(...nodes.map((node) => node.y)) - padding) / grid) * grid;
  const right = Math.max(...nodes.map((node) => node.x + (sizes.get(node.id)?.width ?? 0))) + padding;
  const bottom = Math.max(...nodes.map((node) => node.y + (sizes.get(node.id)?.height ?? 0))) + padding;

  return { x, y, width: Math.ceil((right - x) / grid) * grid, height: Math.ceil((bottom - y) / grid) * grid };
};
