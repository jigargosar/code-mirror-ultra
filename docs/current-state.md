# Current state

What is actually in the app now, checked against the code on 31 December 2026.
One snapshot of now: what exists, checked versus coded-not-verified, known limits.
The full feature inventory is at the end of this file. [Todo](todo.md) is future,
[dev-log](dev-log.md) is past.

## How to read the status

- **Live** — coded and wired into the app, so a user can reach it.
- **Checked** — also seen working, by the user in the browser or by a passing
  typecheck and build. Code reading alone is not a runtime check.
- **Coded, not verified** — wired in, but nobody has confirmed it firing yet.

## Stack

1. pnpm for packages and scripts: `pnpm dev`, `pnpm typecheck`, `pnpm build`,
   `pnpm nw`, `pnpm nw:dev`
2. TypeScript and Vite, with no UI framework. The interface is plain DOM modules
   around CodeMirror 6
3. CodeMirror 6 for editing, `@replit/codemirror-vim` for Vim keys, Tailwind 4
   through the Vite plugin
4. NW.js as the desktop shell, from the global `nw` command, never installed
   into the project. The same build runs in the browser
5. The TypeScript compiler (`typescript-6`) in a web worker for code help, so
   typing never waits for it. Checked: install, typecheck and build pass

## Files

Live:

1. Files exist in memory only, starting from mock files. Open, create, rename,
   delete, close and save all work on those, and nothing touches disk
2. Tabs with an unsaved dot. Closing a tab keeps the file and its unsaved
   changes in memory. The last open file cannot close, the last file cannot
   be deleted
3. Each file keeps its text, undo history, folds, cursor and scroll position
4. Language from the file name: Markdown, HTML, CSS, JavaScript, TypeScript,
   or plain text
5. Open-file list in most-recent order, unsaved files marked. Previous-file
   command jumps back to the file before this one

## Finding and moving

Live:

1. Open, new, rename and delete file pickers
2. Search all files from two characters, up to 200 results with file and line,
   jumping to the match
3. Outline of functions, classes, methods, interfaces, type aliases, enums,
   CSS rules and Markdown headings, indented by depth
4. Back and forward through places visited, across files
5. Jump labels on visible words
6. Match count while searching, including Vim searches
7. Go to line

## Code help

Live, for `.ts` and `.js` files only:

1. Completion from the TypeScript language service, with kind icons and
   type/docs shown on demand. Snippet-style completions are filtered out
2. Signature help: the parameters of the call being typed, above the cursor,
   current parameter standing out
3. Type on hover, and Show type in the bottom bar (`K`)
4. Problems: syntax and type errors with marks, a count, a list, and next and
   previous problem
5. Go to definition (`gd`, F12). A definition inside the TypeScript library
   is reported, not jumped to
6. References (`gr`, Shift+F12) as a list that jumps across files
7. Rename symbol (F2) across all in-memory files, one undo step per file,
   refused if the text changed while the new name was being typed

Limits: no `.tsx` or `.jsx`. Imports resolve only among the in-memory files
plus the TypeScript libraries, so there are no `node_modules` types.

## Editing

Live:

1. Syntax highlighting for Markdown, HTML, CSS, JavaScript and TypeScript
2. Undo and redo, with deep history so a whole Vim insert undoes as one step
3. Folding: toggle, fold all, unfold all
4. Find and replace
5. Autocomplete, bracket matching and closing, indent on input, four-space
   indent unit, Tab and Shift+Tab indenting
6. Multiple cursors, plus add next match, select all matches, add cursor
   above or below
7. Format with Prettier, every language except plain text
8. Syntax error marks outside code files, word completion from the open text
9. Select all, expand selection, toggle comment
10. Delete, duplicate and move line, fix indent
11. Copy to and paste from the system clipboard
12. Sort lines, upper case, lower case, remove trailing spaces
13. Bold and italic keys in Markdown
14. Indent guides, active-line and selection-match highlight, special-character
    marks, trailing spaces marked, color swatches, TODO and FIXME marked
15. Line wrap and relative line numbers toggles, text size control

## Vim

Live:

1. Vim keys on by default, with an on/off toggle. Mode label, cursor and
   active line number colored by mode
2. `:` commands, `/` search and pending keys in the bottom bar
3. Surround: `sa` with a motion adds, `sd` deletes, `sr` replaces
4. `jk` leaves Insert mode
5. `:w`, `:e`, `:q`, `:wq`, `:bd`, `:format`
6. `gd`, `gr`, `K`, `[d`, `]d`, Ctrl+O and Ctrl+I across files

Known gap, on the todo list: `saaw` reads the second `a` as "this line", so
surround cannot take an `a` text object yet.

