import {
    addCursorAbove,
    addCursorBelow,
    copyLineDown,
    deleteLine,
    indentSelection,
    moveLineDown,
    moveLineUp,
    selectAll,
    selectParentSyntax,
    toggleComment,
} from '@codemirror/commands'
import { foldAll, toggleFold, unfoldAll } from '@codemirror/language'
import { nextDiagnostic, openLintPanel, previousDiagnostic } from '@codemirror/lint'
import { gotoLine, openSearchPanel, selectNextOccurrence, selectSelectionMatches } from '@codemirror/search'
import { copy, paste } from './clipboard'
import type { Files } from './files'
import { jumpToLabel } from './jump-labels'
import type { LeaderMenu } from './leader'
import type { PaletteMenu } from './palette'
import type { Pickers } from './pickers'
import type { TypeScript } from './typescript'
import { redoStep, undoStep } from './vim-undo'

export interface App {
    files: Files
    code: TypeScript
    pickers: Pickers
    openPalette: (menu?: PaletteMenu) => void
    openCheatSheet: () => void
    save: () => void
    close: () => void
    format: () => void
}

// Add frequent commands here. The Space menu and the cheat sheet both read this list.
// Less frequent ones belong in palette-commands.ts.
export const createMenu = ({ files, code, pickers, openPalette, ...app }: App): LeaderMenu => ({
    ' ': { label: 'All commands', run: () => openPalette() },
    o: { label: 'Open file', run: () => openPalette(pickers.openFile) },
    b: { label: 'Previous file', run: () => files.open(files.names()[1] ?? files.current()) },
    w: { label: 'Save', run: app.save },
    x: { label: 'Close file', run: app.close },
    '/': { label: 'Search all files', run: () => openPalette(pickers.searchText) },
    i: { label: 'Outline', run: () => openPalette(pickers.outline) },
    j: { label: 'Jump to a word', run: jumpToLabel },
    g: {
        label: 'Go and code',
        items: {
            d: { label: 'Go to definition', run: code.goToDefinition },
            r: { label: 'References', run: code.findReferences },
            n: { label: 'Rename symbol', run: code.renameSymbol },
            t: { label: 'Show type', run: code.showType },
            b: { label: 'Back', run: files.back },
            f: { label: 'Forward', run: files.forward },
        },
    },
    u: { label: 'Undo', run: undoStep },
    r: { label: 'Redo', run: redoStep },
    y: { label: 'Copy to clipboard', run: copy },
    p: { label: 'Paste from clipboard', run: paste },
    a: { label: 'Select all', run: selectAll },
    v: { label: 'Expand selection', run: selectParentSyntax },
    c: { label: 'Toggle comment', run: toggleComment },
    f: { label: 'Format', run: app.format },
    m: {
        label: 'Multiple cursors',
        items: {
            n: { label: 'Add next match', run: selectNextOccurrence },
            a: { label: 'Select all matches', run: selectSelectionMatches },
            j: { label: 'Add cursor below', run: addCursorBelow },
            k: { label: 'Add cursor above', run: addCursorAbove },
        },
    },
    s: {
        label: 'Search this file',
        items: {
            s: { label: 'Find and replace', run: openSearchPanel },
            l: { label: 'Go to line', run: gotoLine },
        },
    },
    l: {
        label: 'Line',
        items: {
            d: { label: 'Duplicate line', run: copyLineDown },
            x: { label: 'Delete line', run: deleteLine },
            j: { label: 'Move line down', run: moveLineDown },
            k: { label: 'Move line up', run: moveLineUp },
            i: { label: 'Fix indent', run: indentSelection },
        },
    },
    z: {
        label: 'Fold',
        items: {
            a: { label: 'Toggle fold', run: toggleFold },
            m: { label: 'Fold all', run: foldAll },
            r: { label: 'Unfold all', run: unfoldAll },
        },
    },
    e: {
        label: 'Problems',
        items: {
            n: { label: 'Next problem', run: nextDiagnostic },
            p: { label: 'Previous problem', run: previousDiagnostic },
            l: { label: 'List problems', run: openLintPanel },
        },
    },
    '?': { label: 'Shortcuts', run: app.openCheatSheet },
})
