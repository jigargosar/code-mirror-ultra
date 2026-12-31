// Tree-sitter worker: owns parser/tree/query + its own lines copy.
// Load rule: first load may be slow, after that never slow again.
// 1. Compiled WASM modules cached in IndexedDB (WebAssembly.Module is
//    structured-cloneable in Chrome). Warm load skips base64 decode+compile
//    and never even imports the base64 files (dynamic import on miss only).
//    Runtime instantiates via Emscripten instantiateWasm hook from the
//    cached module; grammar via Language.loadSync(cachedModule).
// 2. Viewport-first parse: includedRanges around the visible rows gives
//    colours fast; full parse runs after in this worker (UI never blocks).
//    Edits/scrolls before full parse use ranged reparse, so dd/undo/scroll
//    stay fast and coloured. Full tree replaces viewport tree when done;
//    edits arriving during the synchronous full parse queue in the event
//    loop and apply to the full tree afterwards, in order.
import { Parser, Language, Query, Edit } from "./web-tree-sitter.js";
import { generateLines } from "./mock.js";

// Bump when either WASM binary changes, or warm loads use stale modules.
const CACHE_VERSION = "v1";
const RUNTIME_KEY = `runtime:${CACHE_VERSION}`;
const GRAMMAR_KEY = `grammar:${CACHE_VERSION}`;
const RANGE_MARGIN = 80;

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
let fullParsed = false, parsedFirst = 0, parsedLast = -1;
let lastFirst = 0, lastLast = 0;
const queued = [];
const loadStats = {
  cache: "miss", cacheError: null, idbMs: null, decodeCompileMs: null,
  runtimeInitMs: null, grammarMs: null, viewportParseMs: null,
  firstColoursMs: null, fullParseMs: null,
};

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
const rangeFor = (first, last) => ({
  startIndex: offsets[first], endIndex: offsets[last + 1],
  startPosition: { row: first, column: 0 },
  endPosition: { row: last + 1, column: 0 },
});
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
  const deltaRows = newLines.length - 1 - (r2 - r1);
  if (deltaRows !== 0 && !fullParsed) {
    if (r2 < parsedFirst) { parsedFirst += deltaRows; parsedLast += deltaRows; }
    else if (r1 <= parsedLast) parsedLast += deltaRows;
    parsedFirst = Math.max(0, parsedFirst);
    parsedLast = Math.min(lines.length - 1, Math.max(parsedFirst, parsedLast));
  }
}

// --- IndexedDB cache of compiled modules ---------------------------------
const idbRequest = req => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error || new Error("IndexedDB request failed"));
});
async function idbOpen() {
  if (typeof indexedDB === "undefined") throw new Error("IndexedDB unavailable in this browser");
  const req = indexedDB.open("ultimate-editor-wasm", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("modules");
  return idbRequest(req);
}
const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
]);
async function idbGetModules() {
  const db = await idbOpen();
  try {
    const store = db.transaction("modules", "readonly").objectStore("modules");
    const [runtimeModule, grammarModule] = await Promise.all([
      idbRequest(store.get(RUNTIME_KEY)), idbRequest(store.get(GRAMMAR_KEY)),
    ]);
    return runtimeModule instanceof WebAssembly.Module &&
      grammarModule instanceof WebAssembly.Module
      ? { runtimeModule, grammarModule } : null;
  } finally { db.close?.(); }
}
async function idbPutModules(runtimeModule, grammarModule) {
  const db = await idbOpen();
  try {
    const tx = db.transaction("modules", "readwrite");
    const store = tx.objectStore("modules");
    store.put(runtimeModule, RUNTIME_KEY);
    store.put(grammarModule, GRAMMAR_KEY);
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error("IndexedDB write failed"));
      tx.onabort = () => reject(tx.error || new Error("IndexedDB write aborted"));
    });
  } finally { db.close?.(); }
}
function cacheWarning(context, err) {
  loadStats.cacheError = `${context}: ${err?.message || err}`;
  postMessage({ type: "warning", context: `wasm cache ${context} (falling back to compile)`, message: err?.message || String(err), stack: err?.stack || "" });
}
const b64ToBytes = b64 => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};
async function loadModules(nocache) {
  let idbBroken = false;
  if (!nocache) {
    const t0 = performance.now();
    try {
      const cached = await withTimeout(idbGetModules(), 2000, "IndexedDB read");
      loadStats.idbMs = performance.now() - t0;
      if (cached) { loadStats.cache = "hit"; return cached; }
      loadStats.cache = "miss (first load)";
    } catch (e) {
      loadStats.idbMs = performance.now() - t0;
      loadStats.cache = "miss (idb error)";
      idbBroken = true;
      cacheWarning("read", e);
    }
  } else {
    loadStats.cache = "miss (nocache)";
  }
  const t1 = performance.now();
  const [{ WEB_TREE_SITTER_WASM_B64 }, { JS_GRAMMAR_WASM_B64 }] = await Promise.all([
    import("./web-tree-sitter.wasm.b64.js"),
    import("./tree-sitter-javascript.wasm.b64.js"),
  ]);
  const [runtimeModule, grammarModule] = await Promise.all([
    WebAssembly.compile(b64ToBytes(WEB_TREE_SITTER_WASM_B64)),
    WebAssembly.compile(b64ToBytes(JS_GRAMMAR_WASM_B64)),
  ]);
  loadStats.decodeCompileMs = performance.now() - t1;
  if (!nocache && !idbBroken) {
    try { await withTimeout(idbPutModules(runtimeModule, grammarModule), 2000, "IndexedDB write"); }
    catch (e) { loadStats.cache += ", store failed"; cacheWarning("write", e); }
  }
  return { runtimeModule, grammarModule };
}

