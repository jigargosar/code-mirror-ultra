import { indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { Compartment } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { getCM, vim } from '@replit/codemirror-vim'
import { EditorView, basicSetup } from 'codemirror'
import { renderCheatSheet } from './cheat-sheet'
import { createMenu } from './commands'
import { element } from './layout'
import { createLeader } from './leader'
import { sample } from './sample'
import { petrol } from './theme'

const root = document.documentElement
const vimBar = element('vim-bar')
const cheatSheet = element<HTMLDialogElement>('cheat-sheet')

const vimMode = new Compartment()
const wrap = new Compartment()
let vimOn = true
let wrapOn = false

function renderPosition(view: EditorView) {
    const head = view.state.selection.main.head
    const line = view.state.doc.lineAt(head)
    element('position').textContent = `Ln ${line.number}, Col ${head - line.from + 1}`
}

function renderMode(mode: string) {
    root.dataset.mode = mode
    element('mode').textContent = mode[0].toUpperCase() + mode.slice(1)
}

function renderFonts() {
    element('fonts').textContent = `Fonts: ${root.dataset.fonts === 'hyperlegible' ? 'Hyperlegible' : 'Instrument'}`
}

const view = new EditorView({
    doc: sample,
    extensions: [
        // Vim must come before every other keymap.
        vimMode.of(vim()),
        basicSetup,
        keymap.of([indentWithTab]),
        javascript({ typescript: true }),
        wrap.of([]),
        petrol,
        EditorView.updateListener.of((update) => {
            if (update.selectionSet || update.docChanged) renderPosition(update.view)
        }),
    ],
    parent: element('editor'),
})

/** Connects the footer to the Vim plugin, which makes a new instance each time it is turned on. */
function connectVim() {
    element('vim').textContent = `Vim: ${vimOn ? 'on' : 'off'}`
    vimBar.replaceChildren()
    const cm = getCM(view)
    if (!cm) return renderMode('edit')
    // The plugin draws its ":" and "/" prompts and pending keys into this element.
    cm.state.statusbar = vimBar
    cm.on('vim-mode-change', (event: { mode: string; subMode?: string }) => {
        const suffix = { linewise: ' line', blockwise: ' block' }[event.subMode ?? ''] ?? ''
        renderMode(event.mode + suffix)
    })
    renderMode('normal')
}

function toggleVim() {
    vimOn = !vimOn
    view.dispatch({ effects: vimMode.reconfigure(vimOn ? vim() : []) })
    connectVim()
    view.focus()
}

function toggleWrap() {
    wrapOn = !wrapOn
    view.dispatch({ effects: wrap.reconfigure(wrapOn ? EditorView.lineWrapping : []) })
}

async function toggleFonts() {
    root.dataset.fonts = root.dataset.fonts === 'hyperlegible' ? 'instrument' : 'hyperlegible'
    renderFonts()
    view.focus()
    await document.fonts.ready
    view.requestMeasure()
}

function openCheatSheet() {
    cheatSheet.showModal()
}

const menu = createMenu({ toggleFonts, toggleWrap, toggleVim, openCheatSheet })
const leader = createLeader(element('leader'), view, menu, () => {
    const state = getCM(view)?.state.vim
    // A non-empty status means Vim is waiting for the rest of a command, such as "f" or "d".
    return !!state && !state.insertMode && !state.status
})

element('menu').addEventListener('click', () => leader.open())
element('fonts').addEventListener('click', () => toggleFonts())
element('vim').addEventListener('click', () => toggleVim())
element('shortcuts').addEventListener('click', () => openCheatSheet())
cheatSheet.addEventListener('close', () => view.focus())

connectVim()
renderFonts()
renderCheatSheet(menu)
renderPosition(view)
view.focus()
document.fonts.addEventListener('loadingdone', () => view.requestMeasure())
