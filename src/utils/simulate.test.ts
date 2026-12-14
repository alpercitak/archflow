import { DEFAULT_EDGES, DEFAULT_NODES } from '@/stores/diagram/constants';
import { SIM_DEFAULTS } from '@/stores/simulation/constants';
import type { DiagramEdge, DiagramNode, NodeType } from '@/types';
import { goodput } from '@/utils/goodput';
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

describe('simulate', () => {
  test('linear flow below capacity is ok', () => {
    const result = simulate([node(1, 'client', { load: 100 }), node(2, 'service', { capacity: 300 })], [edge(1, 1, 2)]);
    const svc = result.nodes.get(2);
    expect(svc?.status).toBe('ok');
    expect(svc?.utilization).toBeCloseTo(1 / 3);
    expect(result.throughputRps).toBe(100);
    expect(result.droppedRps).toBe(0);
  });

  test('an unconnected client adds no throughput', () => {
    expect(simulate([node(1, 'client')], []).throughputRps).toBe(0);
  });

  test('overload drops the excess, and rejecting it costs some capacity', () => {
    const result = simulate([node(1, 'client', { load: 500 }), node(2, 'service', { capacity: 300 })], [edge(1, 1, 2)]);
    expect(result.nodes.get(2)?.status).toBe('overloaded');
    expect(result.droppedRps).toBe(250);
    expect(result.throughputRps).toBe(250);
  });

  test('load balancer splits traffic evenly across outgoing edges', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'lb'), node(3, 'service'), node(4, 'service')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
    );
    expect(result.edges.get(2)).toBe(50);
    expect(result.edges.get(3)).toBe(50);
    expect(result.nodes.get(3)?.inRps).toBe(50);
    expect(result.nodes.get(4)?.inRps).toBe(50);
  });

  test('per-node load and capacity override defaults', () => {
    const result = simulate([node(1, 'client', { load: 200 }), node(2, 'service', { capacity: 500 })], [edge(1, 1, 2)]);
    expect(result.nodes.get(2)?.utilization).toBeCloseTo(0.4);
    expect(result.nodes.get(2)?.status).toBe('ok');
    expect(result.throughputRps).toBe(200);
  });

  test('a fan-out service sends its full traffic to every target', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service'), node(3, 'db'), node(4, 'queue')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
    );
    expect(result.edges.get(2)).toBe(100);
    expect(result.edges.get(3)).toBe(100);
    expect(result.nodes.get(3)?.inRps).toBe(100);
    expect(result.nodes.get(4)?.inRps).toBe(100);
  });

  test('a fan-out service does not fail over when a target is down', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service'), node(3, 'db'), node(4, 'queue')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
      0,
      new Map([[3, 'down']]),
    );
    expect(result.edges.get(2)).toBe(100);
    expect(result.edges.get(3)).toBe(100);
    expect(result.nodes.get(3)?.status).toBe('down');
    expect(result.throughputRps).toBe(0);
    expect(result.droppedRps).toBe(100);
  });

  test('fan-out latency follows the slowest branch', () => {
    const result = simulate(
      [node(1, 'client', { load: 10 }), node(2, 'service'), node(3, 'db'), node(4, 'queue')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
    );
    const svc = result.nodes.get(2)?.latencyMs ?? 0;
    const db = result.nodes.get(3)?.latencyMs ?? 0;
    expect(result.clientLatencyMs.get(1)).toBeCloseTo(svc + db);
  });

  test('a partially overloaded fan-out branch lowers throughput', () => {
    const result = simulate(
      [
        node(1, 'client', { load: 100 }),
        node(2, 'service', { capacity: 1000 }),
        node(3, 'db', { capacity: 50 }),
        node(4, 'cache', { capacity: 1000 }),
      ],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
    );
    expect(result.throughputRps).toBe(37.5);
    expect(result.droppedRps).toBe(62.5);
  });

  test('notes and edges touching notes are ignored', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'note'), node(3, 'service')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 1, 3)],
    );
    expect(result.nodes.has(2)).toBe(false);
    expect(result.edges.has(1)).toBe(false);
    expect(result.edges.has(2)).toBe(false);
    expect(result.nodes.get(3)?.inRps).toBe(100);
  });

  test('a reply edge is ignored and the request path still flows', () => {
    const result = simulate(
      [node(3, 'db'), node(2, 'service'), node(1, 'client', { load: 100 })],
      [edge(3, 3, 2), edge(1, 1, 2), edge(2, 2, 3)],
    );
    expect(result.ignoredEdgeIds).toEqual([3]);
    expect(result.edges.get(3)).toBe(0);
    expect(result.nodes.get(3)?.inRps).toBe(100);
    expect(result.throughputRps).toBe(100);
  });

  test("a reply to a second client is ignored, not that client's request", () => {
    const result = simulate(
      [node(1, 'client', { load: 10 }), node(2, 'client', { load: 20 }), node(3, 'service')],
      [edge(1, 1, 3), edge(2, 3, 2), edge(3, 2, 3)],
    );
    expect(result.ignoredEdgeIds).toEqual([2]);
    expect(result.nodes.get(3)?.inRps).toBe(30);
  });

  test('client end-to-end latency sums queueing latency along the path', () => {
    const result = simulate(
      [
        node(1, 'client', { load: 100 }),
        node(2, 'gateway', { latencyMs: 5 }),
        node(3, 'service', { latencyMs: 20, capacity: 300 }),
      ],
      [edge(1, 1, 2), edge(2, 2, 3)],
    );
    expect(result.clientLatencyMs.get(1)).toBeCloseTo(5 / (1 - 0.05) + 30);
  });

  test('a client load profile changes client load at the given time', () => {
    const nodes = [
      node(1, 'client', { load: 100, profile: { kind: 'ramp', peak: 300, startS: 0, durationS: 10 } }),
      node(2, 'service', { capacity: 1000 }),
    ];
    const edges = [edge(1, 1, 2)];
    expect(simulate(nodes, edges, 5).nodes.get(2)?.inRps).toBeCloseTo(200);
    expect(simulate(nodes, edges).nodes.get(2)?.inRps).toBe(100);
  });

  test('a down service drops all its inbound traffic', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service', { capacity: 300 })],
      [edge(1, 1, 2)],
      0,
      new Map([[2, 'down']]),
    );
    expect(result.nodes.get(2)).toEqual({ inRps: 100, utilization: 0, status: 'down', latencyMs: 0 });
    expect(result.droppedRps).toBe(100);
    expect(result.throughputRps).toBe(0);
  });

  test('a load balancer sends all traffic to the healthy service when the other is down', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'lb'), node(3, 'service'), node(4, 'service')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
      0,
      new Map([[3, 'down']]),
    );
    expect(result.edges.get(2)).toBe(0);
    expect(result.edges.get(3)).toBe(100);
    expect(result.nodes.get(3)?.status).toBe('down');
    expect(result.nodes.get(4)?.inRps).toBe(100);
    expect(result.droppedRps).toBe(0);
    const lb = result.nodes.get(2)?.latencyMs ?? 0;
    const svc = result.nodes.get(4)?.latencyMs ?? 0;
    expect(result.clientLatencyMs.get(1)).toBeCloseTo(lb + svc);
  });

  test('when every target of a load balancer is down, all traffic is dropped', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'lb'), node(3, 'service'), node(4, 'service')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)],
      0,
      new Map([
        [3, 'down'],
        [4, 'down'],
      ]),
    );
    expect(result.throughputRps).toBe(0);
    expect(result.droppedRps).toBe(100);
  });

  test('a degraded service has half capacity', () => {
    const result = simulate(
      [node(1, 'client', { load: 200 }), node(2, 'service', { capacity: 300 })],
      [edge(1, 1, 2)],
      0,
      new Map([[2, 'degraded']]),
    );
    expect(result.nodes.get(2)?.status).toBe('overloaded');
    expect(result.droppedRps).toBe(62.5);
    expect(result.throughputRps).toBe(137.5);
  });

  test('a down client generates no load', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service', { capacity: 300 })],
      [edge(1, 1, 2)],
      0,
      new Map([[1, 'down']]),
    );
    expect(result.nodes.get(2)?.inRps).toBe(0);
    expect(result.droppedRps).toBe(0);
  });

  test('a queue is asynchronous: an overloaded consumer behind it does not drop client traffic', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service'), node(3, 'queue'), node(4, 'service', { capacity: 10 })],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 3, 4)],
    );
    expect(result.nodes.get(4)?.inRps).toBe(100);
    expect(result.nodes.get(4)?.status).toBe('overloaded');
    expect(result.throughputRps).toBe(100);
    expect(result.droppedRps).toBe(0);
  });

  test('client latency behind a queue includes the queue but not its consumer', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service'), node(3, 'queue'), node(4, 'service', { capacity: 10 })],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 3, 4)],
    );
    const svc = result.nodes.get(2)?.latencyMs ?? 0;
    const queue = result.nodes.get(3)?.latencyMs ?? 0;
    expect(result.clientLatencyMs.get(1)).toBeCloseTo(svc + queue);
  });

  test('a down queue consumer does not reduce client throughput', () => {
    const result = simulate(
      [node(1, 'client', { load: 100 }), node(2, 'service'), node(3, 'queue'), node(4, 'service')],
      [edge(1, 1, 2), edge(2, 2, 3), edge(3, 3, 4)],
      0,
      new Map([[4, 'down']]),
    );
    expect(result.nodes.get(4)?.status).toBe('down');
    expect(result.throughputRps).toBe(100);
    expect(result.droppedRps).toBe(0);
  });

  test('default diagram runs and every client has a finite latency', () => {
    const result = simulate(DEFAULT_NODES, DEFAULT_EDGES);
    for (const client of DEFAULT_NODES.filter((n) => n.type === 'client')) {
      expect(Number.isFinite(result.clientLatencyMs.get(client.id))).toBe(true);
    }
  });

  test('default diagram: payment service calls PostgreSQL with its full capped traffic', () => {
    const result = simulate(DEFAULT_NODES, DEFAULT_EDGES);
    const payment = result.nodes.get(8);
    expect(result.edges.get(10)).toBeCloseTo(Math.min(payment?.inRps ?? 0, SIM_DEFAULTS.service.capacity));
  });
});

