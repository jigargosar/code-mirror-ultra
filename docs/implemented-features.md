# Implemented features

Move an item here from [the todo list](todo.md) when it works. See [the editor doc](editor.md) for how things are built.

## Editing

1. Syntax highlighting for Markdown, HTML, CSS, JavaScript and TypeScript, plus plain text
2. Undo and redo history
3. Code folding
4. Find and replace, and go to line
5. Autocomplete, bracket matching and bracket closing
6. Multiple cursors
7. Tab and Shift+Tab indenting
8. Format with Prettier, for every language except plain text
9. Syntax error marks, a problem count, a problem list, and next and previous problem
10. Multiple cursor commands: add next match, select all matches, add cursor above or below
11. Word completion from the open text
12. Expand selection, delete, duplicate and move line, fix indent
13. Copy to and paste from the system clipboard
14. Indent guides, and trailing spaces marked
15. Relative line numbers and line wrap toggles
16. Text size control

## Vim

1. Vim keys, on by default, with an on/off toggle
2. Mode label, cursor and active line number colored by mode
3. `:` commands, `/` search and pending keys shown in the bottom bar

## Gutter

1. Edge line and a different shade between line numbers and code
2. Fold icons shown on hover, and always shown on folded lines
3. Active line number marked by color only
4. Width that stays the same up to four digits
5. Problem marks beside the line numbers

## Command palette

1. Opens with Ctrl+Shift+P, `Space Space` or the Commands button
2. Nested menus for theme, fonts, text size and language, with Backspace to go back
3. Search that includes the commands inside menus
4. Themes, fonts and text sizes apply while moving through the list, and Esc restores the old one
5. Shortcuts and on/off states beside the commands, and recently used commands first

## Menu and shortcuts

1. Space menu for frequent commands, in a tall panel on the right, with submenus, usable by key or mouse
2. Menu button, which also works with Vim off
3. Cheat sheet, opened with `Space ?` or the Shortcuts button. Its Space menu list is generated from the commands.

## Look

1. Dark themes: Petrol, One Dark, Dracula, Nord, Tokyo Night and Catppuccin Mocha, each covering the whole app and the Vim mode colors
2. Two font sets: Atkinson Hyperlegible, or Instrument Sans with JetBrains Mono
3. Bottom bar with mode, messages, problems, cursor position and language
4. Theme, fonts, text size, Vim, line wrap and line number choices are remembered between runs

## App

1. Runs in the browser with `pnpm dev`
2. Runs in NW.js from the build with `pnpm nw`, or from the dev server with `pnpm nw:dev`
