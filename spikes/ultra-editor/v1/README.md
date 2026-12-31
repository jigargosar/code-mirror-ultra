# Ultra Editor V1 — tree-sitter spike

Riskiest first: tree-sitter integration. Mock data, single buffer, insert mode only.
No IO, no tabs, no search, no indent logic, no which-key, no command mode.

## Run

WASM is base64-embedded in `*.wasm.b64.js` (the GitHub push route is text-only),
so everything is bundled locally, no CDN. Serve over http anyway (ES modules):

```powershell
cd spikes\ultra-editor\v1
python -m http.server 8123
```

Open `http://localhost:8123/` — 250,000 mock lines by default.
Smaller: `http://localhost:8123/?lines=50000`.

## What is in

- Canvas viewport-sliced render, monospace, gutter, wheel scroll, click to place cursor.
- Tree-sitter (web-tree-sitter 0.27.3 + tree-sitter-javascript grammar, both WASM
  bundled in this folder, no CDN): full parse on load, incremental reparse on edit
  via `tree.edit` with byte/point ranges, debounced 120 ms so typing never blocks.
  Undo/redo restore a lines snapshot and trigger a full reparse (debounced).
- Basic token colours from tree-sitter captures, visible rows only:
  keyword / identifier / property / function / string / comment / number.
- Insert mode only: typing, Enter, Backspace, Delete, Tab = 2 spaces,
  arrows/Home/End/PageUp/PageDown.
- Snapshot undo/redo (lines-array copy, cap 200): Ctrl+Z, Ctrl+Y / Ctrl+Shift+Z.
- Status bar: Ln/Col, FPS + draw ms, initial parse ms, last reparse ms, tree ok/ERROR.

## Measured (Muse workspace VM, 1.5 CPU — your desktop will differ)

Headless node + web-tree-sitter, same mock generator:

- 50k lines (1.48 MB): parse 948 ms, incremental reparse 31 ms.
- 250k lines (7.46 MB): parse 3,789 ms, incremental reparse 102–147 ms.
- Viewport captures (~60 rows): ~1 ms.

Incremental reparse at 250k is not sub-ms in this VM, hence the 120 ms debounce:
edits apply instantly, tree catches up, status shows "(pending)".
Initial parse of 250k lines takes seconds here — `?lines=50000` while testing feel.

## Known gaps

- No visual mode / AceJump yet (next), no selection at all.
- Undo snapshot is a full lines-array copy per edit (~250k pointers); fine for spike.
- Byte offsets assume ASCII mock data (column = byte offset). Real UTF-8 needs
  byte-length accounting per line.
- Captures recomputed when viewport rows change; no capture invalidation beyond that.
- Grammar is JavaScript; mock data is JS-shaped on purpose.
