import {
  ASYNC_TYPES,
  CACHING_TYPES,
  DEGRADED_CAPACITY_FACTOR,
  DEGRADED_LATENCY_FACTOR,
  MAX_QUEUE_FACTOR,
  RETRY_DAMPING,
  RETRY_FULL_STEP_PASSES,
  RETRY_MAX_PASSES,
  RETRY_TOLERANCE,
  ROUTING_TYPES,
  SIM_DEFAULTS,
  WARN_UTILIZATION,
} from '@/stores/simulation/constants';
import type {
  DiagramEdge,
  DiagramNode,
  NodeHealth,
  NodeType,
  RequestClass,
  SimNodeResult,
  SimResult,
  SimStatus,
} from '@/types';
import { callTarget } from '@/utils/call-target';
import { expectedSlowest } from '@/utils/expected-slowest';
import { findBackEdges } from '@/utils/find-back-edges';
import { goodput } from '@/utils/goodput';
import { loadAt } from '@/utils/load-at';
import { mergeClasses } from '@/utils/merge-classes';

type SimNode = DiagramNode & { type: Exclude<NodeType, 'note'> };
type Link = { edge: DiagramEdge; from: SimNode; to: SimNode };

const IDLE: SimNodeResult = { inRps: 0, utilization: 0, status: 'idle', latencyMs: 0 };

const isSimNode = (node: DiagramNode): node is SimNode => node.type !== 'note';

/** Requests per second the node can take, across its instances. */
export const capacityOf = (node: SimNode, health: NodeHealth | undefined): number => {
  const capacity = (node.capacity ?? SIM_DEFAULTS[node.type].capacity) * (node.replicas ?? 1);
  return health === 'degraded' ? capacity * DEGRADED_CAPACITY_FACTOR : capacity;
};

const paramsOf = (node: SimNode, t: number, health: NodeHealth | undefined) => {
  const defaults = SIM_DEFAULTS[node.type];
  const latencyMs = node.latencyMs ?? defaults.latencyMs;
  const degraded = health === 'degraded';
  return {
    load: loadAt(node.load ?? defaults.load, node.profile, t),
    capacity: capacityOf(node, health),
    latencyMs: degraded ? latencyMs * DEGRADED_LATENCY_FACTOR : latencyMs,
  };
};

const statusOf = (inRps: number, utilization: number): SimStatus => {
  if (inRps === 0) {
    return 'idle';
  }
  if (utilization > 1) {
    return 'overloaded';
  }
  return utilization >= WARN_UTILIZATION ? 'warn' : 'ok';
};

const queueFactor = (utilization: number): number =>
  utilization >= 1 ? MAX_QUEUE_FACTOR : Math.min(1 / (1 - utilization), MAX_QUEUE_FACTOR);

const shareOf = ({ edge }: Link): number => (edge.sharePct ?? 100) / 100;

/** The fraction of requests each outgoing link carries. Routing nodes split by weight; others call each link's share. */
const callsOf = (
  node: SimNode,
  outs: Array<Link>,
  health: ReadonlyMap<number, NodeHealth>,
  breakers: ReadonlyMap<number, number>,
) => {
  const allowOf = ({ edge }: Link) => breakers.get(edge.id) ?? 1;
  const used = outs.filter((l) => shareOf(l) > 0);
  if (!ROUTING_TYPES.has(node.type)) {
    return used.map((link) => ({ link, p: shareOf(link), allow: allowOf(link) }));
  }
  const live = used.filter((l) => health.get(l.to.id) !== 'down');
  const targets = live.length > 0 ? live : used;
  // While some target's breaker is closed, requests are routed around the others, apart from probes. With none closed,
  // there is nowhere else to go and the breakers reject.
  const reroute = targets.some((l) => allowOf(l) === 1);
  const weightOf = (link: Link) => shareOf(link) * (reroute ? allowOf(link) : 1);
  const totalWeight = targets.reduce((sum, l) => sum + weightOf(l), 0);
  return targets
    .filter((l) => weightOf(l) > 0)
    .map((link) => ({ link, p: weightOf(link) / totalWeight, allow: reroute ? 1 : allowOf(link) }));
};

