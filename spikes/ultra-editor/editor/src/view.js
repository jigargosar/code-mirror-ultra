// Scroll position and sizes, in CSS pixels.
import { buffer } from "./buffer.js";

export const LINE_HEIGHT = 20;
export const GUTTER_WIDTH = 68;
export const TEXT_LEFT = GUTTER_WIDTH + 12;

export const view = { width: 0, height: 0, charWidth: 8.4, top: 0, left: 0, drawMs: 0 };

export const maxTop = () => Math.max(0, buffer.lines.length * LINE_HEIGHT - view.height);

export function scrollTo(top, left = view.left) {
  view.top = Math.max(0, Math.min(maxTop(), top));
  view.left = Math.max(0, left);
}

export function showCursor() {
  let { top, left } = view;
  const y = buffer.row * LINE_HEIGHT;
  if (y < top) top = y;
  else if (y + LINE_HEIGHT > top + view.height) top = y + LINE_HEIGHT - view.height;

  const textWidth = view.width - TEXT_LEFT;
  const x = buffer.col * view.charWidth;
  if (x < left) left = x;
  else if (x + view.charWidth > left + textWidth) left = x + view.charWidth - textWidth;
  scrollTo(top, left);
}

// The row and column under a point on the canvas.
export function positionAt(x, y) {
  return {
    row: Math.floor((view.top + y) / LINE_HEIGHT),
    col: Math.max(0, Math.round((x - TEXT_LEFT + view.left) / view.charWidth)),
  };
}
