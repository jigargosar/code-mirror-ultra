// Startup, mouse and page events.
import { buffer } from "./buffer.js";
import { cursor, setMode, clampCursor } from "./cursor.js";
import { view, scrollTo, positionAt } from "./view.js";
import { onKeyDown, pasteText } from "./keys.js";
import { render, resize } from "./render.js";
import { updateHud } from "./hud.js";
import { openFile, openSample } from "./files.js";
import { runBenchmark } from "./bench.js";

const el = (id) => document.getElementById(id);
const wrap = el("editor-wrap");
const canvas = el("editor-canvas");

window.addEventListener("keydown", onKeyDown, { capture: true });
window.addEventListener("resize", resize);
window.addEventListener("wheel", (e) => {
  e.preventDefault();
  scrollTo(view.top + e.deltaY, view.left + e.deltaX);
}, { passive: false, capture: true });
window.addEventListener("paste", (e) => {
  const text = e.clipboardData.getData("text");
  if (!text) return;
  e.preventDefault();
  pasteText(text);
});

// --- Mouse selection ---

let selecting = false;

function moveToMouse(e) {
  const box = canvas.getBoundingClientRect();
  Object.assign(buffer, positionAt(e.clientX - box.left, e.clientY - box.top));
  clampCursor();
}

const atAnchor = () => buffer.row === cursor.anchor?.row && buffer.col === cursor.anchor?.col;

canvas.addEventListener("mousedown", (e) => {
  moveToMouse(e);
  cursor.anchor = { row: buffer.row, col: buffer.col };
  selecting = true;
});
window.addEventListener("mousemove", (e) => {
  if (!selecting) return;
  moveToMouse(e);
  if (cursor.anchor && !atAnchor()) setMode("VISUAL");
});
window.addEventListener("mouseup", () => {
  if (selecting && cursor.mode === "VISUAL" && atAnchor()) setMode("NORMAL");
  selecting = false;
});

// --- Files and buttons ---

el("file-input").addEventListener("change", (e) => openFile(e.target.files[0]));
wrap.addEventListener("dragover", (e) => e.preventDefault());
wrap.addEventListener("drop", (e) => {
  e.preventDefault();
  openFile(e.dataTransfer.files[0]);
});
el("regen-btn").addEventListener("click", openSample);
el("bench-btn").addEventListener("click", runBenchmark);

// --- Start ---

function frame() {
  const start = performance.now();
  render();
  view.drawMs = performance.now() - start;
  updateHud();
  requestAnimationFrame(frame);
}

resize();
openSample();
wrap.focus();
frame();
