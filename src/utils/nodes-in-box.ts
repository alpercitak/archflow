import type { DiagramNode, Position } from '@/types';

/** Ids of the nodes that overlap the box spanned by two opposite corners. */
export const nodesInBox = (
  nodes: ReadonlyArray<DiagramNode>,
  sizes: ReadonlyMap<number, { width: number; height: number }>,
  a: Position,
  b: Position,
): Array<number> =>
  nodes
    .filter((node) => {
      const size = sizes.get(node.id);
      return (
        node.x <= Math.max(a.x, b.x) &&
        node.x + (size?.width ?? 0) >= Math.min(a.x, b.x) &&
        node.y <= Math.max(a.y, b.y) &&
        node.y + (size?.height ?? 0) >= Math.min(a.y, b.y)
      );
    })
    .map((node) => node.id);
