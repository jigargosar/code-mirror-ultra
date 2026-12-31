// UltimateEditor spike: tree-sitter first, normal/insert/visual, mock data.
import "./style.css";
import { generateLines } from "./mock.js";
// Canvas viewport-sliced render, lines-array storage, inverse-patch undo.
// Tree-sitter lives in ts-worker.js: reparse at 250k lines is ~150ms of WASM
// subtree-walking regardless of input callback, so it must not block the UI.
// Load: real .wasm files via compileStreaming (Chrome code cache) +
// viewport-first parse, so only the first load is slow; refresh shows
// colours fast, full parse follows.

const errorsEl = document.createElement("div");
errorsEl.id = "errors";
errorsEl.hidden = true;
document.body.appendChild(errorsEl);
const errorLog = [];
function showError(context, err) {
  const msg = err?.message || String(err);
  const stack = err?.stack || "";
  errorLog.push({ context, message: msg, stack, at: new Date().toISOString() });
  console.error(context, err);
  errorsEl.hidden = false;
  const item = document.createElement("div");
  item.className = "error-item";
  const text = document.createElement("pre");
  text.textContent = `ERROR [${context}] ${msg}\n${stack}`;
  // Same Copy diagnostics as the stats panel: one copy place, full JSON
  // including this error, so evidence is one click from the banner too.
  const copyBtn = document.createElement("button");
  copyBtn.textContent = "Copy diagnostics";
  copyBtn.onclick = () => copyDiagnostics(copyBtn);
  const btn = document.createElement("button");
  btn.textContent = "dismiss";
  btn.onclick = () => { item.remove(); if (!errorsEl.children.length) errorsEl.hidden = true; };
  item.append(text, copyBtn, btn);
  errorsEl.appendChild(item);
}
window.addEventListener("error", e => showError("window.onerror", e.error || e.message));
window.addEventListener("unhandledrejection", e => showError("unhandledrejection", e.reason));

const statsEl = document.createElement("div");
statsEl.id = "stats";
const statsTextEl = document.createElement("div");
const copyDiagBtn = document.createElement("button");
copyDiagBtn.id = "copy-diagnostics";
copyDiagBtn.textContent = "Copy diagnostics";
copyDiagBtn.onclick = () => copyDiagnostics(copyDiagBtn);
statsEl.append(statsTextEl, copyDiagBtn);
document.body.appendChild(statsEl);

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

const params = new URLSearchParams(location.search);
const LINE_COUNT = Math.max(10, parseInt(params.get("lines") || "250000", 10) || 250000);

let lines = generateLines(LINE_COUNT);

let row = 0, col = 0, scrollTop = 0, scrollLeft = 0;
let width = 0, height = 0, charWidth = 8.4, dpr = 1;
let worker = null, workerReady = false;
let parseMs = null, reparseMs = null, treeError = null, parsePending = false;
let loadStats = null, parsePhase = "loading"; // loading | viewport | full
let capturesMs = null, capturesCount = 0, lastOp = "-", lastOpMs = 0;
let undoStack = [], redoStack = [];
let mode = "normal"; // normal | insert | visual | visual-line
let count = "", pending = ""; // pending: g d y
let yank = { text: "", linewise: false };
let anchor = null; // {row,col} visual anchor
let goalCol = 0;
let spanCache = { first: -1, last: -1, spans: [] };
let pendingEdits = [], editTimer = null, capturesTimer = null;

function viewportRange() {
  const first = Math.max(0, Math.floor(scrollTop / LINE_HEIGHT));
  const last = Math.min(lines.length - 1, first + Math.ceil(height / LINE_HEIGHT) + 1);
  return { first, last };
}
function initWorker() {
  try {
    worker = new Worker(new URL("./ts-worker.js", import.meta.url), { type: "module" });
  } catch (e) { showError("worker construct", e); return; }
  worker.onerror = e => showError("worker.onerror", e.message || e);
  worker.onmessageerror = e => showError("worker messageerror", e);
  worker.onmessage = e => {
    const m = e.data;
    if (m.type === "error") { showError(m.context, Object.assign(new Error(m.message), { stack: m.stack })); parsePending = false; return; }
    if (m.type === "warning") { showError(m.context, Object.assign(new Error(m.message), { stack: m.stack })); return; }
    if (m.type === "viewport") { workerReady = true; parsePhase = "viewport"; loadStats = m.loadStats; }
    if (m.type === "parsed") { workerReady = true; parsePhase = "full"; parseMs = m.parseMs; loadStats = m.loadStats; treeError = m.treeError; if (!pendingEdits.length) parsePending = false; }
    if (m.type === "reparsed") { reparseMs = m.reparseMs; parsePhase = m.phase; treeError = m.treeError; parsePending = false; }
    if (m.spans) {
      spanCache = { first: m.first, last: m.last, spans: m.spans };
      capturesMs = m.capturesMs; capturesCount = m.spans.length;
    }
    updateStatus();
  };
  parsePending = true;
  worker.postMessage({ type: "init", lineCount: LINE_COUNT, forceBase64: params.get("wasm") === "base64", ...viewportRange() });
}
function flushEdits() {
  editTimer = null;
  if (!worker || !pendingEdits.length) return;
  const edits = pendingEdits; pendingEdits = [];
  worker.postMessage({ type: "edits", edits, ...viewportRange() });
}
function queueEdit(edit) {
  pendingEdits.push(edit);
  parsePending = true;
  // Shift cached spans so colours stay put while worker reparses.
  const deltaRows = edit.text.split("\n").length - 1 - (edit.r2 - edit.r1);
  if (deltaRows !== 0) {
    spanCache.spans = spanCache.spans.filter(sp => sp.er < edit.r1 || sp.sr > edit.r2);
    for (const sp of spanCache.spans) if (sp.sr > edit.r2) { sp.sr += deltaRows; sp.er += deltaRows; }
  }
  clearTimeout(editTimer);
  editTimer = setTimeout(flushEdits, 25);
}
function requestCaptures() {
  if (!worker || !workerReady || pendingEdits.length) return;
  const { first, last } = viewportRange();
  if (first === spanCache.first && last === spanCache.last) return;
  clearTimeout(capturesTimer);
  capturesTimer = setTimeout(() => worker.postMessage({ type: "captures", ...viewportRange() }), 30);
}

