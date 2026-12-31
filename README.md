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
running; new commits on GitHub pull in automatically every 15 seconds
and Vite reloads the page. Stop it with Ctrl+C.

Guardrails in `pnpm start`:

1. Wrong branch: warns and stops, so it never runs the wrong code.
2. Pull fails offline or GitHub is unreachable: warns and continues with
   the local code.
3. Pull leaves a merge conflict: stops and names the conflicted files.
4. Install or Vite fails: stops and names the step. A busy port 5199 means
   an old dev server is still running; stop it with Ctrl+C.
5. Auto-pull never touches local work: uncommitted changes or a
   non-fast-forward pull warn once and keep serving the local code.
   If package.json changed in a pull, pnpm install runs again.

For the desktop app, the NW.js SDK must provide a global `nw` command on
PATH. NW.js is never installed into this project.

1. `pnpm nw:dev` opens the running dev server in NW.js with live reload.
   Start `pnpm dev` first, in another terminal.
2. `pnpm nw` builds the editor and opens the build.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm start` | Pull, install, dev server, auto-pull new commits |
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
2. You leave `pnpm start` running. New pushes pull in automatically and
   the page reloads; test in the browser or NW.js.
3. Before Muse starts new work, commit and push your local changes first,
   so both sides edit the same version and the pull stays clean.

## Use

1. Press `Space` in Normal mode to open the Space menu, or click `CMP`
   at the top left.
2. Press `Ctrl+Shift+P` or `Space Space` for all commands.
3. Press `Space ?` or click `?` at the top right for every shortcut.
4. AB knobs live in the palette under Knobs: type `knobs`. A is normal,
   B is the testing variant. CMP shows CMP·B while any knob is on B.
5. Turn Vim keys off or on from the command palette: type `vim`.

## Docs

- [Live features](docs/live-features.md): what is live now, what is checked,
  and what is coded but not verified yet.
- [Implemented features](docs/implemented-features.md): the full inventory
  of user-visible features.
- [Editor doc](docs/editor.md): how it is built, design decisions, and how
  to add a command or a theme.
- [Todo list](docs/todo.md): what is not finished yet.
