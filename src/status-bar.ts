import { diagnosticCount } from '@codemirror/lint'
import type { EditorView } from 'codemirror'
import { element } from './layout'

let noticeTimer: number | undefined

export function renderPosition(view: EditorView) {
    const { doc, selection } = view.state
    const line = doc.lineAt(selection.main.head)
    const cursors = selection.ranges.length > 1 ? `, ${selection.ranges.length} cursors` : ''
    element('position').textContent = `Ln ${line.number}, Col ${selection.main.head - line.from + 1}${cursors}`
}

export function renderProblems(view: EditorView) {
    const count = diagnosticCount(view.state)
    element('problems').hidden = count === 0
    element('problems').textContent = `${count} ${count === 1 ? 'problem' : 'problems'}`
}

export function renderMode(mode: string) {
    document.documentElement.dataset.mode = mode
    element('mode').textContent = mode[0].toUpperCase() + mode.slice(1)
}

/** Shows a short message that clears itself. */
export function notify(message: string) {
    element('notice').textContent = message
    clearTimeout(noticeTimer)
    noticeTimer = window.setTimeout(() => (element('notice').textContent = ''), 4000)
}