## Command palette and Space menu

Live. Checked in the browser for the keep-open behaviour:

1. Palette opens with Ctrl+Shift+P or `Space Space`, with
   27 root commands
2. Typing a submenu name shows its choices directly, such as `theme`,
   `reduce` or `play fireworks`. Search words can match different parts of
   the full command name
3. The three most recently used commands come first. Keep-open choices do
   not enter the recent list
4. Toggles and nested choices (theme, fonts, text size, reduce motion, play
   an effect) keep the palette open and update in place. Esc closes it
5. Themes, fonts and text sizes preview while moving through the list, and
   Esc restores the old one
6. Shortcuts, on/off states and the current choice show beside commands,
   including inside nested menus
7. Space menu for frequent commands in a right-side panel, by key or mouse,
   with submenus for go/code, multiple cursors, search, line, fold and
   problems. The CMP button at the top left works with Vim off too
8. Cheat sheet (`Space ?`) generated from the same command list
9. Global keys: Ctrl+P open file, Ctrl+Shift+P all commands, Ctrl+Shift+F
   search all files, Ctrl+S save, F2 rename symbol, F12 definition,
   Shift+F12 references

## Look and settings

Live:

1. Six dark themes: Petrol, One Dark, Dracula, Nord, Tokyo Night and
   Catppuccin Mocha, covering the whole app and the Vim mode colors
2. Two font sets: Atkinson Hyperlegible, or Instrument Sans with JetBrains
   Mono. Text sizes from 11 to 28
3. Gutter with edge line, fold icons on hover and on folded lines, problem
   marks, and a width that holds up to four digits
4. Bottom bar with mode, messages, problems, search matches, cursor position
   and language
5. Theme, fonts, text size, line wrap, relative line numbers, Vim keys,
   celebrations, reduce motion and recent commands are remembered between runs

## Celebrations

1. Live and checked: eight manual effects (confetti, cannons, fireworks,
   stars, gas, snow, rockets, party) from Play an effect. Manual effects
   always play, even when reduced motion is on
2. Coded, not verified: automatic celebrations for typing milestones,
   line-count milestones, all problems fixed and a 25-minute break reminder,
   waiting for a 2.5-second pause and showing the reason in the bottom bar
3. Live: celebrations on/off, and reduce motion as Follow system, On or Off.
   Reduce motion limits automatic celebrations only
4. Live: AB knobs in the palette under Knobs, hidden by obscurity and kept
   in releases. Celebrations speed A normal / B fast (5 typed characters,
   300ms pause, 30s break). CMP shows CMP·B while any knob is on B.
   Knobs reset to A on reload

## Not live yet

From the todo list, so nobody mistakes these for present:

1. Whole-interface text-only checks in NW.js
2. Own snippets, rename closing HTML tag with the opening one
3. Highlight yanked text, argument/function text objects, split/join
   arguments, the `saaw` fix
4. Real files on disk and standalone packaging. These wait until the
   user says so

## Feature inventory

Every user-visible feature in the code is listed here. See [the editor doc](editor.md) for how things are built and [the todo list](todo.md) for what is not finished yet.

Automatic celebration triggers are coded, but they are not verified yet, so celebrations stay on the todo list.

### Files in memory

1. Mock files to start with. Open, create, rename, delete, close and save work in memory only
2. Tabs, with a dot on unsaved files. Closing a tab keeps the file and its unsaved changes in memory
3. The last open file cannot be closed, and the last file cannot be deleted
4. Language picked from the file name: Markdown, HTML, CSS, JavaScript, TypeScript, or plain text
5. Text, undo history, folds, cursor and scroll position kept for each file
6. Open-file list in most-recent order, with unsaved files marked
7. Save shows "Saved in memory" in the bottom bar

### Finding and moving

1. Open file, new file, rename file and delete file pickers
2. Search all files from two characters, up to 200 results, each shown with file and line and jumping to the match
3. Outline of functions, classes, methods, interfaces, type aliases, enums, CSS rules and Markdown headings, indented by depth
4. Back and forward through places visited, across files
5. Labels on visible words, to jump to any of them
6. Match count while searching, including searches started from Vim
7. Go to line

### Code help, for TypeScript and JavaScript

1. Completion with types, and completion details on demand
2. Signature help for the call being typed, with the current parameter standing out
3. Type on hover, and Show type in the bottom bar
4. Type errors in TypeScript files, with problem marks, a problem count, a problem list, and next and previous problem
5. Go to definition and a list of references
6. Rename symbol across all in-memory files, as one undo step in each file

### Editing

