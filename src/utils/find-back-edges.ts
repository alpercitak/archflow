import type { DiagramEdge, DiagramNode } from '@/types';

/**
 * Picks the edges to leave out so the rest has no cycles: replies into a client that can reach their source, then any
 * edge returning to a node on the current depth-first path. Clients are walked first, so the edge going against the
 * request flow is the one picked.
 */
export const findBackEdges = (nodes: Array<DiagramNode>, edges: Array<DiagramEdge>): Set<number> => {
  const outs = new Map<number, Array<DiagramEdge>>();
  for (const edge of edges) {
    outs.set(edge.from, [...(outs.get(edge.from) ?? []), edge]);
  }
  const clientIds = new Set(nodes.filter((node) => node.type === 'client').map((node) => node.id));
  const backEdgeIds = new Set<number>();

  const reaches = (from: number, target: number, seen = new Set<number>()): boolean => {
    seen.add(from);
    return from === target || (outs.get(from) ?? []).some((e) => !seen.has(e.to) && reaches(e.to, target, seen));
  };
  for (const edge of edges) {
    if (clientIds.has(edge.to) && reaches(edge.to, edge.from)) {
      backEdgeIds.add(edge.id);
    }
  }

  const onPath = new Set<number>();
  const done = new Set<number>();
  const visit = (nodeId: number) => {
    if (done.has(nodeId)) {
      return;
    }
    onPath.add(nodeId);
    for (const edge of outs.get(nodeId) ?? []) {
      if (backEdgeIds.has(edge.id)) {
        continue;
      }
      if (onPath.has(edge.to)) {
        backEdgeIds.add(edge.id);
      } else {
        visit(edge.to);
      }
    }
    onPath.delete(nodeId);
    done.add(nodeId);
  };
  for (const nodeId of [...clientIds, ...nodes.map((node) => node.id)]) {
    visit(nodeId);
  }

  return backEdgeIds;
};
