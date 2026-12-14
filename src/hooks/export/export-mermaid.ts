import type { DiagramEdge, DiagramNode } from '@/types';
import { isBlock } from '@/utils/is-block';
import { toMermaid } from '@/utils/to-mermaid';
import type { ExportResult } from './types';

export const exportMermaid = (nodes: Array<DiagramNode>, edges: Array<DiagramEdge>): ExportResult => {
  if (!nodes.some(isBlock)) {
    return null;
  }

  return {
    blob: new Blob([toMermaid(nodes, edges)], { type: 'text/plain' }),
    extension: 'mmd',
  };
};
