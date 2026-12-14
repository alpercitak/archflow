import type { BreakerState, DiagramEdge, DiagramNode, NodeHealth, NodeType } from '@/types';
import { breakerAllowance } from '@/utils/breaker-allowance';
import { simulate } from '@/utils/simulate';
import { stepBreakers } from '@/utils/step-breakers';
import { describe, expect, test } from 'bun:test';

const node = (id: number, type: NodeType): DiagramNode => ({ id, type, label: type, meta: '', tag: '', x: 0, y: 0 });
const edge = (id: number, from: number, to: number): DiagramEdge => ({
  id,
  from,
  to,
  fromPort: 'right',
  toPort: 'left',
  label: '',
  breaker: true,
});

const nodes = [node(1, 'client'), node(2, 'service')];
const edges = [edge(1, 1, 2)];
const down = new Map<number, NodeHealth>([[2, 'down']]);

// Runs one-second ticks from `from` to `to` against the given health, returning the final breaker states.
const run = (states: Map<number, BreakerState>, from: number, to: number, health: Map<number, NodeHealth>) => {
  let next = states;
  for (let t = from; t <= to; t++) {
    const result = simulate(nodes, edges, t, health, breakerAllowance(next, edges));
    next = stepBreakers(next, edges, result, t, 1);
  }
  return next;
};

describe('circuit breaker', () => {
  test('opens after failures persist, and sends nothing', () => {
    expect(run(new Map(), 1, 1, down).get(1)?.phase).toBe('closed');
    const states = run(new Map(), 1, 2, down);
    expect(states.get(1)?.phase).toBe('open');
    const result = simulate(nodes, edges, 3, down, breakerAllowance(states, edges));
    expect(result.edges.get(1)).toBe(0);
    expect(result.throughputRps).toBe(0);
  });

  test('probes after a wait, and reopens while the target still fails', () => {
    const probing = run(new Map(), 1, 12, down);
    expect(probing.get(1)?.phase).toBe('half-open');
    expect(simulate(nodes, edges, 13, down, breakerAllowance(probing, edges)).edges.get(1)).toBeCloseTo(10);
    expect(run(probing, 13, 13, down).get(1)?.phase).toBe('open');
  });

  test('closes once the probes succeed', () => {
    const probing = run(new Map(), 1, 12, down);
    expect(run(probing, 13, 14, new Map()).get(1)?.phase).toBe('closed');
  });

  test('keeps a healthy connection closed', () => {
    expect(run(new Map(), 1, 30, new Map()).get(1)?.phase).toBe('closed');
  });

  test('forgets the state when the edge now connects something else', () => {
    const states = run(new Map(), 1, 2, down);
    expect(breakerAllowance(states, [edge(1, 1, 3)]).size).toBe(0);
  });

  test('lets a load balancer route around the open target', () => {
    const balanced = [node(1, 'client'), node(2, 'lb'), node(3, 'service'), node(4, 'service')];
    const links = [edge(1, 1, 2), edge(2, 2, 3), edge(3, 2, 4)].map((e) => ({ ...e, breaker: e.id === 2 }));
    const result = simulate(balanced, links, 0, new Map(), new Map([[2, 0]]));
    expect(result.edges.get(2)).toBe(0);
    expect(result.edges.get(3)).toBe(100);
    expect(result.throughputRps).toBe(100);
  });
});
