// Status bar and scrollbar.
import { buffer } from "./buffer.js";
import { cursor } from "./cursor.js";
import { search } from "./search.js";
import { input } from "./keys.js";
import { view, maxTop, scrollTo, LINE_HEIGHT } from "./view.js";

const el = (id) => document.getElementById(id);
const badge = el("mode-badge");
const track = el("scrollbar-track");
const thumb = el("scrollbar-thumb");

// Runs every frame, so it touches the page only when the text changes.
function setText(node, text) {
  if (node.textContent === text) return;
  node.textContent = text;
  node.hidden = !text;
}

const BADGE_CLASS = {
  NORMAL: "mode-normal", INSERT: "mode-insert", VISUAL: "mode-visual",
  VISUAL_LINE: "mode-visual", COMMAND: "mode-cmd", SEARCH: "mode-cmd",
};

function typedText() {
  if (cursor.mode === "COMMAND") return `:${input.line}`;
  if (cursor.mode === "SEARCH") return `/${input.line}`;
  return input.count + input.pending;
}

function searchText() {
  if (!search.query) return "";
  if (!search.matches.length) return "0 matches";
  return `${search.active + 1}/${search.matches.length}`;
}

export function updateHud() {
  setText(badge, cursor.mode.replace("_", " "));
  badge.className = BADGE_CLASS[cursor.mode];
  setText(el("cmd-display"), typedText());
  setText(el("file-label"), buffer.name);
  setText(el("pos-stat"), `Ln ${(buffer.row + 1).toLocaleString()} / ${buffer.lines.length.toLocaleString()}, Col ${buffer.col + 1}`);
  setText(el("search-stat"), searchText());
  updateFps();
  updateScrollbar();
}

let frames = 0;
let fpsSince = performance.now();

function updateFps() {
  frames++;
  const elapsed = performance.now() - fpsSince;
  if (elapsed < 500) return;
  setText(el("fps-stat"), `${Math.round((frames * 1000) / elapsed)} FPS (${view.drawMs.toFixed(2)} ms)`);
  frames = 0;
  fpsSince = performance.now();
}

// --- Scrollbar ---

const thumbHeight = () =>
  Math.max(24, Math.floor(view.height * Math.min(1, view.height / (buffer.lines.length * LINE_HEIGHT))));
const thumbTravel = () => Math.max(1, view.height - thumbHeight());

function updateScrollbar() {
  thumb.style.height = `${thumbHeight()}px`;
  thumb.style.top = `${Math.round((view.top / Math.max(1, maxTop())) * thumbTravel())}px`;
}

thumb.addEventListener("pointerdown", (e) => {
  const startY = e.clientY;
  const startTop = view.top;
  const drag = (move) => scrollTo(startTop + ((move.clientY - startY) / thumbTravel()) * maxTop());
  thumb.setPointerCapture(e.pointerId);
  thumb.classList.add("dragging");
  thumb.addEventListener("pointermove", drag);
  thumb.addEventListener("lostpointercapture", () => {
    thumb.removeEventListener("pointermove", drag);
    thumb.classList.remove("dragging");
  }, { once: true });
});
