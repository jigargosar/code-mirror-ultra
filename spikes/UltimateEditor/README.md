# UltimateEditor — tree-sitter spike

Riskiest first: tree-sitter integration. Mock data, single buffer.
No IO, no tabs, no search, no indent logic, no which-key, no command mode.

## Run

```powershell
cd spikes\UltimateEditor
pnpm install
pnpm dev
```

Open `http://localhost:8123/?lines=50000` first, then default 250,000 lines.
Fallback without vite: `node serve.mjs` (serves folder root; src layout needs vite, so prefer pnpm dev).

## Keys

Starts in NORMAL. `h j k l` arrows, `0 $ w b gg G`, counts (`500G`, `10j`, `3dd`),
Ctrl+d/u half page. `i a o O A I` insert, Esc normal. `dd yy p P x`,
`u` undo, Ctrl+r redo. `v V` visual, then `d y c x`, Esc cancels.
Insert: typing, Enter, Backspace, Delete, Tab = 2 spaces.

## What is in

- Vite project: `package.json`, `vite.config.js` (port 8123), `src/main.js`, `src/style.css`.
- Canvas viewport-sliced render, monospace, gutter, wheel, click.
- Tree-sitter WASM bundled in `src/` (base64, no CDN): full parse on load,
  incremental reparse via `tree.edit`, debounced 120 ms. Undo/redo full reparse.
- Token colours from captures, visible rows: keyword/identifier/property/function/string/comment/number.
- Snapshot undo (lines-array copy, cap 200).
- Status: mode, Ln/Col, FPS + draw ms, parse ms, reparse ms, tree ok/ERROR.

## Measured (Muse VM, weak CPU — desktop will differ)

50k: parse 948 ms, reparse 31 ms. 250k: parse 3,789 ms, reparse 102–147 ms.

## Gaps

No AceJump/search/IO/tabs yet. ASCII byte offsets. Undo snapshot full array copy.
