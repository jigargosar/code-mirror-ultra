// Shared mock data: main thread and tree-sitter worker each generate their
// own copy from the line count. Sending 250k lines via postMessage costs a
// ~190ms structured clone (VM measure) on every load; generating is cheaper
// and keeps warm refresh fast. Edit ops keep the two copies in sync.
const templates = [
  i => `export function computeBlock_${i}(input, offset) {`,
  i => `  const base = (input[offset & 1023] ^ ${i}) >>> 0;`,
  i => `  let acc = base + ${i % 97};`,
  i => `  const label = "block-${i}";`,
  i => `  for (let k = 0; k < 16; k++) {`,
  i => `    acc = Math.imul(acc ^ (k << 3), 0x85ebca6b) >>> 0;`,
  i => `  }`,
  i => `  // Synthetic benchmark node #${i}`,
  i => `  return (acc ^ (acc >>> 13)) >>> 0;`,
  i => `}`,
];
export const generateLines = count =>
  Array.from({ length: count }, (_, i) => templates[i % templates.length](i));
