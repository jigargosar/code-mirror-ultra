// Modes, selection, word motions and the jump stack.
import { buffer, onEdit } from "./buffer.js";

// mode: NORMAL | INSERT | VISUAL | VISUAL_LINE | COMMAND | SEARCH
// anchor: where the visual selection started
export const cursor = { mode: "NORMAL", anchor: null };

export const isVisual = () => cursor.mode.startsWith("VISUAL");

export function setMode(mode) {
  cursor.mode = mode;
  if (!isVisual()) cursor.anchor = null;
  clampCursor();
}

export function startVisual(mode) {
  cursor.anchor = { row: buffer.row, col: buffer.col };
  setMode(mode);
}

export const clampRow = (row) => Math.max(0, Math.min(buffer.lines.length - 1, row));

export function clampCursor() {
  buffer.row = clampRow(buffer.row);
  const length = buffer.lines[buffer.row].length;
  const maxCol = cursor.mode === "NORMAL" || isVisual() ? length - 1 : length;
  buffer.col = Math.max(0, Math.min(maxCol, buffer.col));
}

// --- Selection ---

// endCol is exclusive. Returns null outside visual mode.
export function selection() {
  if (!cursor.anchor || !isVisual()) return null;
  let a = cursor.anchor;
  let b = { row: buffer.row, col: buffer.col };
  if (a.row > b.row || (a.row === b.row && a.col > b.col)) [a, b] = [b, a];
  const length = buffer.lines[b.row].length;
  const linewise = cursor.mode === "VISUAL_LINE";
  return {
    startRow: a.row,
    startCol: linewise ? 0 : a.col,
    endRow: b.row,
    endCol: linewise ? length : Math.min(length, b.col + 1),
    linewise,
  };
}

export function selectedText() {
  const s = selection();
  const picked = buffer.lines.slice(s.startRow, s.endRow + 1);
  // Cut the end first, so a one-line selection keeps its columns.
  picked[picked.length - 1] = picked.at(-1).slice(0, s.endCol);
  picked[0] = picked[0].slice(s.startCol);
  return picked.join("\n");
}

// --- Word motions ---

export function nextWord() {
  const match = buffer.lines[buffer.row].slice(buffer.col).match(/^\S*\s+/);
  if (match) {
    buffer.col += match[0].length;
  } else if (buffer.row < buffer.lines.length - 1) {
    buffer.row++;
    buffer.col = 0;
  }
}

export function prevWord() {
  const match = buffer.lines[buffer.row].slice(0, buffer.col).match(/\S+\s*$/);
  if (match) {
    buffer.col -= match[0].length;
  } else if (buffer.row > 0) {
    buffer.row--;
    buffer.col = Math.max(0, buffer.lines[buffer.row].length - 1);
  }
}

// --- Jump stack ---

const JUMP_LIMIT = 200;
let jumps = [];
let jumpIndex = -1;

export function clearJumps() {
  jumps = [];
  jumpIndex = -1;
}

// Move the cursor, and remember both ends. Short hops are not remembered.
export function jumpTo(row, col) {
  const from = { row: buffer.row, col: buffer.col };
  const toEdge = row === 0 || row === buffer.lines.length - 1;
  if (toEdge || Math.abs(row - from.row) >= 5) {
    jumps.length = jumpIndex + 1;
    const last = jumps.at(-1);
    if (!last || last.row !== from.row || last.col !== from.col) jumps.push(from);
    jumps.push({ row, col });
    while (jumps.length > JUMP_LIMIT) jumps.shift();
    jumpIndex = jumps.length - 1;
  }
  buffer.row = row;
  buffer.col = col;
}

export function stepJump(dir) {
  const target = jumps[jumpIndex + dir];
  if (!target) return;
  jumpIndex += dir;
  buffer.row = target.row;
  buffer.col = target.col;
}

// Keep remembered jumps on the same text when lines are added or removed above them.
onEdit((start, removed, added) => {
  for (const jump of jumps) {
    if (jump.row >= start + removed) jump.row += added - removed;
    else if (jump.row > start) jump.row = Math.min(jump.row, start + Math.max(0, added - 1));
  }
});
