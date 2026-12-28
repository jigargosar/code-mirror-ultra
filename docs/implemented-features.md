# Implemented features

Move an item here from [the todo list](todo.md) when it works. See [the editor doc](editor.md) for how things are built.

## Editing

1. TypeScript and JavaScript syntax highlighting
2. Undo and redo history
3. Code folding
4. Find and replace, and go to line
5. Autocomplete, bracket matching and bracket closing
6. Multiple cursors
7. Tab and Shift+Tab indenting
8. Line wrap toggle

## Vim

1. Vim keys, on by default, with an on/off toggle
2. Mode label, cursor and active line number colored by mode
3. `:` commands, `/` search and pending keys shown in the bottom bar

## Menu and shortcuts

1. Space menu in a tall panel on the right, with submenus, usable by key or mouse
2. Menu button, which also works with Vim off
3. Cheat sheet, opened with `Space ?` or the Shortcuts button. Its Space menu list is generated from the commands.

## Look

1. Dark petrol theme for the editor, search panel and popups
2. Two font sets with a toggle: Atkinson Hyperlegible, or Instrument Sans with JetBrains Mono
3. Bottom bar with mode, cursor position and language

## App

1. Runs in the browser with `pnpm dev`
2. Runs in NW.js from the build with `pnpm nw`, or from the dev server with `pnpm nw:dev`
