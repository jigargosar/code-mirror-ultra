# Editor

This is a living doc. Update it in the same commit as any change to behavior or design.

## Files

Each module has one job. `main.ts` only connects them.

1. [main.ts](../src/main.ts) starts the app and connects buttons and commands.
2. [editor.ts](../src/editor.ts) creates the editor and lists its extensions.
3. [commands.ts](../src/commands.ts) lists the Space menu commands, and [palette-commands.ts](../src/palette-commands.ts) lists the command palette ones.
4. [leader.ts](../src/leader.ts) draws the Space menu and handles its keys, and [palette.ts](../src/palette.ts) does the same for the command palette.
5. [vim-mode.ts](../src/vim-mode.ts) turns Vim on and off and connects it to the bottom bar.
6. [appearance.ts](../src/appearance.ts) handles fonts, text size, line wrap and line numbers.
7. [language.ts](../src/language.ts) lists the languages and sets the current one.
8. [format.ts](../src/format.ts) formats with Prettier.
9. [syntax-errors.ts](../src/syntax-errors.ts) marks syntax errors.
10. [clipboard.ts](../src/clipboard.ts) copies and pastes.
11. [status-bar.ts](../src/status-bar.ts) updates the bottom bar.
12. [settings.ts](../src/settings.ts) remembers choices between runs.
13. [cheat-sheet.ts](../src/cheat-sheet.ts) holds the Vim and editor shortcut lists and draws the cheat sheet.
14. [layout.ts](../src/layout.ts) holds the page markup.
15. [theme.ts](../src/theme.ts) styles CodeMirror, [gutter.ts](../src/gutter.ts) builds the gutter, [themes](../src/themes/index.ts) holds the colors, and [global.css](../src/global.css) holds the font sets.
16. [sample.ts](../src/sample.ts) is the demo text.
17. [package.json](../package.json) is also the NW.js manifest for the built app. [nw-dev](../nw-dev/package.json) is the manifest that opens the dev server.

## Add a command

Add a frequent command to [commands.ts](../src/commands.ts), and any other to [palette-commands.ts](../src/palette-commands.ts). An entry with `items` opens a submenu. The cheat sheet picks up Space menu commands by itself.

## Add a theme

Copy a file in `src/themes`, change the name and colors, and add it to the list in [themes](../src/themes/index.ts). A missing color fails the TypeScript check.

## Decisions

1. Dark themes only.
2. The Vim mode colors the cursor, the active line number and the mode label. Each theme picks its own three colors.
3. The Space menu is a tall panel on the right.
4. Space opens the menu only in Normal and Visual mode, and only when Vim is not waiting for the rest of a command. With Vim off, use the Menu button.
5. Fonts load from Google Fonts while this is a prototype. There are two sets: Atkinson Hyperlegible Next and Mono, or Instrument Sans with JetBrains Mono.
6. NW.js comes from the global `nw` command, not from a project dependency.

## See also

1. [Implemented features](implemented-features.md)
2. [Todo](todo.md)