// One edit primitive: replace range (r1,c1)-(r2,c2) with text (may contain \n).
function applyEdit(r1, c1, r2, c2, text, recordUndo = true, groupKey = null) {
  const removedText = r1 === r2 ? lines[r1].slice(c1, c2)
    : [lines[r1].slice(c1), ...lines.slice(r1 + 1, r2), lines[r2].slice(0, c2)].join("\n");
  const before = lines[r1].slice(0, c1);
  const after = lines[r2].slice(c2);
  const inserted = (before + text + after).split("\n");
  const newLines = text.split("\n");
  const newEndRow = r1 + newLines.length - 1;
  const newEndCol = newLines.length === 1 ? c1 + text.length : newLines[newLines.length - 1].length;
  if (recordUndo) {
    const top = undoStack[undoStack.length - 1];
    if (groupKey && top && top.groupKey === groupKey &&
        top.redo.r2 === r1 && top.redo.c2 === c1 && r1 === r2) {
      // Merge contiguous typing into one undo unit.
      top.redo.text += text; top.redo.c2 = newEndCol;
      top.undo.c2 = newEndCol;
      top.afterRow = newEndRow; top.afterCol = newEndCol;
    } else {
      undoStack.push({
        groupKey,
        undo: { r1, c1, r2: newEndRow, c2: newEndCol, text: removedText },
        redo: { r1, c1, r2, c2, text },
        beforeRow: row, beforeCol: col, afterRow: newEndRow, afterCol: newEndCol,
      });
      if (undoStack.length > 500) undoStack.shift();
    }
    redoStack = [];
  }
  lines.splice(r1, r2 - r1 + 1, ...inserted);
  queueEdit({ r1, c1, r2, c2, text });
  row = newEndRow; col = newEndCol;
  clampCursor(); ensureVisible();
}
function undo() {
  const entry = undoStack.pop();
  if (!entry) return;
  const e = entry.undo;
  applyEdit(e.r1, e.c1, e.r2, e.c2, e.text, false);
  row = entry.beforeRow; col = entry.beforeCol;
  redoStack.push(entry);
  clampCursor(); ensureVisible(); updateStatus();
}
function redo() {
  const entry = redoStack.pop();
  if (!entry) return;
  const e = entry.redo;
  applyEdit(e.r1, e.c1, e.r2, e.c2, e.text, false);
  row = entry.afterRow; col = entry.afterCol;
  undoStack.push(entry);
  clampCursor(); ensureVisible(); updateStatus();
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
  if (first !== spanCache.first || last !== spanCache.last) requestCaptures();
  return spanCache.spans;
}

let fps = 0, drawMs = 0, lastFrameT = performance.now(), lastStatsT = 0;
const frameTimes = [], drawTimes = [];
const p95 = a => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * 0.95))] : 0;
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
function render() {
  const frameT = performance.now();
  const dt = frameT - lastFrameT; lastFrameT = frameT;
  if (dt > 0 && dt < 1000) {
    fps = fps ? fps * 0.9 + (1000 / dt) * 0.1 : 1000 / dt;
    frameTimes.push(dt); if (frameTimes.length > 120) frameTimes.shift();
  }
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
  drawTimes.push(drawMs); if (drawTimes.length > 120) drawTimes.shift();
  const now = performance.now();
  if (now - lastStatsT >= 250) { lastStatsT = now; updateStatus(); updateStats(); }
  requestAnimationFrame(render);
}

