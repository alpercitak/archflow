// Far above any hand-drawn diagram; a small link can otherwise expand without bound.
export const MAX_SHARE_BYTES = 2_000_000;

/** Reverses encodeShare. Throws on text that is damaged or too large; the result is unvalidated. */
export const decodeShare = async (text: string): Promise<unknown> => {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));

  const decoder = new TextDecoder();
  let json = '';
  let size = 0;
  for await (const chunk of stream) {
    size += chunk.byteLength;
    if (size > MAX_SHARE_BYTES) {
      throw new Error('Shared diagram is too large');
    }
    json += decoder.decode(chunk, { stream: true });
  }
  return JSON.parse(json + decoder.decode());
};