describe('replicas', () => {
  const run = (replicas?: number) =>
    simulate([node(1, 'client', { load: 500 }), node(2, 'service', { capacity: 300, replicas })], [edge(1, 1, 2)]);

  test('multiply capacity', () => {
    expect(run().droppedRps).toBe(250);
    expect(run(2).droppedRps).toBe(0);
    expect(run(2).nodes.get(2)?.utilization).toBeCloseTo(500 / 600);
  });
});

describe('traffic share and hit ratio', () => {
  const shared = (e: DiagramEdge, sharePct: number): DiagramEdge => ({ ...e, sharePct });
  const client = node(1, 'client', { load: 100 });

  test('a service calls a target only for its share of requests', () => {
    const result = simulate(
      [client, node(2, 'service'), node(3, 'cache', { latencyMs: 1 }), node(4, 'db', { latencyMs: 10 })],
      [edge(1, 1, 2), edge(2, 2, 3), shared(edge(3, 2, 4), 20)],
    );
    expect(result.edges.get(2)).toBe(100);
    expect(result.edges.get(3)).toBe(20);
  });

  test('a failed target only loses the requests that call it', () => {
    const result = simulate(
      [client, node(2, 'service'), node(3, 'db')],
      [edge(1, 1, 2), shared(edge(2, 2, 3), 20)],
      0,
      new Map([[3, 'down']]),
    );
    expect(result.throughputRps).toBeCloseTo(80);
  });

  test('a load balancer splits by weight', () => {
    const result = simulate(
      [client, node(2, 'lb'), node(3, 'service'), node(4, 'service')],
      [edge(1, 1, 2), shared(edge(2, 2, 3), 75), shared(edge(3, 2, 4), 25)],
    );
    expect(result.edges.get(2)).toBe(75);
    expect(result.edges.get(3)).toBe(25);
  });

  test('cache hits are not sent onward, and only misses depend on the origin', () => {
    const nodes = [client, node(2, 'cdn', { hitPct: 90 }), node(3, 'service')];
    const edges = [edge(1, 1, 2), edge(2, 2, 3)];
    expect(simulate(nodes, edges).edges.get(2)).toBeCloseTo(10);
    expect(simulate(nodes, edges, 0, new Map([[3, 'down']])).throughputRps).toBeCloseTo(90);
  });

  test('a zero share sends nothing', () => {
    const result = simulate([client, node(2, 'service')], [shared(edge(1, 1, 2), 0)]);
    expect(result.edges.get(1)).toBe(0);
    expect(result.throughputRps).toBe(0);
    expect(result.droppedRps).toBe(0);
  });
});

