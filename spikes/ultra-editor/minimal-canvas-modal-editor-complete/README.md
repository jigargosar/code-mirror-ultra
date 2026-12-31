# Minimal 50k-Line Modal Canvas Editor (Complete Edition)

Full-viewport (`100vw x 100vh`) Canvas 2D (`desynchronized: true`) modal code editor with zero external dependencies.

## Features Included
- **Viewport-Sliced Canvas 2D Rendering + Syntax Highlighting:** Single-pass tokenizer coloring keywords, types, strings, numbers, and comments for visible lines only.
- **Locked Scroll & Shortcut Capture:** `overscroll-behavior: none`, `touch-action: none`, and capture-phase `wheel` and `keydown` listeners prevent host page scrolling and browser shortcut leaks.
- **Modal Editing & Selection:**
  - `NORMAL`: `h/j/k/l`, `w/b`, `0/$`, numeric counts (`120j`, `500G`), `gg`/`G`, `Ctrl+d`/`Ctrl+u`, `i/a/o/O`, `x`, `dd`, `yy`, `p`, `u` (undo), `Ctrl+r` (redo).
  - `VISUAL` (`v`, `V`, or mouse drag): character-wise and line-wise selection with `y` (yank to OS clipboard) and `d`/`x` (delete).
  - `COMMAND` (`:`): jump to exact line (`:42000`, `:$`), `:noh` clear search, `:bench` run benchmark.
  - `SEARCH` (`/`): incremental case-insensitive search across all 50,000 lines with `n`/`N` navigation.
- **Decoupled Jump Stack:** `Ctrl+o` / `Ctrl+i` navigates intra-file cursor jumps while automatically shifting jump offsets on edits.
- **Built-in 50k Stress Test (`Test` button or `:bench`):** Benchmarks procedural 50,000-line generation, 120-frame full-file scrubbing + mutation, and per-frame Canvas draw latency.

## Run Locally
Extract this archive and open `index.html` directly in Chrome, Edge, Brave, or NW.js.
