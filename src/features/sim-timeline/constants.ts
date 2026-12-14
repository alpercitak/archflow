import { DEFAULT_EDGES, DEFAULT_NODES, e, n } from '@/stores/diagram/constants';
import type { DiagramEdge, DiagramNode } from '@/types';

export interface Scenario {
  id: string;
  label: string;
  nodes: Array<DiagramNode>;
  edges: Array<DiagramEdge>;
  // Off when a crash would hide what the scenario shows. Absent means on.
  autoFail?: boolean;
}

const withPatches = (patches: Partial<Record<number, Partial<DiagramNode>>>): Array<DiagramNode> =>
  DEFAULT_NODES.map((node) => ({ ...node, ...patches[node.id] }));

// Short enough that the slow instance nearly always misses it, long enough that a healthy one rarely does.
const INSTANCE_TIMEOUT_MS = 150;

export const SCENARIOS: Array<Scenario> = [
  {
    id: 'spike',
    label: 'Traffic spike',
    edges: DEFAULT_EDGES,
    nodes: withPatches({
      1: { profile: { kind: 'spike', peak: 7500, startS: 5, durationS: 25 } },
      2: { profile: { kind: 'ramp', peak: 600, startS: 0, durationS: 30 } },
    }),
  },
  {
    id: 'cascade',
    label: 'Service failure',
    edges: DEFAULT_EDGES,
    nodes: withPatches({
      1: { profile: { kind: 'ramp', peak: 2000, startS: 0, durationS: 20 } },
      2: { profile: { kind: 'ramp', peak: 400, startS: 0, durationS: 20 } },
      6: { fault: { health: 'down', startS: 10, durationS: 30 } },
    }),
  },
  {
    id: 'retry-storm',
    label: 'Retry storm',
    // The service takes 300 req/s, so the spike is only 10% too much. Retries on both hops multiply it.
    nodes: [
      {
        ...n(1, 'client', 'Web Client', 'Browser / SPA', 40, 200),
        load: 200,
        profile: { kind: 'spike', peak: 330, startS: 5, durationS: 30 },
      },
      n(2, 'gateway', 'API Gateway', 'Retries twice', 340, 200),
      n(3, 'service', 'Order Service', 'Retried twice', 640, 200),
    ],
    edges: [
      { ...e(1, 1, 'right', 2, 'left'), retries: 2 },
      { ...e(2, 2, 'right', 3, 'left'), retries: 2 },
    ],
    autoFail: false,
  },
  {
    id: 'bad-instance',
    label: 'Bad instance',
    nodes: [
      { ...n(1, 'client', 'Web Client', 'Browser / SPA', 40, 200), load: 200 },
      n(2, 'lb', 'Load Balancer', 'Round-robin', 300, 200),
      n(3, 'service', 'Instance A', 'Healthy', 660, 60),
      { ...n(4, 'service', 'Instance B', 'Slow disk', 660, 340), latencyMs: 2000 },
    ],
    edges: [
      e(1, 1, 'right', 2, 'left'),
      { ...e(2, 2, 'right', 3, 'left'), timeoutMs: INSTANCE_TIMEOUT_MS, breaker: true },
      { ...e(3, 2, 'right', 4, 'left'), timeoutMs: INSTANCE_TIMEOUT_MS, breaker: true },
    ],
  },
];
