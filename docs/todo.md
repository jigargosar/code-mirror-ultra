# Todo

Write the task here before starting it. Move it to [implemented features](implemented-features.md) in the commit that finishes it.
The order is not a priority.

## Gutter

1. Clear split between line numbers and code: more space, and a different gutter shade or an edge line
2. Replace the ugly fold arrows with clean icons, shown on hover, and always shown on folded lines
3. Calmer active line number, instead of the solid color block
4. Fixed gutter width, so the code does not shift as line numbers grow
5. Problem marks in the gutter, beside the line number

## Themes

1. Several dark themes: Petrol, plus well-known ones such as One Dark, Dracula, Nord, Tokyo Night and Catppuccin Mocha
2. One theme file per theme, covering the editor, syntax, gutter, menus, palette and bottom bar
3. Mode colors for Normal, Insert and Visual in every theme
4. Remember the chosen theme between runs

## Command palette

1. Command palette, opened with Ctrl+Shift+P and from the Space menu
2. Nested menus: an entry can open a submenu inside the palette, and Backspace goes back
3. Typing searches all commands, including the ones inside submenus
4. Theme submenu that applies each theme immediately while moving through the list, and Esc restores the old one
5. Same immediate apply for fonts and text size
6. Hold the less frequent commands: theme, fonts, text size, language, line wrap, relative numbers, Vim on/off, fold all
7. Keep the Space menu for frequent commands only
8. Show each command's shortcut beside its name
9. Show recently used commands first
10. Replace the current language picker with a palette submenu

## Fake files

1. Fake files to open: `notes.txt`, `readme.md`, `page.html`, `styles.css`, `script.js` and `sample.ts`
2. Open a file from a searchable list with `Space o`
3. Pick the syntax highlighting from the file type
4. Cut the language list to plain text, Markdown, HTML, CSS, JavaScript and TypeScript
5. Keep each file's text, undo history, cursor and scroll position when switching
6. Show the file name in the header, with a mark for unsaved changes
7. Switch back to the previous file with one shortcut

## Code intelligence

1. TypeScript-aware completion
2. Type information on hover
3. Type errors marked in the text
4. Go to definition, and rename a symbol
5. Our own snippets
6. Color swatches in CSS
7. Automatic closing and renaming of HTML tags

## Vim

1. Surround: add, change and delete quotes, brackets and tags
2. `jk` to leave Insert mode
3. Yank and paste through the system clipboard
4. Highlight the yanked text briefly
5. `:w`, `:e` and `:format` commands

## Editing

1. Restyle the find and replace panel, with a match count
2. Sticky scroll: keep the current function or class name visible at the top
3. Outline: jump to a function, class or heading from a list
4. Minimap toggle
5. Sort lines, join lines, and change case
6. Markdown: continue lists on Enter, and bold and italic shortcuts

## After editing is done

1. Open and save real files, replacing the fake ones
2. Warn before closing with unsaved changes
3. Package a standalone app, with an icon
4. GitHub repo
