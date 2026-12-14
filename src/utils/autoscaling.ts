import type { DiagramNode } from '@/types';

export const isAutoscaled = ({ type, replicas = 1, maxReplicas = 1 }: DiagramNode): boolean =>
  type !== 'client' && type !== 'note' && maxReplicas > replicas;
