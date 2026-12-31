// What each key does. Tables map a key sequence to an action.
import { buffer, edit, undo, redo, insertText, deleteRange } from "./buffer.js";
import {
  cursor, isVisual, setMode, startVisual, clampRow, clampCursor,
  selection, selectedText, nextWord, prevWord, jumpTo, stepJump,
} from "./cursor.js";
import { runSearch, stepSearch, clearSearch } from "./search.js";
import { view, showCursor, LINE_HEIGHT } from "./view.js";
import { runBenchmark } from "./bench.js";

// Half-typed input, shown in the status bar. line: the text after : or /
export const input = { count: "", pending: "", line: "" };

// --- Yank and delete ---

const register = { text: "", linewise: false };

function yank(text, linewise, toClipboard = true) {
  register.text = text;
  register.linewise = linewise;
  if (toClipboard && text) navigator.clipboard.writeText(text);
}

const deleteLines = (row, count) => edit(row, count, [], { row, col: 0 });

function yankSelection() {
  yank(selectedText(), cursor.mode === "VISUAL_LINE");
  setMode("NORMAL");
}

export function deleteSelection() {
  const s = selection();
  yank(selectedText(), s.linewise);
  if (s.linewise) deleteLines(s.startRow, s.endRow - s.startRow + 1);
  else deleteRange({ row: s.startRow, col: s.startCol }, { row: s.endRow, col: s.endCol });
  setMode("NORMAL");
}

function put() {
  if (!register.text) return;
  if (register.linewise) {
    const row = buffer.row + 1;
    edit(row, 0, register.text.split("\n"), { row, col: 0 });
  } else {
    buffer.col = Math.min(currentLine().length, buffer.col + 1);
    insertText(register.text);
    buffer.col = Math.max(0, buffer.col - 1);
  }
}

// --- Helpers for the tables ---

const currentLine = () => buffer.lines[buffer.row];
const currentIndent = () => currentLine().match(/^\s*/)[0];
const repeat = (n, fn) => { for (let i = 0; i < n; i++) fn(); };

function halfPage(n) {
  const rows = Math.max(1, Math.floor(view.height / LINE_HEIGHT / 2));
  jumpTo(clampRow(buffer.row + rows * n), buffer.col);
}

function openLine(row) {
  const indent = currentIndent();
  edit(row, 0, [indent], { row, col: indent.length });
  setMode("INSERT");
}

function startLine(mode) {
  input.line = "";
  setMode(mode);
}

// --- Key tables ---
// n: the typed count, or 1. count: the typed count, or null.

const NORMAL = {
  h: (n) => { buffer.col -= n; },
  l: (n) => { buffer.col += n; },
  j: (n) => { buffer.row += n; },
  k: (n) => { buffer.row -= n; },
  0: () => { buffer.col = 0; },
  $: () => { buffer.col = currentLine().length - 1; },
  w: (n) => repeat(n, nextWord),
  b: (n) => repeat(n, prevWord),
  gg: (n) => jumpTo(clampRow(n - 1), 0),
  G: (n, count) => jumpTo(clampRow((count ?? buffer.lines.length) - 1), buffer.col),
  "C-d": (n) => halfPage(n),
  "C-u": (n) => halfPage(-n),
  "C-o": () => stepJump(-1),
  "C-i": () => stepJump(1),
  n: () => stepSearch(1),
  N: () => stepSearch(-1),

  i: () => setMode("INSERT"),
  a: () => { setMode("INSERT"); buffer.col++; },
  o: () => openLine(buffer.row + 1),
  O: () => openLine(buffer.row),
  v: () => startVisual("VISUAL"),
  V: () => startVisual("VISUAL_LINE"),
  ":": () => startLine("COMMAND"),
  "/": () => startLine("SEARCH"),

  u: undo,
  "C-r": redo,
  p: put,
  x: () => {
    const { row, col } = buffer;
    if (!currentLine()) return;
    yank(currentLine()[col], false, false);
    deleteRange({ row, col }, { row, col: col + 1 });
  },
  dd: (n) => {
    const count = Math.min(n, buffer.lines.length - buffer.row);
    yank(buffer.lines.slice(buffer.row, buffer.row + count).join("\n"), true, false);
    deleteLines(buffer.row, count);
  },
  yy: (n) => yank(buffer.lines.slice(buffer.row, buffer.row + n).join("\n"), true),
};

