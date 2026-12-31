import { openLintPanel } from '@codemirror/lint'
import { EditorView } from '@codemirror/view'
import { showFonts } from './appearance'
import { renderCheatSheet } from './cheat-sheet'
import { createMenu, type App } from './commands'
import { editorExtensions } from './editor'
import { createFiles, type Files } from './files'
import { formatDocument } from './format'
import { languageOf } from './language'
import { element } from './layout'
import { createLeader } from './leader'
import { mockFiles } from './mock-files'
import { anyKnobOnB, onKnobsChange } from './knobs'
import { createPalette } from './palette'
import { createPaletteEntries } from './palette-commands'
import { createPickers } from './pickers'
import { isReadingKey } from './read-key'
import { saveSettings, settings } from './settings'
import { notify, renderStatus } from './status-bar'
import { renderTabs } from './tabs'
import { showTheme } from './themes'
import { createTypeScript } from './typescript'
import { addVimKeys } from './vim-keys'
import { connectVim, isVimIdle } from './vim-mode'

// Before the editor exists, so it measures the right font.
showTheme(settings.theme)
showFonts()
const view = new EditorView({ parent: element('editor') })

const openPalette = createPalette({
    root: () => createPaletteEntries(view, app),
    recent: () => settings.recentCommands,
    onRun(name) {
        settings.recentCommands = [name, ...settings.recentCommands.filter((other) => other !== name)].slice(0, 3)
        saveSettings()
    },
    onClose: () => view.focus(),
})

const code = createTypeScript(view, () => files, openPalette)

const files: Files = createFiles({
    view,
    contents: mockFiles,
    extensions: (name) => [editorExtensions(name), code.extension(name)],
    onChange: () => renderTabs(files, close),
    onShow() {
        connectVim(view)
        renderStatus(view)
        element('language').textContent = languageOf(files.current()).name
    },
})

const cheatSheet = element<HTMLDialogElement>('cheat-sheet')
const openCheatSheet = () => cheatSheet.showModal()

function save() {
    files.save()
    notify('Saved in memory')
}

function close(name = files.current()) {
    if (!files.close(name)) notify('This is the last open file')
    view.focus()
}

async function format() {
    const message = await formatDocument(view, languageOf(files.current()).name)
    if (message) notify(message)
}

const app: App = {
    files,
    code,
    pickers: createPickers(files, () => view.state),
    openPalette,
    openCheatSheet,
    save,
    close: () => close(),
    format,
}

const menu = createMenu(app)
const leader = createLeader(element('leader'), view, menu, () => !isReadingKey() && isVimIdle(view))
addVimKeys(app)

/** Keys that work everywhere, with Vim on or off. */
const appKeys: Record<string, () => void> = {
    'Ctrl+P': () => openPalette(app.pickers.openFile),
    'Ctrl+Shift+P': () => openPalette(),
    'Ctrl+Shift+F': () => openPalette(app.pickers.searchText),
    'Ctrl+S': save,
    F2: code.renameSymbol,
    F12: code.goToDefinition,
    'Shift+F12': code.findReferences,
}

window.addEventListener(
    'keydown',
    (event) => {
        if (event.altKey || event.metaKey || isReadingKey()) return
        const letter = event.key.length === 1 ? event.key.toUpperCase() : event.key
        const name = `${event.ctrlKey ? 'Ctrl+' : ''}${event.shiftKey ? 'Shift+' : ''}${letter}`
        if (!Object.hasOwn(appKeys, name)) return
        // A plain capital letter has no Ctrl, so it never matches a name above.
        event.preventDefault()
        event.stopImmediatePropagation()
        if (!cheatSheet.open) appKeys[name]()
    },
    { capture: true },
)
const cmp = element<HTMLButtonElement>('cmp')
const renderCmp = () => {
    const onB = anyKnobOnB()
    cmp.textContent = onB ? 'CMP·B' : 'CMP'
    cmp.classList.toggle('bg-yellow-300', onB)
    cmp.classList.toggle('text-black', onB)
    cmp.classList.toggle('text-yellow-300', !onB)
}
renderCmp()
onKnobsChange(renderCmp)
cmp.addEventListener('click', () => leader.open())
element('problems').addEventListener('click', () => openLintPanel(view))
element('help').addEventListener('click', openCheatSheet)
cheatSheet.addEventListener('close', () => view.focus())
document.fonts.addEventListener('loadingdone', () => view.requestMeasure())

files.start()
renderCheatSheet(menu)
view.focus()