const ms = v => v === null || v === undefined ? "—" : v.toFixed(0) + "ms";
function updateStats() {
  const heap = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + " MB" : "n/a";
  const ls = loadStats;
  statsTextEl.textContent =
    `rAF fps ${fps.toFixed(1)}  frame avg ${avg(frameTimes).toFixed(1)}ms p95 ${p95(frameTimes).toFixed(1)}ms\n` +
    `draw avg ${avg(drawTimes).toFixed(2)}ms p95 ${p95(drawTimes).toFixed(2)}ms\n` +
    (ls
      ? `load wasm ${ls.wasmPath}  compile ${ms(ls.compileMs)}\n` +
        `wasm init ${ms(ls.runtimeInitMs)}  grammar ${ms(ls.grammarMs)}  viewport parse ${ms(ls.viewportParseMs)}\n` +
        `first colours ${ms(ls.firstColoursMs)}  full parse ${ls.fullParseMs === null ? "pending…" : ms(ls.fullParseMs)}\n` +
        (ls.wasmError ? `wasm error: ${ls.wasmError}\n` : "")
      : `load …\n`) +
    `phase ${parsePhase}  reparse ${reparseMs === null ? "—" : reparseMs.toFixed(1) + "ms"}${parsePending ? " (pending)" : ""}\n` +
    `captures ${capturesCount} in ${capturesMs === null ? "—" : capturesMs.toFixed(2) + "ms"}\n` +
    `lines ${lines.length.toLocaleString()}  heap ${heap}\n` +
    `undo ${undoStack.length}  redo ${redoStack.length}\n` +
    `last op ${lastOp} ${lastOpMs.toFixed(2)}ms`;
}
function diagnostics() {
  const round = v => v === null || v === undefined ? null : Math.round(v * 10) / 10;
  const ls = loadStats || {};
  return {
    app: "UltimateEditor",
    timestamp: new Date().toISOString(),
    userAgent: navigator.userAgent,
    url: location.href,
    lines: lines.length,
    mode, row: row + 1, col: col + 1,
    parsePhase, treeError,
    load: {
      wasmPath: ls.wasmPath ?? null, wasmError: ls.wasmError ?? null,
      compileMs: round(ls.compileMs),
      wasmInitMs: round(ls.runtimeInitMs), grammarMs: round(ls.grammarMs),
      viewportParseMs: round(ls.viewportParseMs),
      firstColoursMs: round(ls.firstColoursMs),
      fullParseMs: round(ls.fullParseMs),
    },
    fps: round(fps),
    frameAvgMs: round(avg(frameTimes)), frameP95Ms: round(p95(frameTimes)),
    drawAvgMs: round(avg(drawTimes)), drawP95Ms: round(p95(drawTimes)),
    reparseMs: round(reparseMs), parsePending,
    capturesCount, capturesMs: round(capturesMs),
    heapMB: performance.memory ? round(performance.memory.usedJSHeapSize / 1048576) : null,
    undoDepth: undoStack.length, redoDepth: redoStack.length,
    lastOp, lastOpMs: round(lastOpMs),
    errors: errorLog,
  };
}
async function copyDiagnostics(btn) {
  const text = JSON.stringify(diagnostics(), null, 2);
  try {
    await navigator.clipboard.writeText(text);
  } catch (clipErr) {
    // Fallback: textarea select + execCommand. Failure is shown, not swallowed.
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      if (!ok) throw new Error("execCommand copy returned false");
    } catch (fallbackErr) {
      showError("copy diagnostics", new Error(`clipboard: ${clipErr.message}; fallback: ${fallbackErr.message}`));
      btn.textContent = "Copy failed — see error";
      return;
    }
  }
  btn.textContent = "Copied ✓";
  setTimeout(() => { btn.textContent = "Copy diagnostics"; }, 2000);
  wrap.focus();
}
function updateStatus() {
  const err = parsePhase === "loading" ? "tree: loading…" :
    parsePhase === "viewport" ? "tree: viewport (full parse pending)" :
    treeError ? '<span class="err">tree: ERROR</span>' : '<span class="ok">tree: ok</span>';
  status.innerHTML =
    `<span>${mode.toUpperCase()}${count?" "+count:""}${pending?" "+pending:""}</span><span>Ln ${row + 1} / ${lines.length.toLocaleString()}, Col ${col + 1}</span>` +
    `<span>${fps.toFixed(0)} FPS (${drawMs.toFixed(2)} ms)</span>` +
    `<span>first colours ${loadStats ? ms(loadStats.firstColoursMs) : "…"} (${loadStats ? loadStats.wasmPath : "…"})</span>` +
    `<span>full parse ${parseMs === null ? "pending…" : parseMs.toFixed(0) + " ms"}</span>` +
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

function setMode(m) { const t=undoStack[undoStack.length-1]; if(t) t.groupKey=null; mode = m; count = ""; pending = ""; if (m !== "visual" && m !== "visual-line") anchor = null; clampCursor(); updateStatus(); }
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
  const opT0 = performance.now();
  try { handleKey(e); } catch (err) { showError("keydown " + e.key, err); }
  lastOp = e.key; lastOpMs = performance.now() - opT0;
});
function handleKey(e) {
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
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); applyEdit(row, col, row, col, e.key, true, "insert-typing"); return; }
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
}


window.addEventListener("resize", resize);
resize();
wrap.focus();
requestAnimationFrame(render);
initWorker(); updateStatus(); updateStats();
