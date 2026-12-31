// Draws the visible lines on the canvas.
import { buffer } from "./buffer.js";
import { cursor, selection } from "./cursor.js";
import { search } from "./search.js";
import { view, scrollTo, LINE_HEIGHT, GUTTER_WIDTH, TEXT_LEFT } from "./view.js";

const FONT = '14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
const SCROLLBAR_WIDTH = 12;

const canvas = document.getElementById("editor-canvas");
const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });

export function resize() {
  const dpr = window.devicePixelRatio || 1;
  view.width = canvas.parentElement.clientWidth - SCROLLBAR_WIDTH;
  view.height = canvas.parentElement.clientHeight;
  canvas.width = Math.floor(view.width * dpr);
  canvas.height = Math.floor(view.height * dpr);
  canvas.style.width = `${view.width}px`;
  canvas.style.height = `${view.height}px`;
  // Resizing a canvas resets its settings, so they are set again here.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = FONT;
  ctx.textBaseline = "middle";
  view.charWidth = ctx.measureText("M").width;
  scrollTo(view.top);
}

// --- Syntax colours ---

const KEYWORDS = new Set(
  ("export import from function const let var for while if else return switch case break " +
    "new async await interface type class true false null").split(" "),
);
const TYPES = new Set(
  "number string boolean void Uint32Array Float32Array ArrayBuffer Promise Map Set RegExp".split(" "),
);
// Comment, "string", 'string', word, number. Anything between matches is plain.
const TOKEN = /\/\/.*|"(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|[A-Za-z_]\w*|\d[\dA-Fa-fx.]*/g;
const PLAIN = "#c9d1d9";

function tokenColor(token) {
  if (token.startsWith("//")) return "#8b949e";
  if (/^["']/.test(token)) return "#a5d6ff";
  if (/^\d/.test(token)) return "#7ee787";
  if (KEYWORDS.has(token)) return "#ff7b72";
  if (TYPES.has(token)) return "#79c0ff";
  return "#e6edf3";
}

// Draw the columns from..to of a line whose column 0 is at x.
function drawLine(line, x, midY, from, to) {
  const draw = (start, end, color) => {
    start = Math.max(start, from);
    end = Math.min(end, to);
    if (end <= start) return;
    ctx.fillStyle = color;
    ctx.fillText(line.slice(start, end), x + start * view.charWidth, midY);
  };
  let done = 0;
  for (const match of line.matchAll(TOKEN)) {
    if (match.index >= to) break;
    draw(done, match.index, PLAIN);
    done = match.index + match[0].length;
    draw(match.index, done, tokenColor(match[0]));
  }
  draw(done, to, PLAIN);
}

// --- Frame ---

export function render() {
  const { width, height, charWidth } = view;
  const { lines, row, col } = buffer;
  const first = Math.floor(view.top / LINE_HEIGHT);
  const last = Math.min(lines.length - 1, first + Math.ceil(height / LINE_HEIGHT) + 1);
  const textX = TEXT_LEFT - view.left;
  const rowY = (r) => r * LINE_HEIGHT - view.top;
  const colX = (c) => textX + c * charWidth;
  const fill = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  fill("#0d1117", 0, 0, width, height);
  fill("#161b22", GUTTER_WIDTH, rowY(row), width - GUTTER_WIDTH, LINE_HEIGHT);

  const s = selection();
  if (s) {
    const color = "rgba(137, 87, 229, 0.35)";
    for (let r = Math.max(first, s.startRow); r <= Math.min(last, s.endRow); r++) {
      if (s.linewise) {
        fill(color, GUTTER_WIDTH, rowY(r), width - GUTTER_WIDTH, LINE_HEIGHT);
      } else {
        const start = r === s.startRow ? s.startCol : 0;
        const end = r === s.endRow ? s.endCol : lines[r].length;
        fill(color, colX(start), rowY(r), Math.max(1, end - start) * charWidth, LINE_HEIGHT);
      }
    }
  }

  for (let i = 0; i < search.matches.length; i++) {
    const m = search.matches[i];
    if (m.row < first) continue;
    if (m.row > last) break;
    const color = i === search.active ? "rgba(255, 166, 87, 0.45)" : "rgba(63, 185, 80, 0.25)";
    fill(color, colX(m.startCol), rowY(m.row) + 1, (m.endCol - m.startCol) * charWidth, LINE_HEIGHT - 2);
  }

  ctx.textAlign = "left";
  const from = Math.floor(view.left / charWidth);
  const to = from + Math.ceil((width - GUTTER_WIDTH) / charWidth) + 4;
  for (let r = first; r <= last; r++) {
    drawLine(lines[r], textX, rowY(r) + LINE_HEIGHT / 2, from, Math.min(lines[r].length, to));
  }

  const x = colX(col);
  const y = rowY(row) + 2;
  if (cursor.mode === "INSERT") {
    fill("#3fb950", x, y, 2, LINE_HEIGHT - 4);
  } else {
    fill("rgba(88, 166, 255, 0.45)", x, y, charWidth, LINE_HEIGHT - 4);
    ctx.strokeStyle = "#58a6ff";
    ctx.strokeRect(x + 0.5, y + 0.5, charWidth - 1, LINE_HEIGHT - 5);
  }

  // The gutter goes last, so it covers text scrolled sideways.
  fill("#0d1117", 0, 0, GUTTER_WIDTH, height);
  fill("#21262d", GUTTER_WIDTH - 1, 0, 1, height);
  ctx.textAlign = "right";
  for (let r = first; r <= last; r++) {
    ctx.fillStyle = r === row ? "#f0f6fc" : "#484f58";
    ctx.fillText(String(r + 1), GUTTER_WIDTH - 10, rowY(r) + LINE_HEIGHT / 2);
  }
}
