import type { DiagramNode } from '@/types';

type Sizes = ReadonlyMap<number, { width: number; height: number }>;

/** Nodes lying wholly inside any of the given groups, other than those given. */
export const groupContents = (
  nodes: ReadonlyArray<DiagramNode>,
  sizes: Sizes,
  given: ReadonlyArray<DiagramNode>,
): Array<DiagramNode> => {
  const groups = given.filter((node) => node.type === 'group');
  const givenIds = new Set(given.map((node) => node.id));

  return nodes.filter((node) => {
    const size = sizes.get(node.id);
    return (
      !givenIds.has(node.id) &&
      size !== undefined &&
      groups.some((group) => {
        const box = sizes.get(group.id);
        return (
          box !== undefined &&
          node.x >= group.x &&
          node.y >= group.y &&
          node.x + size.width <= group.x + box.width &&
          node.y + size.height <= group.y + box.height
        );
      })
    );
  });
};
