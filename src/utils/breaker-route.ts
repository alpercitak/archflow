import type { DiagramEdge } from '@/types';

export const breakerRoute = ({ from, to }: DiagramEdge): string => `${from}>${to}`;