describe('retries', () => {
  const retrying = (id: number, from: number, to: number, retries: number): DiagramEdge => ({
    ...edge(id, from, to),
    retries,
  });

  test('change nothing while every request succeeds', () => {
    const nodes = [node(1, 'client', { load: 100 }), node(2, 'service')];
    expect(simulate(nodes, [retrying(1, 1, 2, 3)])).toEqual(simulate(nodes, [edge(1, 1, 2)]));
  });

  test('turn a slight overload into a much lower throughput', () => {
    const nodes = [node(1, 'client', { load: 330 }), node(2, 'service', { capacity: 300 })];
    const without = simulate(nodes, [edge(1, 1, 2)]);
    const result = simulate(nodes, [retrying(1, 1, 2, 2)]);
    expect(without.throughputRps).toBeCloseTo(292.5);
    expect(result.throughputRps).toBeLessThan(200);
    // Settled: the service receives exactly the attempts its own failure rate produces.
    const inRps = result.nodes.get(2)?.inRps ?? 0;
    const failure = 1 - goodput(inRps, 300) / inRps;
    expect(inRps).toBeCloseTo(330 * (1 + failure + failure ** 2), 2);
    expect(result.throughputRps).toBeCloseTo(330 * (1 - failure ** 3), 2);
  });

  test('do not turn a cache miss into a hit', () => {
    const nodes = [node(1, 'client', { load: 100 }), node(2, 'cdn', { hitPct: 80 }), node(3, 'service')];
    const result = simulate(nodes, [retrying(1, 1, 2, 3), edge(2, 2, 3)], 0, new Map([[3, 'down']]));
    // Only the 20 misses fail, and each is sent 4 times.
    expect(result.throughputRps).toBeCloseTo(80);
    expect(result.nodes.get(2)?.inRps).toBeCloseTo(80 + 20 * 4);
  });

  test('multiply through layers when the last one is down', () => {
    const nodes = [node(1, 'client', { load: 100 }), node(2, 'service', { capacity: 1000 }), node(3, 'db')];
    const result = simulate(nodes, [retrying(1, 1, 2, 2), retrying(2, 2, 3, 2)], 0, new Map([[3, 'down']]));
    expect(result.nodes.get(2)?.inRps).toBeCloseTo(300);
    expect(result.nodes.get(3)?.inRps).toBeCloseTo(900);
    expect(result.throughputRps).toBe(0);
  });
});

