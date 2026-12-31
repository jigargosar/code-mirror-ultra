# Ultra Editor

Spike: a vim-style canvas editor, trimmed and split from [the original version](../minimal-canvas-modal-editor-complete).

Goal: a vim editor, grown from this spike.

Run: `pnpm install`, then `pnpm dev`.

# Status

Runs in the browser. Not everything has been tested.

Known gaps:

- Nothing saves: there is no `:w`.
- Operators don't combine with motions: `dd` works, `dw`, `ciw` and `d3j` don't. No `.` repeat.
- Visual mode still takes most normal mode keys. In vim, `u` lowercases the selection, `p` replaces it, and `o` goes to its other end.
- Undo goes back one typed letter at a time, and keeps 500 steps.
- `j` and `k` forget the column after a short line.

# Files

- [buffer.js](src/buffer.js): lines, cursor position, edits, undo
- [cursor.js](src/cursor.js): modes, selection, word motions, jumps
- [search.js](src/search.js): search matches
- [keys.js](src/keys.js): what each key does in each mode, and `:` commands
- [view.js](src/view.js): scroll position and sizes
- [render.js](src/render.js): drawing and syntax colours
- [hud.js](src/hud.js): status bar and scrollbar
- [toast.js](src/toast.js): the popup
- [files.js](src/files.js): opening files and the sample
- [sample.js](src/sample.js): the 50,000-line generator
- [bench.js](src/bench.js): the benchmark
- [main.js](src/main.js): startup, mouse, page events
