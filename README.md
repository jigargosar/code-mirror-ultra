# code-mirror-power

A dark, keyboard-first code editor prototype built on CodeMirror 6, with Vim
keys and a Space menu. It runs in the browser or in NW.js. Files exist in
memory only for now; nothing reads from or writes to disk.

Stack: pnpm, TypeScript, Vite, CodeMirror 6, Tailwind 4, NW.js. No UI
framework; the interface is plain DOM modules.

## Run it

One command does everything: pull the latest code, install dependencies,
start the dev server.

```powershell
cd C:\Users\jigar\projects\code-mirror-power
pnpm start
```

That serves the editor at http://localhost:5199 and opens it in the browser.
The terminal shows each step as it runs: pull, install, then Vite. Leave it
running; Vite reloads changed code by itself. Stop it with Ctrl+C.

If `git pull` stops with a conflict or uncommitted changes, `pnpm start`
stops there too and does not start the server. Commit or set aside your
local changes first, then run it again.

For the desktop app, the NW.js SDK must provide a global `nw` command on
PATH. NW.js is never installed into this project.

1. `pnpm nw:dev` opens the running dev server in NW.js with live reload.
   Start `pnpm dev` first, in another terminal.
2. `pnpm nw` builds the editor and opens the build.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm start` | Pull, install, then dev server. The one command |
| `pnpm install` | Install or update dependencies from the lockfile |
| `pnpm dev` | Dev server at http://localhost:5199 |
| `pnpm typecheck` | TypeScript check, no output files |
| `pnpm build` | Production build into `dist/` |
| `pnpm preview` | Serve the production build |
| `pnpm nw:dev` | NW.js window on the dev server |
| `pnpm nw` | Build, then NW.js window on the build |
| `pnpm check` | Git status, diff summary, then typecheck |

## Working through GitHub

1. Muse edits in its own clone, runs `pnpm typecheck`, commits with
   explicitly named files, and pushes to `main` on GitHub.
2. You run `pnpm start`, which pulls, installs and starts the dev server,
   and test in the browser or NW.js.
3. Before Muse starts new work, commit and push your local changes first,
   so both sides edit the same version and the pull stays clean.

## Use

1. Press `Space` in Normal mode to open the Space menu, or use the Menu
   button.
2. Press `Ctrl+Shift+P` or `Space Space` for all commands, or use the
   Commands button.
3. Press `Space ?` for every shortcut.
4. Turn Vim keys off or on from the command palette: type `vim`.

## Docs

- [Live features](docs/live-features.md): what is live now, what is checked,
  and what is coded but not verified yet.
- [Implemented features](docs/implemented-features.md): the full inventory
  of user-visible features.
- [Editor doc](docs/editor.md): how it is built, design decisions, and how
  to add a command or a theme.
- [Todo list](docs/todo.md): what is not finished yet.
