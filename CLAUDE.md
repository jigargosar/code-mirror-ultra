# code-mirror-power

A dark, keyboard-first code editor built on CodeMirror 6, with Vim keys and a Space menu. It runs in NW.js and in the browser.

# How to read this file

Everything here is a guideline, to be applied with judgment, unless it is marked "Rule:". A rule is never broken.
Work out the meaning behind what the user says. Their examples show the intent; they are not the full list.

# Docs

- `README.md`: how to run it.
- `docs/editor.md`: files, design decisions and how to add a command or a theme. Update it in the same commit as any change to behavior or design.
- `docs/implemented-features.md`: what works in the current code. Update it in the same commit as any feature change.
- `docs/live-features.md`: what is live now, with checked versus coded-not-verified status and known limits.
- `docs/todo.md`: the task list.
- `docs/reference/glossary.md`: agreed meanings of words, and short forms for long phrases.

# How we work

- Rule: all files stay in memory until the user says it is time for real files. The app starts with mock files. Open, edit, create, rename, close and save work on them, and changes are lost when the app closes. Nothing reads from or writes to disk, and no browser file features are used either. The app must keep working as a plain web app, so it stays easy to test. This is decided, so don't raise it again.
- Rule: never work without a todo. Write the task in `docs/todo.md` before starting it, and move it to `docs/implemented-features.md` in the commit that finishes it.
- Rule: use the global `nw` command. Never install NW.js into the project.
- Shape modules so that a small change stays in one place. What a module exposes should be small compared to what it hides. Splitting and merging are both only means to that.
- Testing: run `pnpm typecheck` after every change. After a larger change, also run the interface in NW.js over CDP with text-only output, so the user does not have to test it. No screenshots unless the user asks.
- Rule: every push asks the user for permission, so double-check before pushing: reread the full diff, run typecheck (and build when code or config changed), confirm only the intended files are included, and batch a task into one push instead of several.
- After the check passes, reread the whole change and look for bugs that still compile: focus, key conflicts, undo, stale state, and work that finishes after the user has moved on.
- Basic everyday features come first. When a feature makes the code complex, drop it and pick another.
- Finish the editing experience before packaging. GitHub and the README are done; keep the README current when commands change.

# Autoload

@docs/reference/glossary.md
