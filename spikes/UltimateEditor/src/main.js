// UltimateEditor spike: tree-sitter first, normal/insert/visual, mock data.
import "./style.css";
// Canvas viewport-sliced render, lines-array storage, snapshot undo.
import { Parser, Language, Query, Edit } from "./web-tree-sitter.js";
import { WEB_TREE_SITTER_WASM_B64 } from "./web-tree-sitter.wasm.b64.js";
import { JS_GRAMMAR_WASM_B64 } from "./tree-sitter-javascript.wasm.b64.js";

const b64ToBytes = b64 => Uint8Array.from(atob(b64), c => c.charCodeAt(0));

const wrap = document.getElementById("wrap");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
const status = document.getElementById("status");

const FONT_SIZE = 14, LINE_HEIGHT = 20, GUTTER = 72, PAD = 12;
const FONT = `${FONT_SIZE}px ui-monospace, Consolas, monospace`;
const COLORS = {
  keyword: "#ff7b72", variable: "#e6edf3", property: "#79c0ff",
  string: "#a5d6ff", comment: "#8b949e", number: "#7ee787",
  function: "#d2a8ff", plain: "#e6edf3",
};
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

const params = new URLSearchParams(location.search);
const LINE_COUNT = Math.max(10, parseInt(params.get("lines") || "250000", 10) || 250000);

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
let lines = Array.from({ length: LINE_COUNT }, (_, i) => templates[i % templates.length](i));
let offsets = new Uint32Array(LINE_COUNT + 1);
function rebuildOffsets(from = 0) {
  // Resizing zeroes the array: prefix offsets would be lost, so rebuild all.
  if (offsets.length !== lines.length + 1) { offsets = new Uint32Array(lines.length + 1); from = 0; }
  for (let i = from; i < lines.length; i++) offsets[i + 1] = offsets[i] + lines[i].length + 1;
}
rebuildOffsets();

let row = 0, col = 0, scrollTop = 0, scrollLeft = 0;
let width = 0, height = 0, charWidth = 8.4, dpr = 1;
let parser = null, tree = null, query = null;
let parseMs = null, reparseMs = null, treeError = null, parsePending = false;
let undoStack = [], redoStack = [];
let mode = "normal"; // normal | insert | visual | visual-line
let count = "", pending = ""; // pending: g d y
let yank = { text: "", linewise: false };
let anchor = null; // {row,col} visual anchor
let goalCol = 0;
let captureCache = { key: "", spans: [] };

const inputCallback = (index, position) => {
  const r = position.row;
  if (r >= lines.length) return undefined;
  const c = position.column; // position-based: immune to stale byte offsets
  const line = lines[r];
  if (c < 0 || c > line.length) return undefined;
  return c === line.length ? "\n" : line.slice(c);
};

async function initTreeSitter() {
  try {
    await Parser.init({ wasmBinary: b64ToBytes(WEB_TREE_SITTER_WASM_B64) });
    const lang = await Language.load(b64ToBytes(JS_GRAMMAR_WASM_B64));
    parser = new Parser();
    parser.setLanguage(lang);
    query = new Query(lang, QUERY_SRC);
    const t0 = performance.now();
    tree = parser.parse(inputCallback);
    parseMs = performance.now() - t0;
    treeError = tree.rootNode.hasError;
  } catch (e) {
    status.textContent = "tree-sitter failed to load: " + e.message + " — serve over http, not file://";
    console.error(e);
  }
}

let reparseTimer = null, needFullParse = false;
function scheduleReparse(full = false) {
  if (!parser) return;
  needFullParse = needFullParse || full;
  parsePending = true;
  clearTimeout(reparseTimer);
  reparseTimer = setTimeout(() => {
    const t0 = performance.now();
    const old = needFullParse ? null : tree;
    tree = parser.parse(inputCallback, old);
    reparseMs = performance.now() - t0;
    treeError = tree.rootNode.hasError;
    needFullParse = false;
    parsePending = false;
    captureCache.key = "";
  }, 120);
}

