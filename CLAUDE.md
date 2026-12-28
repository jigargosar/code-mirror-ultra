# code-mirror-power

A dark, keyboard-first code editor built on CodeMirror 6, with Vim keys and a Space menu. It runs in NW.js and in the browser.

# Docs

- `README.md`: how to run it.
- `docs/editor.md`: files, design decisions and how to add a command or a theme. Update it in the same commit as any change to behavior or design.
- `docs/implemented-features.md`: what works in the current code. Update it in the same commit as any feature change.
- `docs/todo.md`: the task list.
- `docs/reference/glossary.md`: agreed meanings of words, and short forms for long phrases.

# How we work

1. Never work without a todo. Write the task in `docs/todo.md` before starting it.
2. Move the task to `docs/implemented-features.md` in the commit that finishes it.
3. Keep the code modular: one job per file, and `src/main.ts` only connects them.
4. Testing means the static TypeScript check, `pnpm typecheck`. No browser tests and no screenshots unless the user asks.
5. Finish the editing experience before external things such as files, packaging and GitHub.
6. Use the global `nw` command. Never install NW.js into the project.

# Autoload

@docs/reference/glossary.md