describe('timeouts', () => {
  const timed = (id: number, from: number, to: number, timeoutMs: number, retries = 0): DiagramEdge => ({
    ...edge(id, from, to),
    timeoutMs,
    retries,
  });
  const client = node(1, 'client', { load: 100 });

  test('fail a slow dependency that is not over capacity', () => {
    const nodes = [client, node(2, 'service', { capacity: 1000, latencyMs: 900 })];
    const result = simulate(nodes, [timed(1, 1, 2, 1000)]);
    const meanMs = 900 / (1 - 0.1);
    expect(result.throughputRps).toBeCloseTo(100 * (1 - Math.exp(-1000 / meanMs)));
    expect(result.nodes.get(2)?.status).toBe('ok');
    expect(result.clientLatencyMs.get(1)).toBeCloseTo(meanMs * (1 - Math.exp(-1000 / meanMs)));
  });

  test('cap how long an overloaded chain keeps a client waiting', () => {
    const nodes = [client, node(2, 'service', { capacity: 1000 }), node(3, 'db', { capacity: 10, latencyMs: 500 })];
    const result = simulate(nodes, [timed(1, 1, 2, 200), edge(2, 2, 3)]);
    expect(result.clientLatencyMs.get(1)).toBeLessThanOrEqual(200);
  });

  test('never time out a cache hit because misses are slow', () => {
    const nodes = [client, node(2, 'cdn', { hitPct: 80, latencyMs: 1 }), node(3, 'service', { latencyMs: 5000 })];
    const result = simulate(nodes, [timed(1, 1, 2, 100), edge(2, 2, 3)]);
    expect(result.throughputRps).toBeGreaterThan(80);
    expect(result.throughputRps).toBeLessThan(81);
  });

  test('add load when what timed out is retried', () => {
    const nodes = [client, node(2, 'service', { capacity: 1000, latencyMs: 900 })];
    const result = simulate(nodes, [timed(1, 1, 2, 500, 2)]);
    expect(result.nodes.get(2)?.inRps).toBeGreaterThan(200);
  });
});
