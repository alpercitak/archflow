import type { DiagramNode } from '@/types';

/** "×3" for a node with several instances, otherwise empty. */
export const replicaSuffix = ({ type, replicas = 1 }: DiagramNode): string =>
  replicas > 1 && type !== 'client' && type !== 'note' ? `×${replicas}` : '';
