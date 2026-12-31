// The text, the cursor position, and undo. Every edit goes through edit().
export const buffer = { name: "", lines: [""], row: 0, col: 0 };

const UNDO_LIMIT = 500;
let undoStack = [];
let redoStack = [];
const listeners = [];

// fn(startRow, removedCount, addedCount) runs after every change, undo and redo included.
export const onEdit = (fn) => listeners.push(fn);

export function setLines(lines, name) {
  Object.assign(buffer, { name, lines: lines.length ? lines : [""], row: 0, col: 0 });
  undoStack = [];
  redoStack = [];
}

function splice(start, removed, added, cursor) {
  buffer.lines.splice(start, removed, ...added);
  buffer.row = cursor.row;
  buffer.col = cursor.col;
  for (const fn of listeners) fn(start, removed, added.length);
}

// Replace `count` lines from `start` with `newLines`, then put the cursor at `after`.
export function edit(start, count, newLines, after) {
  if (count === buffer.lines.length && newLines.length === 0) newLines = [""];
  const before = { row: buffer.row, col: buffer.col };
  const oldLines = buffer.lines.slice(start, start + count);
  undoStack.push({ start, oldLines, newLines, before, after });
  if (undoStack.length > UNDO_LIMIT) undoStack.shift();
  redoStack = [];
  splice(start, count, newLines, after);
}

export function undo() {
  const e = undoStack.pop();
  if (!e) return;
  redoStack.push(e);
  splice(e.start, e.newLines.length, e.oldLines, e.before);
}

export function redo() {
  const e = redoStack.pop();
  if (!e) return;
  undoStack.push(e);
  splice(e.start, e.oldLines.length, e.newLines, e.after);
}

export function insertText(text) {
  const { row, col, lines } = buffer;
  const parts = text.replace(/\r\n/g, "\n").split("\n");
  parts[0] = lines[row].slice(0, col) + parts[0];
  const after = { row: row + parts.length - 1, col: parts.at(-1).length };
  parts[parts.length - 1] += lines[row].slice(col);
  edit(row, 1, parts, after);
}

// Delete from position a up to, not including, position b.
export function deleteRange(a, b) {
  const merged = buffer.lines[a.row].slice(0, a.col) + buffer.lines[b.row].slice(b.col);
  edit(a.row, b.row - a.row + 1, [merged], { row: a.row, col: a.col });
}