const VISUAL = {
  ...NORMAL,
  y: yankSelection,
  "C-c": yankSelection,
  d: deleteSelection,
  x: deleteSelection,
  Escape: () => setMode("NORMAL"),
};
// No undo or redo during a selection, as in vim.
delete VISUAL.u;
delete VISUAL["C-r"];

const INSERT = {
  Escape: () => { buffer.col--; setMode("NORMAL"); },
  Tab: () => insertText("  "),
  Enter: () => insertText("\n" + currentIndent()),
  Backspace: () => {
    const { row, col, lines } = buffer;
    if (col > 0) deleteRange({ row, col: col - 1 }, { row, col });
    else if (row > 0) deleteRange({ row: row - 1, col: lines[row - 1].length }, { row, col: 0 });
  },
};

const ARROWS = { ArrowLeft: "h", ArrowRight: "l", ArrowDown: "j", ArrowUp: "k" };
const MODIFIERS = ["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock"];

// Browser shortcuts and scroll keys the page must never act on.
const BLOCKED = /^(C-[dufgspwoir]|Arrow\w+| |Tab|Page(Up|Down)|Home|End)$/;

// --- : commands ---

function runCommand(text) {
  const command = text.trim();
  if (/^\d+$/.test(command)) jumpTo(clampRow(command - 1), 0);
  else if (command === "$") jumpTo(buffer.lines.length - 1, 0);
  else if (command === "noh" || command === "nohlsearch") clearSearch();
  else if (command === "bench" || command === "test") runBenchmark();
}

// --- Key handling ---

function lineKey(key) {
  if (key === "Escape") {
    setMode("NORMAL");
  } else if (key === "Enter") {
    const run = cursor.mode === "SEARCH" ? runSearch : runCommand;
    setMode("NORMAL");
    run(input.line);
    finish();
  } else if (key === "Backspace") {
    input.line = input.line.slice(0, -1);
    if (!input.line) setMode("NORMAL");
  } else if (key.length === 1) {
    input.line += key;
  }
}

function insertKey(e, key) {
  const action = INSERT[key];
  if (!action && (key.length !== 1 || e.altKey)) return;
  e.preventDefault();
  if (action) action();
  else insertText(key);
  finish();
}

function normalKey(e, key) {
  if (/^[1-9]$/.test(key) || (key === "0" && input.count)) {
    input.count += key;
    return;
  }
  const table = isVisual() ? VISUAL : NORMAL;
  const isPrefix = (keys) => Object.keys(table).some((k) => k.length === 2 && keys.length === 1 && k.startsWith(keys));

  key = ARROWS[key] ?? key;
  let keys = input.pending + key;
  if (!table[keys] && !isPrefix(keys)) keys = key;

  const action = table[keys];
  if (!action && isPrefix(keys)) {
    e.preventDefault();
    input.pending = keys;
    return;
  }
  const count = input.count ? Number(input.count) : null;
  input.count = "";
  input.pending = "";
  if (!action) return;
  e.preventDefault();
  action(count ?? 1, count);
  finish();
}

function finish() {
  clampCursor();
  showCursor();
}

export function onKeyDown(e) {
  if (MODIFIERS.includes(e.key)) return;
  const key = e.ctrlKey || e.metaKey ? `C-${e.key.toLowerCase()}` : e.key;
  if (BLOCKED.test(key)) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (cursor.mode === "COMMAND" || cursor.mode === "SEARCH") {
    e.preventDefault();
    lineKey(key);
  } else if (cursor.mode === "INSERT") {
    insertKey(e, key);
  } else {
    normalKey(e, key);
  }
}

export function pasteText(text) {
  if (isVisual()) deleteSelection();
  insertText(text);
  finish();
}