// One edit primitive: replace range (r1,c1)-(r2,c2) with text (may contain \n).
function applyEdit(r1, c1, r2, c2, text, recordUndo = true) {
  if (recordUndo) {
    undoStack.push({ lines: lines.slice(), row, col });
    if (undoStack.length > 200) undoStack.shift();
    redoStack = [];
  }
  const startIndex = offsets[r1] + c1;
  const oldEndIndex = offsets[r2] + c2;
  const before = lines[r1].slice(0, c1);
  const after = lines[r2].slice(c2);
  const inserted = (before + text + after).split("\n");
  lines.splice(r1, r2 - r1 + 1, ...inserted);
  const newLines = text.split("\n");
  const newEndRow = r1 + newLines.length - 1;
  const newEndCol = newLines.length === 1 ? c1 + text.length : newLines[newLines.length - 1].length;
  rebuildOffsets(r1);
  if (tree && !needFullParse) {
    tree.edit(new Edit({
      startIndex, oldEndIndex, newEndIndex: startIndex + text.length,
      startPosition: { row: r1, column: c1 },
      oldEndPosition: { row: r2, column: c2 },
      newEndPosition: { row: newEndRow, column: newEndCol },
    }));
  }
  row = newEndRow; col = newEndCol;
  clampCursor(); ensureVisible();
  scheduleReparse(!tree);
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push({ lines: lines.slice(), row, col });
  const s = undoStack.pop();
  lines = s.lines; row = s.row; col = s.col;
  rebuildOffsets(); clampCursor(); ensureVisible();
  scheduleReparse(true);
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push({ lines: lines.slice(), row, col });
  const s = redoStack.pop();
  lines = s.lines; row = s.row; col = s.col;
  rebuildOffsets(); clampCursor(); ensureVisible();
  scheduleReparse(true);
}

function clampCursor() {
  row = Math.max(0, Math.min(lines.length - 1, row));
  const max = mode === "insert" ? lines[row].length : Math.max(0, lines[row].length - 1);
  col = Math.max(0, Math.min(max, col));
}
function selRange() {
  const a = anchor, b = { row, col };
  return (a.row < b.row || (a.row === b.row && a.col <= b.col)) ? [a, b] : [b, a];
}
function ensureVisible() {
  const top = row * LINE_HEIGHT;
  if (top < scrollTop) scrollTop = top;
  else if (top + LINE_HEIGHT > scrollTop + height - 24) scrollTop = top + LINE_HEIGHT - (height - 24);
  const cx = col * charWidth;
  if (cx < scrollLeft) scrollLeft = cx;
  else if (cx > scrollLeft + width - GUTTER - PAD - charWidth) scrollLeft = cx - (width - GUTTER - PAD - charWidth);
  clampScroll();
}
function clampScroll() {
  scrollTop = Math.max(0, Math.min(Math.max(0, lines.length * LINE_HEIGHT - height + 24), scrollTop));
  scrollLeft = Math.max(0, scrollLeft);
}

function resize() {
  dpr = window.devicePixelRatio || 1;
  width = wrap.clientWidth; height = wrap.clientHeight;
  canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
  canvas.style.width = width + "px"; canvas.style.height = height + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = FONT;
  charWidth = ctx.measureText("M").width;
  clampScroll();
}

function viewportSpans(first, last) {
  if (!tree || !query) return [];
  const key = `${first}:${last}:${parsePending}:${reparseMs}`;
  if (captureCache.key === key) return captureCache.spans;
  let spans = [];
  try {
    spans = query.captures(tree.rootNode, {
      startPosition: { row: first, column: 0 },
      endPosition: { row: last + 1, column: 0 },
    }).map(c => ({
      name: c.name,
      sr: c.node.startPosition.row, sc: c.node.startPosition.column,
      er: c.node.endPosition.row, ec: c.node.endPosition.column,
    }));
  } catch (e) { console.error(e); }
  captureCache = { key, spans };
  return spans;
}

