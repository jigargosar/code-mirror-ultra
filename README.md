# code-mirror-power

A dark, keyboard-first code editor prototype built on CodeMirror 6, with Vim keys and a Space menu. It runs in the browser for now and will be wrapped in NW.js later.

## Run

```sh
pnpm install
pnpm dev
```

Other scripts: `pnpm build`, `pnpm preview`, `pnpm typecheck`.

## Use

1. Press `Space` in Normal mode to open the menu.
2. Press `Space ?` for every shortcut.
3. Press `Space t v` to turn Vim keys off. The Vim button in the header turns them back on.

See [the editor doc](docs/editor.md) for how it works and what is planned.
