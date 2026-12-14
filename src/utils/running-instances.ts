import type { DiagramNode } from '@/types';

/** Instances still serving requests. At least one: failing the last is failing the node. */
export const runningInstances = ({ replicas = 1 }: DiagramNode, failed = 0): number => Math.max(1, replicas - failed);