let frames = 0, fpsTime = performance.now(), fps = 0, drawMs = 0;
function render() {
  const t0 = performance.now();
  ctx.fillStyle = "#0d1117"; ctx.fillRect(0, 0, width, height);
  const first = Math.floor(scrollTop / LINE_HEIGHT);
  const count = Math.ceil(height / LINE_HEIGHT) + 1;
  const last = Math.min(lines.length - 1, first + count);
  const offY = -(scrollTop % LINE_HEIGHT);
  const textX = GUTTER + PAD - scrollLeft;
  const startChar = Math.max(0, Math.floor(scrollLeft / charWidth));
  const maxChars = Math.ceil((width - GUTTER) / charWidth) + 4;

  if (anchor && (mode === "visual" || mode === "visual-line")) {
    const [a, b] = selRange();
    ctx.fillStyle = "#264f78";
    for (let i = Math.max(a.row, first); i <= Math.min(b.row, last); i++) {
      const sc = mode === "visual-line" || i > a.row ? 0 : a.col;
      const ec = mode === "visual-line" || i < b.row ? lines[i].length + 1 : b.col + 1;
      ctx.fillRect(textX + sc * charWidth, offY + (i - first) * LINE_HEIGHT, Math.max(charWidth, (ec - sc) * charWidth), LINE_HEIGHT);
    }
  }
  if (row >= first && row <= last) {
    ctx.fillStyle = "#161b22";
    ctx.fillRect(GUTTER, offY + (row - first) * LINE_HEIGHT, width - GUTTER, LINE_HEIGHT);
  }
  const spans = viewportSpans(first, last);
  const byRow = new Map();
  for (const s of spans) {
    for (let r = Math.max(s.sr, first); r <= Math.min(s.er, last); r++) {
      if (!byRow.has(r)) byRow.set(r, []);
      byRow.get(r).push(s);
    }
  }
  ctx.font = FONT; ctx.textBaseline = "middle"; ctx.textAlign = "left";
  for (let i = first; i <= last; i++) {
    const y = offY + (i - first) * LINE_HEIGHT + LINE_HEIGHT / 2;
    const line = lines[i];
    const rowSpans = (byRow.get(i) || [])
      .map(s => ({ name: s.name, a: s.sr === i ? s.sc : 0, b: s.er === i ? s.ec : line.length }))
      .filter(s => s.b > s.a).sort((x, y2) => x.a - y2.a || y2.b - x.b);
    let pos = startChar;
    const drawSeg = (a, b, color) => {
      a = Math.max(a, startChar); b = Math.min(b, startChar + maxChars);
      if (b <= a) return;
      ctx.fillStyle = color;
      ctx.fillText(line.slice(a, b), textX + a * charWidth, y);
    };
    for (const s of rowSpans) {
      if (s.a > pos) drawSeg(pos, s.a, COLORS.plain);
      if (s.b > pos) { drawSeg(Math.max(s.a, pos), s.b, COLORS[s.name] || COLORS.plain); pos = Math.max(pos, s.b); }
    }
    if (pos < line.length) drawSeg(pos, line.length, COLORS.plain);
    if (i === row) {
      ctx.fillStyle = mode === "insert" ? "#3fb950" : "rgba(63,185,80,0.55)";
      ctx.fillRect(textX + col * charWidth, offY + (i - first) * LINE_HEIGHT + 2, mode === "insert" ? 2 : charWidth, LINE_HEIGHT - 4);
    }
  }
  ctx.fillStyle = "#0d1117"; ctx.fillRect(0, 0, GUTTER, height);
  ctx.fillStyle = "#21262d"; ctx.fillRect(GUTTER - 1, 0, 1, height);
  ctx.textAlign = "right";
  for (let i = first; i <= last; i++) {
    ctx.fillStyle = i === row ? "#f0f6fc" : "#484f58";
    ctx.fillText(String(i + 1), GUTTER - 10, offY + (i - first) * LINE_HEIGHT + LINE_HEIGHT / 2);
  }
  ctx.textAlign = "left";
  drawMs = performance.now() - t0;
  frames++;
  const now = performance.now();
  if (now - fpsTime >= 500) { fps = Math.round(frames * 1000 / (now - fpsTime)); frames = 0; fpsTime = now; updateStatus(); }
  requestAnimationFrame(render);
}

function updateStatus() {
  const err = treeError === null ? "tree: …" :
    treeError ? '<span class="err">tree: ERROR</span>' : '<span class="ok">tree: ok</span>';
  status.innerHTML =
    `<span>${mode.toUpperCase()}${count?" "+count:""}${pending?" "+pending:""}</span><span>Ln ${row + 1} / ${lines.length.toLocaleString()}, Col ${col + 1}</span>` +
    `<span>${fps} FPS (${drawMs.toFixed(2)} ms)</span>` +
    `<span>parse ${parseMs === null ? "…" : parseMs.toFixed(0) + " ms"}</span>` +
    `<span>reparse ${reparseMs === null ? "—" : reparseMs.toFixed(1) + " ms"}${parsePending ? " (pending)" : ""}</span>` +
    `<span>${err}</span>`;
}

wrap.addEventListener("wheel", e => {
  e.preventDefault();
  scrollTop += e.deltaY; scrollLeft += e.deltaX; clampScroll();
}, { passive: false });

canvas.addEventListener("mousedown", e => {
  const r = canvas.getBoundingClientRect();
  row = Math.floor((scrollTop + e.clientY - r.top) / LINE_HEIGHT);
  col = Math.max(0, Math.round((e.clientX - r.left - GUTTER - PAD + scrollLeft) / charWidth));
  clampCursor(); wrap.focus();
});

