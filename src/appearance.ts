import { Compartment } from '@codemirror/state'
import { lineNumbers } from '@codemirror/view'
import { EditorView } from 'codemirror'
import { saveSettings, settings } from './settings'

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

export const fontSets = { hyperlegible: 'Hyperlegible', instrument: 'Instrument and JetBrains Mono' }
export type FontSet = keyof typeof fontSets

/** Shows fonts right away, without remembering them. */
export function showFonts(fonts: FontSet = settings.fonts, size = settings.fontSize) {
    const root = document.documentElement
    root.dataset.fonts = fonts
    root.style.setProperty('--code-size', `${size}px`)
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
