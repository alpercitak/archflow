import { DEFAULT_EDGES, DEFAULT_NODES } from '@/stores/diagram/constants';
import type { DiagramEdge, DiagramNode, NodeType } from '@/types';
import { analyzeCapacity } from '@/utils/analyze-capacity';
import { simulate } from '@/utils/simulate';
import { describe, expect, test } from 'bun:test';

const node = (id: number, type: NodeType, extra: Partial<DiagramNode> = {}): DiagramNode => ({
  id,
  type,
  label: type,
  meta: '',
  tag: '',
  x: 0,
  y: 0,
  ...extra,
});
const edge = (id: number, from: number, to: number): DiagramEdge => ({
  id,
  from,
  to,
  fromPort: 'right',
  toPort: 'left',
  label: '',
});

const chain = (load: number, dbExtra: Partial<DiagramNode> = {}) => [
  node(1, 'client', { load }),
  node(2, 'service', { capacity: 300 }),
  node(3, 'db', { capacity: 100, ...dbExtra }),
];
const edges = [edge(1, 1, 2), edge(2, 2, 3)];

describe('analyzeCapacity', () => {
  test('ranks by demand even behind an overloaded node', () => {
    const report = analyzeCapacity(chain(600), edges);
    expect(report.nodes.map((n) => [n.nodeId, n.utilization, n.instancesNeeded])).toEqual([
      [3, 6, 6],
      [2, 2, 2],
    ]);
    expect(report.maxLoadRps).toBe(100);
  });

  test('counts existing instances', () => {
    const report = analyzeCapacity(chain(200, { replicas: 2 }), edges);
    expect(report.nodes[0]).toMatchObject({ nodeId: 3, utilization: 1, instances: 2, instancesNeeded: 2 });
    expect(report.maxLoadRps).toBe(200);
  });

  test('lists failed nodes apart and halves a degraded one', () => {
    const report = analyzeCapacity(
      chain(100),
      edges,
      0,
      new Map([
        [2, 'degraded'],
        [3, 'down'],
      ]),
    );
    expect(report.downNodeIds).toEqual([3]);
    expect(report.nodes[0]?.utilization).toBeCloseTo(100 / 150);
  });

  test('has no maximum without traffic', () => {
    expect(analyzeCapacity([node(1, 'client')], []).maxLoadRps).toBeNull();
  });

  test('the maximum is where the simulation starts to drop', () => {
    const { maxLoadRps, loadRps } = analyzeCapacity(DEFAULT_NODES, DEFAULT_EDGES);
    const scaled = (factor: number) =>
      DEFAULT_NODES.map((n) => (n.type === 'client' ? { ...n, load: 100 * factor } : n));
    const factor = (maxLoadRps ?? 0) / loadRps;
    expect(simulate(scaled(factor * 0.99), DEFAULT_EDGES).droppedRps).toBeCloseTo(0);
    expect(simulate(scaled(factor * 1.01), DEFAULT_EDGES).droppedRps).toBeGreaterThan(0);
  });
});
