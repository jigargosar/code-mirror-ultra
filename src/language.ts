import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { javascript } from '@codemirror/lang-javascript'
import { markdown } from '@codemirror/lang-markdown'
import { Prec, type Extension } from '@codemirror/state'
import { keymap } from '@codemirror/view'
import { toggleMark } from './text-commands'

export interface Language {
    name: string
    extension: () => Extension
}

const plainText: Language = { name: 'Plain text', extension: () => [] }
const htmlLanguage: Language = { name: 'HTML', extension: () => html() }

const markdownKeys = keymap.of([
    { key: 'Mod-b', run: (view) => toggleMark(view, '**') },
    { key: 'Mod-i', run: (view) => toggleMark(view, '*') },
])

const byEnding: Record<string, Language> = {
    md: { name: 'Markdown', extension: () => [markdown(), Prec.high(markdownKeys)] },
    html: htmlLanguage,
    htm: htmlLanguage,
    css: { name: 'CSS', extension: () => css() },
    js: { name: 'JavaScript', extension: () => javascript() },
    ts: { name: 'TypeScript', extension: () => javascript({ typescript: true }) },
}

export function languageOf(fileName: string): Language {
    const ending = fileName.split('.').pop()!.toLowerCase()
    return Object.hasOwn(byEnding, ending) ? byEnding[ending] : plainText
}
