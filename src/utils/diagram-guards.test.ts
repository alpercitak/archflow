import { hasUniqueIds, isEdge, isNode, isNodeTemplate } from '@/utils/diagram-guards';
import { describe, expect, test } from 'bun:test';

const template = { type: 'service', label: 'Auth Service', meta: 'JWT / OAuth2' };

const node = {
  id: 1,
  type: 'db',
  label: 'PostgreSQL',
  meta: 'Primary DB',
  tag: 'SQL',
  x: 10,
  y: 20,
};

const edge = { id: 1, label: 'reads', from: 1, to: 2, fromPort: 'right', toPort: 'left' };

describe('isNodeTemplate', () => {
  test('accepts a library item', () => {
    expect(isNodeTemplate(template)).toBe(true);
  });

  test('rejects non-object values', () => {
    expect(isNodeTemplate(42)).toBe(false);
    expect(isNodeTemplate({})).toBe(false);
    expect(isNodeTemplate(null)).toBe(false);
  });

  test('rejects an unknown type', () => {
    expect(isNodeTemplate({ ...template, type: 'x' })).toBe(false);
  });

  test('rejects a missing label', () => {
    expect(isNodeTemplate({ type: 'service', meta: 'JWT' })).toBe(false);
  });
});

describe('isNode', () => {
  test('accepts a full node without optional fields', () => {
    expect(isNode(node)).toBe(true);
  });

  test('accepts a node with optional load, capacity and latencyMs', () => {
    expect(isNode({ ...node, load: 0.5, capacity: 300, latencyMs: 12 })).toBe(true);
  });

  test('accepts a valid load profile', () => {
    expect(isNode({ ...node, profile: { kind: 'ramp', peak: 300, startS: 5, durationS: 30 } })).toBe(true);
  });

  test('rejects a load profile with an unknown kind', () => {
    expect(isNode({ ...node, profile: { kind: 'pulse', peak: 300, startS: 5, durationS: 30 } })).toBe(false);
  });

  test('rejects a load profile with a non-numeric peak', () => {
    expect(isNode({ ...node, profile: { kind: 'spike', peak: '300', startS: 5, durationS: 30 } })).toBe(false);
  });

  test('rejects negative amounts and times', () => {
    const profile = { kind: 'ramp', peak: 300, startS: 5, durationS: 30 };
    const fault = { health: 'down', startS: 10, durationS: 20 };
    for (const field of ['load', 'capacity', 'latencyMs']) {
      expect(isNode({ ...node, [field]: -1 })).toBe(false);
    }
    for (const field of ['peak', 'startS', 'durationS']) {
      expect(isNode({ ...node, profile: { ...profile, [field]: -1 } })).toBe(false);
    }
    for (const field of ['startS', 'durationS']) {
      expect(isNode({ ...node, fault: { ...fault, [field]: -1 } })).toBe(false);
    }
  });

  test('accepts a valid scripted fault', () => {
    expect(isNode({ ...node, fault: { health: 'down', startS: 10, durationS: 20 } })).toBe(true);
  });

  test('rejects a scripted fault with an unknown health', () => {
    expect(isNode({ ...node, fault: { health: 'slow', startS: 10, durationS: 20 } })).toBe(false);
  });

  test('rejects a scripted fault with a non-numeric startS', () => {
    expect(isNode({ ...node, fault: { health: 'degraded', startS: '10', durationS: 20 } })).toBe(false);
  });

  test('rejects a string capacity', () => {
    expect(isNode({ ...node, capacity: '300' })).toBe(false);
  });

  test('rejects positions that would be saved as null', () => {
    expect(isNode({ ...node, x: Number.NaN })).toBe(false);
    expect(isNode({ ...node, y: Number.POSITIVE_INFINITY })).toBe(false);
  });

  test('accepts only whole instance counts from 1', () => {
    expect(isNode({ ...node, replicas: 3 })).toBe(true);
    for (const replicas of [0, 1.5, -2, '3']) {
      expect(isNode({ ...node, replicas })).toBe(false);
    }
  });

  test('keeps hit ratio and share between 0 and 100', () => {
    expect(isNode({ ...node, hitPct: 80 })).toBe(true);
    expect(isNode({ ...node, hitPct: 101 })).toBe(false);
    expect(isEdge({ ...edge, sharePct: 0 })).toBe(true);
    expect(isEdge({ ...edge, sharePct: -1 })).toBe(false);
  });

  test('rejects an infinite capacity', () => {
    expect(isNode({ ...node, capacity: Number.POSITIVE_INFINITY })).toBe(false);
  });
});

describe('isEdge', () => {
  test('accepts a valid edge', () => {
    expect(isEdge(edge)).toBe(true);
  });

  test('rejects an invalid port', () => {
    expect(isEdge({ ...edge, fromPort: 'middle' })).toBe(false);
  });
});

describe('hasUniqueIds', () => {
  test('rejects duplicate ids', () => {
    expect(hasUniqueIds([{ id: 1 }, { id: 2 }])).toBe(true);
    expect(hasUniqueIds([{ id: 1 }, { id: 1 }])).toBe(false);
  });
});

describe('edge retries', () => {
  test('accepts a whole number up to the limit', () => {
    expect(isEdge({ ...edge, retries: 5 })).toBe(true);
    for (const retries of [-1, 1.5, 6, '2']) {
      expect(isEdge({ ...edge, retries })).toBe(false);
    }
  });
});

describe('edge timeout', () => {
  test('accepts only a positive number', () => {
    expect(isEdge({ ...edge, timeoutMs: 200 })).toBe(true);
    for (const timeoutMs of [0, -5, '200', Number.POSITIVE_INFINITY]) {
      expect(isEdge({ ...edge, timeoutMs })).toBe(false);
    }
  });
});

describe('edge breaker', () => {
  test('is on or off', () => {
    expect(isEdge({ ...edge, breaker: true })).toBe(true);
    expect(isEdge({ ...edge, breaker: 'yes' })).toBe(false);
  });
});