// --- Parse phases ----------------------------------------------------------
function viewportParse(first, last) {
  parsedFirst = Math.max(0, first - RANGE_MARGIN);
  parsedLast = Math.min(lines.length - 1, last + RANGE_MARGIN);
  const t0 = performance.now();
  const old = tree;
  tree = parser.parse(inputCallback, null, { includedRanges: [rangeFor(parsedFirst, parsedLast)] });
  old?.delete?.();
  return performance.now() - t0;
}
function fullParse() {
  if (fullParsed || !ready) return;
  const t0 = performance.now();
  const old = tree;
  tree = parser.parse(inputCallback);
  loadStats.fullParseMs = performance.now() - t0;
  fullParsed = true;
  old?.delete?.();
  const cap = captures(lastFirst, lastLast);
  postMessage({
    type: "parsed", parseMs: loadStats.fullParseMs, loadStats,
    treeError: tree.rootNode.hasError, first: lastFirst, last: lastLast, ...cap,
  });
}

async function init(msg) {
  const initT0 = performance.now();
  // Mock: generate own copy from count (no 250k-line structured clone).
  // Real text can still be passed as msg.lines later.
  lines = msg.lines ?? generateLines(msg.lineCount);
  lastFirst = msg.first; lastLast = msg.last;
  rebuildOffsets();
  const { runtimeModule, grammarModule } = await loadModules(msg.nocache);
  let t0 = performance.now();
  await Parser.init({
    instantiateWasm(imports, success) {
      WebAssembly.instantiate(runtimeModule, imports)
        .then(instance => success(instance, runtimeModule))
        .catch(e => postMessage({ type: "error", context: "runtime instantiate from cached module", message: e.message, stack: e.stack }));
      return {};
    },
  });
  loadStats.runtimeInitMs = performance.now() - t0;
  t0 = performance.now();
  const lang = Language.loadSync(grammarModule);
  loadStats.grammarMs = performance.now() - t0;
  parser = new Parser();
  parser.setLanguage(lang);
  query = new Query(lang, QUERY_SRC);
  loadStats.viewportParseMs = viewportParse(msg.first, msg.last);
  ready = true;
  const cap = captures(msg.first, msg.last);
  loadStats.firstColoursMs = performance.now() - initT0;
  // Ranged tree can report ERROR where the range cuts a construct; only the
  // full tree's error state is meaningful, so treeError stays null here.
  postMessage({
    type: "viewport", loadStats, treeError: null,
    first: msg.first, last: msg.last, ...cap,
  });
  for (const queuedMsg of queued.splice(0)) handle(queuedMsg);
  setTimeout(() => {
    try { fullParse(); }
    catch (e) { postMessage({ type: "error", context: "worker full parse", message: e.message, stack: e.stack }); }
  }, 0);
}

function handle(msg) {
  try {
    if (msg.type === "init") { init(msg).catch(e => postMessage({ type: "error", context: "worker init", message: e.message, stack: e.stack })); return; }
    if (!ready) { queued.push(msg); return; }
    if (msg.type === "edits") {
      lastFirst = msg.first; lastLast = msg.last;
      for (const e of msg.edits) applyEditToWorker(e);
      const t0 = performance.now();
      const old = tree;
      tree = fullParsed
        ? parser.parse(inputCallback, old)
        : parser.parse(inputCallback, old, { includedRanges: [rangeFor(parsedFirst, parsedLast)] });
      const reparseMs = performance.now() - t0;
      old?.delete?.();
      const cap = captures(msg.first, msg.last);
      postMessage({
        type: "reparsed", reparseMs, phase: fullParsed ? "full" : "viewport",
        treeError: fullParsed ? tree.rootNode.hasError : null,
        first: msg.first, last: msg.last, ...cap,
      });
    } else if (msg.type === "captures") {
      lastFirst = msg.first; lastLast = msg.last;
      let rangeParseMs = null;
      if (!fullParsed && (msg.first < parsedFirst || msg.last > parsedLast)) {
        rangeParseMs = viewportParse(msg.first, msg.last);
      }
      const cap = captures(msg.first, msg.last);
      postMessage({ type: "captures", rangeParseMs, first: msg.first, last: msg.last, ...cap });
    }
  } catch (e) {
    postMessage({ type: "error", context: "worker " + msg.type, message: e.message, stack: e.stack });
  }
}
self.onmessage = e => handle(e.data);
self.onerror = e => postMessage({ type: "error", context: "worker onerror", message: e.message, stack: "" });
