# Editor

This is a living doc. Update it in the same commit as any change to behavior, design or plans.

## Files

1. [main.ts](../src/main.ts) creates the editor and connects the footer, header and toggles.
2. [commands.ts](../src/commands.ts) lists the Space menu commands.
3. [leader.ts](../src/leader.ts) draws the Space menu and handles its keys.
4. [cheat-sheet.ts](../src/cheat-sheet.ts) holds the Vim and editor shortcut lists and draws the cheat sheet.
5. [layout.ts](../src/layout.ts) holds the page markup.
6. [theme.ts](../src/theme.ts) styles CodeMirror, and [global.css](../src/global.css) holds the colors and font sets.
7. [sample.ts](../src/sample.ts) is the demo text.
8. [package.json](../package.json) is also the NW.js manifest for the built app. [nw-dev](../nw-dev/package.json) is the manifest that opens the dev server.

## Add a command

Add an entry to the menu in [commands.ts](../src/commands.ts). The key is the key to press, and an entry with `items` opens a submenu. The cheat sheet picks it up by itself.

## Decisions

1. Dark theme only.
2. The Vim mode colors the cursor, the active line number and the mode label. Normal is blue, Insert is amber, Visual is pink.
3. The Space menu is a tall panel on the right.
4. Space opens the menu only in Normal and Visual mode, and only when Vim is not waiting for the rest of a command. With Vim off, use the Menu button.
5. Fonts load from Google Fonts while this is a prototype. There are two sets: Atkinson Hyperlegible Next and Mono, or Instrument Sans with JetBrains Mono.
6. NW.js comes from the global `nw` command, not from a project dependency.

## Planned

1. Open and save files.
2. Bundle the fonts, so the app works offline.
3. Package a standalone app.
