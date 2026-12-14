// Bun has no localStorage, and the diagram store reads it as soon as it is imported. Installed before every test file
// so that no test depends on another having run first.
const memory = new Map<string, string>();

globalThis.localStorage = {
  get length() {
    return memory.size;
  },
  key: (index) => [...memory.keys()][index] ?? null,
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => void memory.set(key, value),
  removeItem: (key) => void memory.delete(key),
  clear: () => memory.clear(),
};
