import type { DiagramEdge, DiagramNode } from '@/types';

/** The diagram as compressed, URL-safe base64 text. */
export const encodeShare = async (nodes: Array<DiagramNode>, edges: Array<DiagramEdge>): Promise<string> => {
  const stream = new Blob([JSON.stringify({ nodes, edges })])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};
