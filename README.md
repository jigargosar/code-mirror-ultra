# code-mirror-power

A dark, keyboard-first code editor prototype built on CodeMirror 6, with Vim keys and a Space menu. It runs in NW.js or in the browser.

## Run

```sh
pnpm install
pnpm dev
```

That serves the editor at http://localhost:5199. For the desktop app, install the NW.js SDK so that `nw` is on your PATH, then use one of these:

1. `pnpm nw` builds the editor and opens the build.
2. `pnpm nw:dev` opens the running dev server with live reload. Start `pnpm dev` first.

Other scripts: `pnpm build`, `pnpm preview`, `pnpm typecheck`.

## Use

1. Press `Space` in Normal mode to open the menu.
2. Press `Space ?` for every shortcut.
3. Press `Space t v` to turn Vim keys off. The Vim button in the header turns them back on.

See [the editor doc](docs/editor.md) for how it works, [implemented features](docs/implemented-features.md) for what is done, and [the todo list](docs/todo.md) for what is next.
