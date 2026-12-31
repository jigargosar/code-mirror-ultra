# Minimal 50k-Line Modal Canvas Editor

A zero-dependency, pure HTML/CSS/JS prototype demonstrating viewport-sliced Canvas 2D rendering (`desynchronized: true`) and modal editing across 50,000 lines of code.

## Running Locally
1. Extract this archive.
2. Open `index.html` directly in Chrome, Edge, Brave, or an NW.js window (no build step or local server required).

## Files Included
- `index.html`: Minimal shell with toolbar telemetry, local file picker, and `<canvas>` viewport.
- `style.css`: Dark monospace layout and custom scrollbar styling.
- `editor.js`: 50,000-line procedural generator, viewport-sliced Canvas 2D renderer with FPS/frame-time counter, and modal keybindings (`h/j/k/l`, `w/b`, `0/$`, `gg/G`, `Ctrl+d/u`, `i/a/o`, `dd`, `Esc`).