function setMode(m) { mode = m; count = ""; pending = ""; if (m !== "visual" && m !== "visual-line") anchor = null; clampCursor(); updateStatus(); }
function takeCount(def = 1) { const n = count ? parseInt(count, 10) : def; count = ""; return n; }
function wordMove(dir, n) {
  for (let k = 0; k < n; k++) {
    let r = row, c = col;
    const step = () => { if (dir > 0) { c++; if (c > lines[r].length) { if (r >= lines.length - 1) return false; r++; c = 0; } } else { c--; if (c < 0) { if (r <= 0) return false; r--; c = lines[r].length; } } return true; };
    const cls = ch => ch === undefined || ch === " " || ch === "\t" ? 0 : /[A-Za-z0-9_]/.test(ch) ? 1 : 2;
    let cur = cls(lines[r][c]);
    if (dir > 0) { while (cls(lines[r][c]) === cur && cur !== 0) if (!step()) break; while (cls(lines[r][c]) === 0) if (!step()) break; }
    else { if (!step()) break; while (cls(lines[r][c]) === 0) if (!step()) break; cur = cls(lines[r][c]); while (true) { const pr = r, pc = c; if (!step()) { r = pr; c = pc; break; } if (cls(lines[r][c]) !== cur) { r = pr; c = pc; break; } } }
    row = r; col = c;
  }
}
function deleteLines(n) {
  const r2 = Math.min(lines.length - 1, row + n - 1);
  yank = { text: lines.slice(row, r2 + 1).join("\n"), linewise: true };
  if (row === 0 && r2 === lines.length - 1) applyEdit(0, 0, r2, lines[r2].length, "");
  else if (r2 < lines.length - 1) applyEdit(row, 0, r2 + 1, 0, "");
  else applyEdit(row - 1, lines[row - 1].length, r2, lines[r2].length, "");
  col = Math.min(col, Math.max(0, lines[row].length - 1));
}
function yankLines(n) { const r2 = Math.min(lines.length - 1, row + n - 1); yank = { text: lines.slice(row, r2 + 1).join("\n"), linewise: true }; }
function paste(after, n) {
  for (let k = 0; k < n; k++) {
    if (yank.linewise) {
      if (after) applyEdit(row, lines[row].length, row, lines[row].length, "\n" + yank.text);
      else applyEdit(row, 0, row, 0, yank.text + "\n");
      col = 0;
    } else if (yank.text) {
      const at = after ? Math.min(lines[row].length, col + 1) : col;
      applyEdit(row, at, row, at, yank.text);
      col = at + yank.text.length - 1;
    }
  }
}
function visualOp(op) {
  const [a, b] = selRange();
  if (mode === "visual-line") {
    yank = { text: lines.slice(a.row, b.row + 1).join("\n"), linewise: true };
    if (op === "y") { row = a.row; }
    else { row = a.row; deleteLines(b.row - a.row + 1); if (op === "c") { setMode("insert"); return; } }
  } else {
    const text = a.row === b.row ? lines[a.row].slice(a.col, b.col + 1)
      : [lines[a.row].slice(a.col), ...lines.slice(a.row + 1, b.row), lines[b.row].slice(0, b.col + 1)].join("\n");
    yank = { text, linewise: false };
    if (op === "y") { row = a.row; col = a.col; }
    else { applyEdit(a.row, a.col, b.row, b.col + 1, ""); row = a.row; col = a.col; if (op === "c") { setMode("insert"); return; } }
  }
  setMode("normal");
}

