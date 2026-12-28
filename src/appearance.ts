import { Compartment } from '@codemirror/state'
import { lineNumbers } from '@codemirror/view'
import { EditorView } from 'codemirror'
import { element } from './layout'
import { defaultFontSize, saveSettings, settings } from './settings'

const wrap = new Compartment()
const numbers = new Compartment()

const wrapExtension = () => (settings.wrap ? EditorView.lineWrapping : [])
const numbersExtension = () =>
    settings.relativeNumbers
        ? lineNumbers({
              formatNumber(line, state) {
                  const current = state.doc.lineAt(state.selection.main.head).number
                  // Line numbers past the end are only used to measure the gutter width.
                  return String(line === current || line > state.doc.lines ? line : Math.abs(line - current))
              },
          })
        : []

export const appearance = () => [wrap.of(wrapExtension()), numbers.of(numbersExtension())]

export function renderFonts() {
    const root = document.documentElement
    root.dataset.fonts = settings.fonts
    root.style.setProperty('--code-size', `${settings.fontSize}px`)
    element('fonts').textContent = `Fonts: ${settings.fonts === 'hyperlegible' ? 'Hyperlegible' : 'Instrument'}`
}

async function applyFonts(view: EditorView) {
    saveSettings()
    renderFonts()
    view.focus()
    view.requestMeasure()
    await document.fonts.ready
    view.requestMeasure()
}

export function toggleFonts(view: EditorView) {
    settings.fonts = settings.fonts === 'hyperlegible' ? 'instrument' : 'hyperlegible'
    return applyFonts(view)
}

/** A step of 0 goes back to the default size. */
export function changeFontSize(view: EditorView, step: number) {
    settings.fontSize = step === 0 ? defaultFontSize : Math.min(32, Math.max(10, settings.fontSize + step))
    return applyFonts(view)
}

export function toggleWrap(view: EditorView) {
    settings.wrap = !settings.wrap
    saveSettings()
    view.dispatch({ effects: wrap.reconfigure(wrapExtension()) })
}

export function toggleRelativeNumbers(view: EditorView) {
    settings.relativeNumbers = !settings.relativeNumbers
    saveSettings()
    view.dispatch({ effects: numbers.reconfigure(numbersExtension()) })
}