1. Syntax highlighting for Markdown, HTML, CSS, JavaScript and TypeScript, plus plain text
2. Undo and redo history
3. Code folding, toggle fold, fold all and unfold all
4. Find and replace
5. Autocomplete, bracket matching and bracket closing
6. Multiple cursors
7. Tab and Shift+Tab indenting, indent on input, and a four-space indent unit
8. Format with Prettier, for every language except plain text
9. Syntax error marks
10. Multiple cursor commands: add next match, select all matches, add cursor above or below
11. Word completion from the open text
12. Select all and expand selection
13. Toggle comment
14. Delete, duplicate and move line, and fix indent
15. Copy to and paste from the system clipboard
16. Indent guides, active-line highlight, selection-match highlight, special-character marks and trailing spaces marked
17. Relative line numbers and line wrap toggles
18. Text size control
19. Sort lines, upper case, lower case and remove trailing spaces
20. Bold and italic keys in Markdown
21. Color swatches, and marked TODO and FIXME words

### Vim

1. Vim keys, on by default, with an on/off toggle
2. Mode label, cursor and active line number colored by mode
3. `:` commands, `/` search and pending keys shown in the bottom bar
4. Surround: `sa` with a motion adds, `sd` deletes and `sr` replaces
5. `jk` to leave Insert mode
6. `:w`, `:e`, `:q`, `:wq`, `:bd` and `:format`
7. `gd`, `gr`, `K`, `[d`, `]d`, and Ctrl+O and Ctrl+I across files

### Gutter

1. Edge line and a different shade between line numbers and code
2. Fold icons shown on hover, and always shown on folded lines
3. Active line number marked by color only
4. Width that stays the same up to four digits
5. Problem marks beside the line numbers

### Command palette

1. Opens with Ctrl+Shift+P or `Space Space`
2. Commands: Open file, New file, Rename file, Delete file, Save, Close file, Search all files, Outline, Rename symbol, Format, Sort lines, Upper case, Lower case, Remove trailing spaces, Theme, Fonts, Text size, Line wrap, Relative line numbers, Vim keys, Celebrations, Reduce motion, Play an effect, Fold all, Unfold all, Knobs and Shortcuts
3. Nested menus, with Backspace or the menu path to go back
4. Typing a submenu name shows its choices directly, such as `theme`, `reduce` or `play fireworks`
5. Search words can match different parts of the full command name
6. The three most recently used commands come first; keep-open choices do not enter the recent list
7. Themes, fonts and text sizes apply while moving through the list, and Esc restores the old one
8. Shortcuts, on/off states and the current choice are shown beside commands, including nested menus (theme, fonts, text size, reduce motion)
9. Toggle commands and nested choices (theme, fonts, text size, reduce motion, play an effect) keep the palette open and update their state in place; Esc closes it

### Space menu and shortcuts

1. Space menu for frequent commands, in a tall panel on the right, with submenus, usable by key or mouse
2. Space commands for files, search, outline, jump labels, code help, undo and redo, clipboard, selection, comment, format, multiple cursors, find and replace, go to line, line actions, folding, problems and shortcuts
3. CMP button at the top left, which also works with Vim off
4. Cheat sheet, opened with `Space ?` or the ? button at the top right. Its Space menu list is generated from the commands
5. Global keys: Ctrl+P open file, Ctrl+Shift+P all commands, Ctrl+Shift+F search all files, Ctrl+S save, F2 rename symbol, F12 go to definition and Shift+F12 references

### Look and settings

1. Dark themes: Petrol, One Dark, Dracula, Nord, Tokyo Night and Catppuccin Mocha, each covering the whole app and the Vim mode colors
2. Two font sets: Atkinson Hyperlegible, or Instrument Sans with JetBrains Mono
3. Bottom bar with mode, messages, problems, search matches, cursor position and language
4. Theme, fonts, text size, line wrap, relative line numbers, Vim keys, celebrations, reduce motion and recent commands are remembered between runs

### Celebrations

1. Eight effects: confetti, cannons, fireworks, stars, gas, snow, rockets and party
2. Manual Play an effect always plays, even when reduced motion is on
3. Automatic celebrations are coded for typing milestones, line-count milestones, all problems fixed and a 25-minute break reminder. These triggers are not verified yet
4. Automatic celebrations wait for a 2.5-second pause in typing and show the reason in the bottom bar
5. Celebrations can be turned on or off
6. Reduce motion can follow the system, always reduce, or never reduce. It limits automatic celebrations only
7. AB knobs in the palette under Knobs: Celebrations speed A normal / B fast. CMP shows CMP·B while any knob is on B; knobs reset to A on reload

### App

1. Runs in the browser with `pnpm dev`
2. Runs in NW.js from the build with `pnpm nw`, or from the dev server with `pnpm nw:dev`