/**
 * Pushes client request rates at time t (seconds) through the diagram in topological order and estimates latency and throughput.
 * Down nodes drop all inbound traffic, and overloaded ones complete less the further past capacity they are. Load balancers and gateways route each request to one healthy target, weighted by share; other nodes call each target
 * for its share of requests. Cache and CDN hits are answered without calling onward.
 * A connection with retries sends failed requests again, which adds load downstream; a failed attempt takes as long as a successful one.
 * A connection with a timeout fails attempts that take longer. The target still does the work.
 * Edges that close a cycle, such as a drawn reply, carry no traffic.
 * Queues are asynchronous: their consumers still receive load, but their latency and failures don't count against the client request.
 */
export const simulate = (
  nodes: Array<DiagramNode>,
  edges: Array<DiagramEdge>,
  t = 0,
  health: ReadonlyMap<number, NodeHealth> = new Map(),
  // Share of requests let through, for connections whose circuit breaker isn't closed.
  breakers: ReadonlyMap<number, number> = new Map(),
): SimResult => {
  const active = nodes.filter(isSimNode);
  const byId = new Map(active.map((n) => [n.id, n] as const));
  const links: Array<Link> = edges.flatMap((edge) => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    return from && to ? [{ edge, from, to }] : [];
  });

  const ignored = findBackEdges(
    active,
    links.map(({ edge }) => edge),
  );
  const flowing = links.filter(({ edge }) => !ignored.has(edge.id));

  // Kahn's algorithm: with the back edges gone, every node reaches zero in-degree.
  const indegree = new Map<number, number>();
  for (const { to } of flowing) {
    indegree.set(to.id, (indegree.get(to.id) ?? 0) + 1);
  }
  const sorted = active.filter((n) => !indegree.has(n.id));
  for (const node of sorted) {
    for (const link of flowing) {
      if (link.from !== node) {
        continue;
      }
      const remaining = (indegree.get(link.to.id) ?? 0) - 1;
      indegree.set(link.to.id, remaining);
      if (remaining === 0) {
        sorted.push(link.to);
      }
    }
  }
  // Telling fast requests from slow ones is only needed to time them out.
  const timed = flowing.some(({ edge }) => edge.timeoutMs !== undefined);

  // One pass through the diagram, sending each edge's requests the given average number of times.
  const run = (attempts: ReadonlyMap<number, number>) => {
    const inbound = new Map<number, number>();
    const edgeRps = new Map(links.map(({ edge }) => [edge.id, 0]));
    const results: Array<{
      node: SimNode;
      result: SimNodeResult;
      calls: ReturnType<typeof callsOf>;
      missRate: number;
      served: number;
    }> = [];
    for (const node of sorted) {
      const nodeHealth = health.get(node.id);
      const down = nodeHealth === 'down';
      const { load, capacity, latencyMs } = paramsOf(node, t, nodeHealth);
      const generated = node.type === 'client' && !down ? load : 0;
      const inRps = generated + (inbound.get(node.id) ?? 0);
      const processed = down ? 0 : goodput(inRps, capacity);
      const served = down ? 0 : inRps === 0 ? 1 : processed / inRps;

      const calls = callsOf(
        node,
        flowing.filter((l) => l.from === node),
        health,
        breakers,
      );
      const missRate = CACHING_TYPES.has(node.type) ? 1 - (node.hitPct ?? 0) / 100 : 1;
      for (const { link, p, allow } of calls) {
        const rps = processed * missRate * p * allow * (attempts.get(link.edge.id) ?? 1);
        edgeRps.set(link.edge.id, rps);
        inbound.set(link.to.id, (inbound.get(link.to.id) ?? 0) + rps);
      }

      const utilization = down || inRps === 0 || capacity === Number.POSITIVE_INFINITY ? 0 : inRps / capacity;
      results.push({
        node,
        calls,
        missRate,
        served,
        result: down
          ? { inRps, utilization: 0, status: 'down', latencyMs: 0 }
          : {
              inRps,
              utilization,
              status: statusOf(inRps, utilization),
              latencyMs: latencyMs * queueFactor(utilization),
            },
      });
    }

    const expected = new Map<number, number>();
    const success = new Map<number, Array<RequestClass>>();
    const edgeFailures = new Map<number, number>();
    for (const { node, result, calls, missRate, served } of results.toReversed()) {
      const downstream = calls.map(({ link, p, allow }) => {
        const { classes, waitRatio, failure } = callTarget(
          success.get(link.to.id) ?? [],
          link.edge.retries ?? 0,
          link.edge.timeoutMs,
          allow,
        );
        edgeFailures.set(link.edge.id, failure);
        return {
          p,
          ms: (expected.get(link.to.id) ?? 0) * waitRatio * (attempts.get(link.edge.id) ?? 1),
          classes,
        };
      });
      const routing = ROUTING_TYPES.has(node.type);
      const detached = downstream.length === 0 || ASYNC_TYPES.has(node.type);
      const downstreamMs = detached
        ? 0
        : routing
          ? downstream.reduce((sum, c) => sum + c.p * c.ms, 0)
          : expectedSlowest(downstream);
      // Routing sends a request to one target; otherwise it needs every target it calls to succeed.
      const reach = detached
        ? [{ weight: 1, ok: 1, ms: 0 }]
        : routing
          ? downstream.flatMap(({ p, classes }) => classes.map((c) => ({ ...c, weight: p * c.weight })))
          : downstream.reduce(
              (needs, { p, classes }) =>
                mergeClasses(
                  needs.flatMap((need) => [
                    { ...need, weight: need.weight * (1 - p) },
                    ...classes.map((c) => ({
                      weight: need.weight * p * c.weight,
                      ok: need.ok * c.ok,
                      ms: Math.max(need.ms, c.ms),
                    })),
                  ]),
                ),
              [{ weight: 1, ok: 1, ms: 0 }],
            );
      expected.set(node.id, result.latencyMs + missRate * downstreamMs);
      const ownMs = timed ? result.latencyMs : 0;
      success.set(
        node.id,
        mergeClasses([
          { weight: 1 - missRate, ok: served, ms: ownMs },
          ...reach.map((c) => ({ weight: missRate * c.weight, ok: served * c.ok, ms: ownMs + c.ms })),
        ]),
      );
    }

    return { edgeRps, results, expected, success, edgeFailures };
  };

  const retrying = flowing.filter(({ edge }) => (edge.retries ?? 0) > 0);
  let attempts = new Map<number, number>();
  let pass = run(attempts);
  for (let i = 0; i < RETRY_MAX_PASSES; i++) {
    const next = new Map(
      retrying.map(({ edge, to }) => [
        edge.id,
        callTarget(pass.success.get(to.id) ?? [], edge.retries ?? 0, edge.timeoutMs).attempts,
      ]),
    );
    if ([...next].every(([id, count]) => Math.abs(count - (attempts.get(id) ?? 1)) < RETRY_TOLERANCE)) {
      break;
    }
    const step = i < RETRY_FULL_STEP_PASSES ? 1 : RETRY_DAMPING;
    attempts = new Map(
      [...next].map(([id, count]) => {
        const previous = attempts.get(id) ?? 1;
        return [id, previous + step * (count - previous)];
      }),
    );
    pass = run(attempts);
  }
  const { edgeRps, results, expected, success, edgeFailures } = pass;

  let loadRps = 0;
  let throughputRps = 0;
  for (const { node, result, calls } of results) {
    if (node.type === 'client' && calls.length > 0) {
      loadRps += result.inRps;
      throughputRps += result.inRps * (success.get(node.id) ?? []).reduce((sum, c) => sum + c.weight * c.ok, 0);
    }
  }
  const droppedRps = loadRps - throughputRps;

  const nodeResults = new Map(active.map((n) => [n.id, IDLE] as const));
  for (const { node, result } of results) {
    nodeResults.set(node.id, result);
  }
  const clientLatencyMs = new Map<number, number>();
  for (const { node } of results) {
    if (node.type === 'client') {
      clientLatencyMs.set(node.id, expected.get(node.id) ?? 0);
    }
  }

  return {
    nodes: nodeResults,
    edges: edgeRps,
    clientLatencyMs,
    throughputRps,
    droppedRps,
    edgeFailures,
    ignoredEdgeIds: [...ignored],
  };
};
