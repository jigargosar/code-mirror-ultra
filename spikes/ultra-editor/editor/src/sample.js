// Made-up code for testing speed on a large file.
const TEMPLATES = [
  (i) => `export function computeBlock_${i}(input: Uint32Array, offset: number): number {`,
  (i) => `  const label = "node_${i % 2048}";`,
  (i) => `  const seed = (input[offset & 1023] ^ 0x${((i * 2654435761) >>> 0).toString(16)}) >>> 0;`,
  (i) => `  let acc: number = seed + ${i % 97};`,
  () => `  for (let k = 0; k < 16; k++) {`,
  () => `    acc = Math.imul(acc ^ (k << 3), 0x85ebca6b) >>> 0;`,
  () => `  }`,
  (i) => `  // Synthetic benchmark block #${i} — direct viewport-sliced Canvas 2D`,
  () => `  return (acc ^ (acc >>> 13)) >>> 0;`,
  () => `}`,
  () => ``,
];

export const generateSample = (count = 50000) =>
  Array.from({ length: count }, (_, i) => TEMPLATES[i % TEMPLATES.length](i));
