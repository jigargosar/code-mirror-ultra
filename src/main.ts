import { openLintPanel } from '@codemirror/lint'
import { showFonts } from './appearance'
import { renderCheatSheet } from './cheat-sheet'
import { copy, paste } from './clipboard'
import { createMenu } from './commands'
import { createEditor } from './editor'
import { formatDocument } from './format'
import { languageName, renderLanguage } from './language'
import { element } from './layout'
import { createLeader } from './leader'
import { createPalette } from './palette'
import { createPaletteEntries } from './palette-commands'
import { sample } from './sample'
import { saveSettings, settings } from './settings'
import { notify, renderPosition } from './status-bar'
import { showTheme } from './themes'
import { connectVim, isVimIdle } from './vim-mode'

// Before the editor exists, so it measures the right font.
showTheme(settings.theme)
showFonts()
const view = createEditor(element('editor'), sample)

const cheatSheet = element<HTMLDialogElement>('cheat-sheet')
const openCheatSheet = () => cheatSheet.showModal()

const openPalette = createPalette({
    root: () => createPaletteEntries(view, openCheatSheet),
    recent: () => settings.recentCommands,
    onRun(name) {
        settings.recentCommands = [name, ...settings.recentCommands.filter((other) => other !== name)].slice(0, 3)
        saveSettings()
    },
    onClose: () => view.focus(),
})

async function format() {
    const message = await formatDocument(view, languageName())
    if (message) notify(message)
}

const menu = createMenu({
    copy: () => copy(view),
    format,
    openCheatSheet,
    openPalette: () => openPalette(),
    paste: () => paste(view),
})
const leader = createLeader(element('leader'), view, menu, () => isVimIdle(view))

window.addEventListener(
    'keydown',
    (event) => {
        if (!event.ctrlKey || !event.shiftKey || event.key.toLowerCase() !== 'p') return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!cheatSheet.open) openPalette()
    },
    { capture: true },
)
element('menu').addEventListener('click', () => leader.open())
element('commands').addEventListener('click', () => openPalette())
element('language').addEventListener('click', () => openPalette('Language'))
element('problems').addEventListener('click', () => openLintPanel(view))
element('shortcuts').addEventListener('click', openCheatSheet)
cheatSheet.addEventListener('close', () => view.focus())
document.fonts.addEventListener('loadingdone', () => view.requestMeasure())

connectVim(view)
renderLanguage()
renderCheatSheet(menu)
renderPosition(view)
view.focus()
