import { openLintPanel } from '@codemirror/lint'
import { changeFontSize, renderFonts, toggleFonts, toggleRelativeNumbers, toggleWrap } from './appearance'
import { renderCheatSheet } from './cheat-sheet'
import { copy, paste } from './clipboard'
import { createMenu } from './commands'
import { createEditor } from './editor'
import { formatDocument } from './format'
import { chooseLanguage, languageName, renderLanguage } from './language'
import { element } from './layout'
import { createLeader } from './leader'
import { sample } from './sample'
import { notify, renderPosition } from './status-bar'
import { connectVim, isVimIdle, toggleVim } from './vim-mode'

// Before the editor exists, so it measures the right font.
renderFonts()
const view = createEditor(element('editor'), sample)

const cheatSheet = element<HTMLDialogElement>('cheat-sheet')
const openCheatSheet = () => cheatSheet.showModal()

async function format() {
    const message = await formatDocument(view, languageName())
    if (message) notify(message)
}

const menu = createMenu({
    changeFontSize: (step) => changeFontSize(view, step),
    chooseLanguage: () => chooseLanguage(view),
    copy: () => copy(view),
    format,
    openCheatSheet,
    paste: () => paste(view),
    toggleFonts: () => toggleFonts(view),
    toggleRelativeNumbers: () => toggleRelativeNumbers(view),
    toggleVim: () => toggleVim(view),
    toggleWrap: () => toggleWrap(view),
})
const leader = createLeader(element('leader'), view, menu, () => isVimIdle(view))

element('menu').addEventListener('click', () => leader.open())
element('fonts').addEventListener('click', () => toggleFonts(view))
element('vim').addEventListener('click', () => toggleVim(view))
element('language').addEventListener('click', () => chooseLanguage(view))
element('problems').addEventListener('click', () => openLintPanel(view))
element('shortcuts').addEventListener('click', openCheatSheet)
cheatSheet.addEventListener('close', () => view.focus())
document.fonts.addEventListener('loadingdone', () => view.requestMeasure())

connectVim(view)
renderLanguage()
renderCheatSheet(menu)
renderPosition(view)
view.focus()
