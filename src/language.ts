import { javascript } from '@codemirror/lang-javascript'
import { languages } from '@codemirror/language-data'
import { Compartment } from '@codemirror/state'
import type { EditorView } from 'codemirror'
import { element } from './layout'
import { pick } from './picker'

const compartment = new Compartment()
let current = 'TypeScript'

export const languageMode = () => compartment.of(javascript({ typescript: true }))
export const languageName = () => current

export function renderLanguage() {
    element('language').textContent = current
}

export async function chooseLanguage(view: EditorView) {
    const names = languages.map((language) => language.name).sort((a, b) => a.localeCompare(b))
    const name = await pick('Choose a language', names)
    view.focus()
    const choice = languages.find((language) => language.name === name)
    if (!choice) return
    view.dispatch({ effects: compartment.reconfigure(await choice.load()) })
    current = choice.name
    renderLanguage()
}
