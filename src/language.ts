import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { markdown } from '@codemirror/lang-markdown'
import { Compartment, type Extension } from '@codemirror/state'
import type { EditorView } from 'codemirror'
import { element } from './layout'

const extensions = {
    'Plain text': () => [],
    Markdown: () => markdown(),
    HTML: () => html(),
    CSS: () => css(),
    JavaScript: () => javascript({ jsx: true }),
    TypeScript: () => javascript({ typescript: true }),
} satisfies Record<string, () => Extension>

export type LanguageName = keyof typeof extensions
export const languageNames = Object.keys(extensions) as LanguageName[]

const compartment = new Compartment()
let current: LanguageName = 'TypeScript'

export const languageMode = () => compartment.of(extensions[current]())
export const languageName = () => current

export function renderLanguage() {
    element('language').textContent = current
}

export function setLanguage(view: EditorView, name: LanguageName) {
    current = name
    view.dispatch({ effects: compartment.reconfigure(extensions[name]()) })
    renderLanguage()
}
