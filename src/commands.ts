import {
    addCursorAbove,
    addCursorBelow,
    copyLineDown,
    deleteLine,
    indentSelection,
    moveLineDown,
    moveLineUp,
    redo,
    selectAll,
    selectParentSyntax,
    toggleComment,
    undo,
} from '@codemirror/commands'
import { foldAll, toggleFold, unfoldAll } from '@codemirror/language'
import { nextDiagnostic, openLintPanel, previousDiagnostic } from '@codemirror/lint'
import { gotoLine, openSearchPanel, selectNextOccurrence, selectSelectionMatches } from '@codemirror/search'
import type { LeaderMenu } from './leader'

/** Commands that change the app around the editor, supplied by main.ts. */
export interface AppActions {
    copy: () => void
    format: () => void
    openCheatSheet: () => void
    openPalette: () => void
    paste: () => void
}

// Add frequent commands here. The Space menu and the cheat sheet both read this list.
// Less frequent ones belong in palette-commands.ts.
export const createMenu = (actions: AppActions): LeaderMenu => ({
    ' ': { label: 'All commands', run: actions.openPalette },
    u: { label: 'Undo', run: undo },
    r: { label: 'Redo', run: redo },
    y: { label: 'Copy to clipboard', run: actions.copy },
    p: { label: 'Paste from clipboard', run: actions.paste },
    a: { label: 'Select all', run: selectAll },
    v: { label: 'Expand selection', run: selectParentSyntax },
    c: { label: 'Toggle comment', run: toggleComment },
    f: { label: 'Format', run: actions.format },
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
        label: 'Search',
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
    '?': { label: 'Shortcuts', run: actions.openCheatSheet },
})
