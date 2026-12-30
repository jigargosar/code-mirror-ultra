import { Compartment } from '@codemirror/state'
import { getCM, vim } from '@replit/codemirror-vim'
import type { EditorView } from 'codemirror'
import { element } from './layout'
import { saveSettings, settings } from './settings'
import { renderMode } from './status-bar'
import { trackInsert } from './vim-undo'

const compartment = new Compartment()
const extension = () => (settings.vim ? vim() : [])

export const vimMode = () => compartment.of(extension())

/** Connects the footer to the Vim plugin, which makes a new instance each time it is turned on. */
export function connectVim(view: EditorView) {
    const bar = element('vim-bar')
    bar.replaceChildren()
    trackInsert(view, false)
    const cm = getCM(view)
    if (!cm) return renderMode('edit')
    // The plugin draws its ":" and "/" prompts and pending keys into this element.
    cm.state.statusbar = bar
    cm.on('vim-mode-change', (event: { mode: string; subMode?: string }) => {
        const suffix = { linewise: ' line', blockwise: ' block' }[event.subMode ?? ''] ?? ''
        renderMode(event.mode + suffix)
        trackInsert(view, event.mode === 'insert' || event.mode === 'replace')
    })
    renderMode('normal')
}

export function toggleVim(view: EditorView) {
    settings.vim = !settings.vim
    saveSettings()
    view.dispatch({ effects: compartment.reconfigure(extension()) })
    connectVim(view)
    view.focus()
}

/** True when Space should open the menu instead of going to Vim or into the text. */
export function isVimIdle(view: EditorView) {
    const state = getCM(view)?.state.vim
    // A non-empty status means Vim is waiting for the rest of a command, such as "f" or "d".
    return !!state && !state.insertMode && !state.status
}
