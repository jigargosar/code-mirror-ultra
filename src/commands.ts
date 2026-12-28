import { copyLineDown, moveLineDown, moveLineUp, redo, toggleComment, undo } from '@codemirror/commands'
import { foldAll, toggleFold, unfoldAll } from '@codemirror/language'
import { gotoLine, openSearchPanel } from '@codemirror/search'
import type { LeaderMenu } from './leader'

/** Commands that change the app around the editor, supplied by main.ts. */
export interface AppActions {
    toggleFonts: () => void
    toggleWrap: () => void
    toggleVim: () => void
    openCheatSheet: () => void
}

// Add custom commands here. The Space menu and the cheat sheet both read this list.
export const createMenu = (actions: AppActions): LeaderMenu => ({
    u: { label: 'Undo', run: undo },
    r: { label: 'Redo', run: redo },
    c: { label: 'Toggle comment', run: toggleComment },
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
            j: { label: 'Move line down', run: moveLineDown },
            k: { label: 'Move line up', run: moveLineUp },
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
    t: {
        label: 'Toggle',
        items: {
            f: { label: 'Switch fonts', run: actions.toggleFonts },
            w: { label: 'Line wrap', run: actions.toggleWrap },
            v: { label: 'Vim keys', run: actions.toggleVim },
        },
    },
    '?': { label: 'Shortcuts', run: actions.openCheatSheet },
})
