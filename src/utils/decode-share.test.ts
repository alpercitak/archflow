import { DEFAULT_EDGES, DEFAULT_NODES } from '@/stores/diagram/constants';
import { decodeShare, MAX_SHARE_BYTES } from '@/utils/decode-share';
import { encodeShare } from '@/utils/encode-share';
import { describe, expect, test } from 'bun:test';

describe('share links', () => {
  test('round-trips a diagram, including non-ASCII text, as URL-safe text', async () => {
    const nodes = DEFAULT_NODES.map((node) => ({ ...node, label: `${node.label} → Çıtak 🚀` }));
    const text = await encodeShare(nodes, DEFAULT_EDGES);
    expect(text).toMatch(/^[\w-]+$/);
    expect(await decodeShare(text)).toEqual({ nodes, edges: DEFAULT_EDGES });
  });

  test('rejects damaged text', async () => {
    await expect(decodeShare('not-a-diagram')).rejects.toThrow();
  });

  test('rejects a link that expands too far', async () => {
    const huge = [{ ...DEFAULT_NODES[0], meta: 'a'.repeat(MAX_SHARE_BYTES) }] as typeof DEFAULT_NODES;
    const text = await encodeShare(huge, []);
    expect(text.length).toBeLessThan(10_000);
    await expect(decodeShare(text)).rejects.toThrow('too large');
  });
});
