import type { DiagramNode } from '@/types';
import { describe, expect, test } from 'bun:test';
import { groupBounds } from './group-bounds';
import { groupContents } from './group-contents';

const node = (id: number, x: number, y: number, type: DiagramNode['type'] = 'service'): DiagramNode => ({
  id,
  type,
  label: '',
  meta: '',
  tag: '',
  x,
  y,
});

const size = { width: 140, height: 60 };

describe('groups', () => {
  test('wraps nodes on grid lines and then contains them', () => {
    const nodes = [node(1, 100, 100), node(2, 300, 200)];
    const sizes = new Map(nodes.map(({ id }) => [id, size]));
    const bounds = groupBounds(nodes, sizes, 28, 28);
    expect(bounds).toEqual({ x: 56, y: 56, width: 420, height: 252 });

    const group = { ...node(3, bounds.x, bounds.y, 'group'), ...bounds };
    sizes.set(group.id, bounds);
    expect(groupContents([group, ...nodes], sizes, [group]).map(({ id }) => id)).toEqual([1, 2]);
  });

  test('leaves out nodes that only overlap the group', () => {
    const group = node(1, 0, 0, 'group');
    const sizes = new Map([
      [1, { width: 200, height: 200 }],
      [2, size],
    ]);
    expect(groupContents([group, node(2, 100, 0)], sizes, [group])).toEqual([]);
  });
});
