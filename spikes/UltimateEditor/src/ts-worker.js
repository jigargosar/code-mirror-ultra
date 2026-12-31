// Tree-sitter worker: owns parser/tree/query + its own lines copy.
// Main thread sends edits; reparse (~150ms at 250k) never blocks UI.
import { Parser, Language, Query, Edit } from "./web-tree-sitter.js";
import { WEB_TREE_SITTER_WASM_B64 } from "./web-tree-sitter.wasm.b64.js";
import { JS_GRAMMAR_WASM_B64 } from "./tree-sitter-javascript.wasm.b64.js";

const b64ToBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));
const QUERY_SRC = `
(comment) @comment
(string) @string
(template_string) @string
(number) @number
(property_identifier) @property
(function_declaration name: (identifier) @function)
(call_expression function: (identifier) @function)
(identifier) @variable
["const" "let" "var" "function" "return" "for" "if" "else" "export" "import" "from" "new" "class" "async" "await" "of" "in" "typeof" "while" "switch" "case" "break" "default" "try" "catch" "throw"] @keyword
`;

let lines = [], offsets = new Uint32Array(1);
let parser = null, tree = null, query = null, ready = false;
const queued = [];

function rebuildOffsets(from = 0) {
  if (offsets.length !== lines.length + 1) { offsets = new Uint32Array(lines.length + 1); from = 0; }
  for (let i = from; i < lines.length; i++) offsets[i + 1] = offsets[i] + lines[i].length + 1;
}
const inputCallback = (index, position) => {
  const r = position.row;
  if (r >= lines.length) return undefined;
  const line = lines[r], c = position.column;
  if (c < 0 || c > line.length) return undefined;
  return c === line.length ? "\n" : line.slice(c);
};
function captures(first, last) {
  const t0 = performance.now();
  const spans = query.captures(tree.rootNode, {
    startPosition: { row: first, column: 0 },
    endPosition: { row: last + 1, column: 0 },
  }).map(c => ({
    name: c.name,
    sr: c.node.startPosition.row, sc: c.node.startPosition.column,
    er: c.node.endPosition.row, ec: c.node.endPosition.column,
  }));
  return { spans, capturesMs: performance.now() - t0 };
}
function applyEditToWorker({ r1, c1, r2, c2, text }) {
  const startIndex = offsets[r1] + c1;
  const oldEndIndex = offsets[r2] + c2;
  const before = lines[r1].slice(0, c1);
  const after = lines[r2].slice(c2);
  lines.splice(r1, r2 - r1 + 1, ...(before + text + after).split("\n"));
  const newLines = text.split("\n");
  const newEndRow = r1 + newLines.length - 1;
  const newEndCol = newLines.length === 1 ? c1 + text.length : newLines[newLines.length - 1].length;
  rebuildOffsets(r1);
  tree.edit(new Edit({
    startIndex, oldEndIndex, newEndIndex: startIndex + text.length,
    startPosition: { row: r1, column: c1 },
    oldEndPosition: { row: r2, column: c2 },
    newEndPosition: { row: newEndRow, column: newEndCol },
  }));
}

async function init(initLines, first, last) {
  lines = initLines;
  rebuildOffsets();
  await Parser.init({ wasmBinary: b64ToBytes(WEB_TREE_SITTER_WASM_B64) });
  const lang = await Language.load(b64ToBytes(JS_GRAMMAR_WASM_B64));
  parser = new Parser();
  parser.setLanguage(lang);
  query = new Query(lang, QUERY_SRC);
  const t0 = performance.now();
  tree = parser.parse(inputCallback);
  const parseMs = performance.now() - t0;
  ready = true;
  const cap = captures(first, last);
  postMessage({ type: "parsed", parseMs, treeError: tree.rootNode.hasError, first, last, ...cap });
  for (const msg of queued.splice(0)) handle(msg);
}

function handle(msg) {
  try {
    if (msg.type === "init") { init(msg.lines, msg.first, msg.last).catch(e => postMessage({ type: "error", context: "worker init", message: e.message, stack: e.stack })); return; }
    if (!ready) { queued.push(msg); return; }
    if (msg.type === "edits") {
      for (const e of msg.edits) applyEditToWorker(e);
      const t0 = performance.now();
      const old = tree;
      tree = parser.parse(inputCallback, old);
      const reparseMs = performance.now() - t0;
      old.delete?.();
      const cap = captures(msg.first, msg.last);
      postMessage({ type: "reparsed", reparseMs, treeError: tree.rootNode.hasError, first: msg.first, last: msg.last, ...cap });
    } else if (msg.type === "captures") {
      const cap = captures(msg.first, msg.last);
      postMessage({ type: "captures", first: msg.first, last: msg.last, ...cap });
    }
  } catch (e) {
    postMessage({ type: "error", context: "worker " + msg.type, message: e.message, stack: e.stack });
  }
}
self.onmessage = e => handle(e.data);
self.onerror = e => postMessage({ type: "error", context: "worker onerror", message: e.message, stack: "" });
