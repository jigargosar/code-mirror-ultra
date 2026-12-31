# UltimateEditor — tree-sitter spike

Riskiest first: tree-sitter integration. Mock data, single buffer.
No IO, no tabs, no search, no indent logic, no which-key, no command mode.

## Run

One command from repo root:

```powershell
pnpm ultimate
```

Open `http://localhost:8123/?lines=50000` first, then default 250,000 lines.
`?nocache=1` forces cold WASM load (skips IndexedDB cache).

## Load rule: first load may be slow, after that never slow again

- Compiled WASM modules (runtime + grammar) cached in IndexedDB after first
  load. Warm refresh instantiates from cached modules: no base64 decode,
  no compile, base64 files not even imported (dynamic import on miss only).
  Cache hit/miss + load breakdown in stats panel. IDB failure shows in the
  error banner and stats, falls back to compile.
- Viewport-first parse: `includedRanges` around visible rows gives colours
  fast; full parse follows in the worker. Status shows
  `tree: viewport (full parse pending)` then `tree: ok/ERROR`. Edits and
  far scrolls before full parse use ranged reparse, so `dd`/undo stay
  coloured. Edits during full parse queue and apply to the full tree.
- Worker generates its own mock copy from line count (shared `src/mock.js`);
  no 250k-line structured clone per load.
- **Copy diagnostics** button in stats panel copies JSON evidence: load
  breakdown, cache hit/miss, fps/frame/draw, reparse/captures, heap, undo
  depth, last op, errors, userAgent, timestamp. Paste it in chat.

## Keys

Starts in NORMAL. `h j k l` arrows, `0 $ w b gg G`, counts (`500G`, `10j`, `3dd`),
Ctrl+d/u half page. `i a o O A I` insert, Esc normal. `dd yy p P x`,
`u` undo, Ctrl+r redo. `v V` visual, then `d y c x`, Esc cancels.
Insert: typing, Enter, Backspace, Delete, Tab = 2 spaces.

## What is in

- Vite project: `package.json`, `vite.config.js` (port 8123), `src/main.js`,
  `src/ts-worker.js`, `src/mock.js`, `src/style.css`.
- Canvas viewport-sliced render, monospace, gutter, wheel, click.
- Tree-sitter WASM bundled in `src/` (base64, no CDN), running in a Web
  Worker: incremental reparse via `tree.edit`, UI never blocks.
- Token colours from captures, visible rows: keyword/identifier/property/function/string/comment/number.
- Inverse-patch undo/redo, contiguous typing grouped into one unit.
- Errors never swallowed: red banner with stack, plus stats panel
  (fps/frame/draw avg+p95, load breakdown, reparse/captures, heap, undo depth).

## Measured (Muse VM, weak CPU, noisy — desktop will differ)

250k headless: first colours ~180–310 ms cold/warm (VM variance dominates;
decode+compile removed on cache hit), viewport parse ~20–95 ms,
full parse ~8–9 s in worker, incremental reparse ~140 ms.
50k: first colours ~130–155 ms, full parse ~1.4–1.8 s.

## Gaps

No AceJump/search/IO/tabs yet. ASCII byte offsets. Full parse still seconds
at 250k (background, UI alive). Main thread still generates its mock copy
on load. Vite build inlines base64 into the worker chunk; dev mode (the
`pnpm ultimate` path) loads base64 modules only on cache miss.