window.addEventListener("keydown", e => {
  const page = Math.max(1, Math.floor(height / LINE_HEIGHT) - 2);
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); clampCursor(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); clampCursor(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === "r" && mode !== "insert") { e.preventDefault(); redo(); clampCursor(); ensureVisible(); return; }
  if (e.ctrlKey && (e.key.toLowerCase() === "d" || e.key.toLowerCase() === "u") && mode !== "insert") {
    e.preventDefault(); row += (e.key.toLowerCase() === "d" ? 1 : -1) * Math.floor(page / 2) * takeCount();
    clampCursor(); col = Math.min(goalCol, Math.max(0, lines[row].length - 1)); ensureVisible(); return;
  }
  if (mode === "insert") {
    switch (e.key) {
      case "Escape": e.preventDefault(); if (col > 0) col--; setMode("normal"); break;
      case "ArrowLeft": e.preventDefault(); if (col > 0) col--; else if (row > 0) { row--; col = lines[row].length; } break;
      case "ArrowRight": e.preventDefault(); if (col < lines[row].length) col++; else if (row < lines.length - 1) { row++; col = 0; } break;
      case "ArrowUp": e.preventDefault(); row--; break;
      case "ArrowDown": e.preventDefault(); row++; break;
      case "Home": e.preventDefault(); col = 0; break;
      case "End": e.preventDefault(); col = lines[row].length; break;
      case "PageUp": e.preventDefault(); row -= page; break;
      case "PageDown": e.preventDefault(); row += page; break;
      case "Enter": e.preventDefault(); applyEdit(row, col, row, col, "\n"); return;
      case "Tab": e.preventDefault(); applyEdit(row, col, row, col, "  "); return;
      case "Backspace": e.preventDefault();
        if (col > 0) applyEdit(row, col - 1, row, col, "");
        else if (row > 0) applyEdit(row - 1, lines[row - 1].length, row, 0, "");
        return;
      case "Delete": e.preventDefault();
        if (col < lines[row].length) applyEdit(row, col, row, col + 1, "");
        else if (row < lines.length - 1) applyEdit(row, col, row + 1, 0, "");
        return;
      default:
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); applyEdit(row, col, row, col, e.key); return; }
        return;
    }
    clampCursor(); ensureVisible(); return;
  }
  // normal / visual
  if (e.key === "Escape") { e.preventDefault(); setMode("normal"); ensureVisible(); return; }
  if (/^[0-9]$/.test(e.key) && !(e.key === "0" && !count)) { count += e.key; updateStatus(); return; }
  const visual = mode === "visual" || mode === "visual-line";
  if (pending === "g") {
    pending = "";
    if (e.key === "g") { row = count ? takeCount() - 1 : 0; clampCursor(); ensureVisible(); }
    count = ""; updateStatus(); return;
  }
  if (pending === "d" || pending === "y") {
    const op = pending; pending = "";
    if (e.key === op) { const n = takeCount(); op === "d" ? deleteLines(n) : yankLines(n); }
    count = ""; clampCursor(); ensureVisible(); updateStatus(); return;
  }
  switch (e.key) {
    case "h": case "ArrowLeft": col -= takeCount(); break;
    case "l": case "ArrowRight": col += takeCount(); break;
    case "j": case "ArrowDown": row += takeCount(); col = goalCol; break;
    case "k": case "ArrowUp": row -= takeCount(); col = goalCol; break;
    case "0": case "Home": col = 0; count = ""; break;
    case "$": case "End": col = lines[row].length - 1; count = ""; break;
    case "w": wordMove(1, takeCount()); break;
    case "b": wordMove(-1, takeCount()); break;
    case "g": pending = "g"; updateStatus(); return;
    case "G": row = count ? takeCount() - 1 : lines.length - 1; break;
    case "PageDown": row += page * takeCount(); break;
    case "PageUp": row -= page * takeCount(); break;
    case "i": if (!visual) setMode("insert"); break;
    case "a": if (!visual) { col = Math.min(lines[row].length, col + 1); setMode("insert"); } break;
    case "A": if (!visual) { col = lines[row].length; setMode("insert"); } break;
    case "I": if (!visual) { col = lines[row].search(/\S/); if (col < 0) col = 0; setMode("insert"); } break;
    case "o": if (!visual) { applyEdit(row, lines[row].length, row, lines[row].length, "\n"); setMode("insert"); } break;
    case "O": if (!visual) { applyEdit(row, 0, row, 0, "\n"); row--; col = 0; setMode("insert"); } break;
    case "d": if (visual) visualOp("d"); else { pending = "d"; updateStatus(); return; } break;
    case "y": if (visual) visualOp("y"); else { pending = "y"; updateStatus(); return; } break;
    case "c": if (visual) visualOp("c"); break;
    case "x": {
      const n = takeCount();
      if (visual) visualOp("d");
      else if (lines[row].length) { yank = { text: lines[row].slice(col, col + n), linewise: false }; applyEdit(row, col, row, Math.min(lines[row].length, col + n), ""); }
      break;
    }
    case "p": if (!visual) paste(true, takeCount()); break;
    case "P": if (!visual) paste(false, takeCount()); break;
    case "u": if (!visual) { undo(); } count = ""; break;
    case "v": if (mode === "visual") setMode("normal"); else { anchor = { row, col }; mode = "visual"; count = ""; } break;
    case "V": if (mode === "visual-line") setMode("normal"); else { anchor = { row, col }; mode = "visual-line"; count = ""; } break;
    default: count = ""; return;
  }
  clampCursor();
  if (!["j", "k", "ArrowDown", "ArrowUp"].includes(e.key)) goalCol = col;
  ensureVisible(); updateStatus();
});


window.addEventListener("resize", resize);
resize();
wrap.focus();
requestAnimationFrame(render);
initTreeSitter().then(updateStatus);
