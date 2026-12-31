# UltimateEditor — tree-sitter spike

Riskiest first: tree-sitter integration. Mock data, single buffer.
No IO, no tabs, no search, no indent logic, no which-key, no command mode.

## Run

One command from repo root:

```powershell
pnpm ultimate
```

Open `http://localhost:8123/?lines=50000` first, then default 250,000 lines.
`?wasm=base64` forces the base64 fallback path (skips streaming).

## Load rule: first load may be slow, after that never slow again

- Real `.wasm` files: `pnpm ultimate` decodes `src/*.wasm.b64.js` into
  `public/wasm/` (gitignored, generated locally; push route is text-only).
  Worker loads them via `WebAssembly.compileStreaming(fetch(url))` so
  Chrome code-caches the compiled native code: first load compiles, every
  refresh after deserializes. IndexedDB module caching was tried and is
  impossible in Chrome (`WebAssembly.Module` not serializable,
  DataCloneError on Jigar desktop 2026-12-31) — removed, no dead code.
  Streaming failure shows in the error banner, falls back to base64
  compile; stats/diagnostics record `wasmPath` (streaming/base64-fallback)
  + compile ms either way.
- Viewport-first parse: `includedRanges` around visible rows gives colours
  fast; full parse follows in the worker. Status shows
  `tree: viewport (full parse pending)` then `tree: ok/ERROR`. Edits and
  far scrolls before full parse use ranged reparse, so `dd`/undo stay
  coloured. Edits during full parse queue and apply to the full tree.
- Worker generates its own mock copy from line count (shared `src/mock.js`);
  no 250k-line structured clone per load.
- **Copy diagnostics** button in stats panel copies JSON evidence: load
  breakdown, wasmPath, fps/frame/draw, reparse/captures, heap, undo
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
- Tree-sitter WASM: base64 sources in `src/` (no CDN), decoded to real
  `public/wasm/*.wasm` by `pnpm ultimate`, streamed in a Web Worker:
  incremental reparse via `tree.edit`, UI never blocks.
- Token colours from captures, visible rows: keyword/identifier/property/function/string/comment/number.
- Inverse-patch undo/redo, contiguous typing grouped into one unit.
- Errors never swallowed: red banner with stack, plus stats panel
  (fps/frame/draw avg+p95, load breakdown, reparse/captures, heap, undo depth).

## Measured (Muse VM, weak CPU, noisy — desktop will differ)

250k headless: first colours ~180–310 ms, viewport parse ~20–95 ms,
full parse ~8–9 s in worker, incremental reparse ~140 ms.
50k: first colours ~130–155 ms, full parse ~1.4–1.8 s.
Jigar desktop (Chrome 159, 250k, 2026-12-31): first colours 155 ms,
viewport parse 12.3 ms, decode+compile 42.3 ms, full parse 3176 ms,
62 FPS, draw 0.5 ms, captures 136 in 0.8 ms, heap 15.9 MB. Compile was
never the bottleneck; full parse is, hence viewport-first.

## Gaps

No AceJump/search/IO/tabs yet. ASCII byte offsets. Full parse still seconds
at 250k (background, UI alive). Main thread still generates its mock copy
on load. Vite build copies `public/wasm/` to dist and inlines base64
fallback into the worker chunk.
