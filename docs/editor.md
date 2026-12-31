# Editor

This is a living doc. Update it in the same commit as any change to behavior or design.

## How it fits together

[main.ts](../src/main.ts) creates everything below and connects it.

1. [files.ts](../src/files.ts) owns every open file, the tabs, saving, and back and forward. It gives the editor a fresh state for each file shown, built by [editor.ts](../src/editor.ts), and carries over the text, undo history, folds and cursor. The starting files are in [mock-files.ts](../src/mock-files.ts).
2. [typescript.ts](../src/typescript.ts) gives completion, types, errors, definitions, references and rename. The compiler runs in [typescript-worker.ts](../src/typescript-worker.ts), and each request carries the files that changed.
3. [palette.ts](../src/palette.ts) is the one list popup. [palette-commands.ts](../src/palette-commands.ts) and [pickers.ts](../src/pickers.ts) hold what it shows.
4. [leader.ts](../src/leader.ts) is the Space menu, and [commands.ts](../src/commands.ts) holds what it shows.
5. [vim-mode.ts](../src/vim-mode.ts) turns Vim on and off, and [vim-keys.ts](../src/vim-keys.ts) adds our own Vim keys and `:` commands.
6. [theme.ts](../src/theme.ts) styles CodeMirror with color variables, which come from [themes](../src/themes/index.ts). Page colors and font sets are in [global.css](../src/global.css).
7. [package.json](../package.json) is also the NW.js manifest for the built app. [nw-dev](../nw-dev/package.json) is the manifest that opens the dev server.
8. [celebrate.ts](../src/celebrate.ts) holds the particle effects and automatic milestone checks. Manual effects always play; automatic effects follow the Reduce motion setting.
9. [knobs.ts](../src/knobs.ts) holds AB knobs, one switch per feature: A normal, B testing variant. They stay in releases, hidden by obscurity in the palette, and reset to A on reload. CMP shows CMP·B while any knob is on B.

The other files in `src` each hold one small feature, named by the file.

## Add a command

Add a frequent command to [commands.ts](../src/commands.ts), and any other to [palette-commands.ts](../src/palette-commands.ts). An entry with `items` opens a submenu. The cheat sheet picks up Space menu commands by itself.

## Add a theme

Copy a file in `src/themes`, change the name and colors, and add it to the list in [themes](../src/themes/index.ts). A missing color fails the TypeScript check.

## Decisions

1. Dark themes only.
2. The Vim mode colors the cursor, the active line number and the mode label. Each theme picks its own three colors.
3. The Space menu is a tall panel on the right.
4. Space opens the menu only in Normal and Visual mode, and only when Vim is not waiting for the rest of a command. With Vim off, click CMP at the top left.
5. Fonts load from Google Fonts while this is a prototype. There are two sets: Atkinson Hyperlegible Next and Mono, or Instrument Sans with JetBrains Mono.
6. All files stay in memory until the user asks for real files.
7. Closing a tab never loses text. The file and its unsaved changes stay in memory.
8. The project checks itself with TypeScript 7, which has no JavaScript API. The editor's code help uses TypeScript 6, installed as `typescript-6`.
9. Surround uses the mini.surround keys, so `s` no longer deletes a character and inserts. Use `cl` for that.
10. NW.js comes from the global `nw` command, not from a project dependency.
11. Reduced motion never blocks a manual effect. For automatic celebrations it can follow the system, always reduce, or never reduce.
12. Toggle commands keep the palette open, so their new state is visible and several can be changed in one visit.

## See also

1. [Implemented features](implemented-features.md)
2. [Todo](todo.md)
