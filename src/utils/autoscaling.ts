import type { DiagramNode } from '@/types';
import { isBlockType } from '@/utils/is-block';

export const isAutoscaled = ({ type, replicas = 1, maxReplicas = 1 }: DiagramNode): boolean =>
  type !== 'client' && isBlockType(type) && maxReplicas > replicas;
