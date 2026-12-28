import { diagnosticCount } from '@codemirror/lint'
import { getSearchQuery, searchPanelOpen } from '@codemirror/search'
import type { EditorView, ViewUpdate } from '@codemirror/view'
import { element } from './layout'

const maxMatches = 999
let noticeTimer: number | undefined

function renderPosition(view: EditorView) {
    const { doc, selection } = view.state
    const line = doc.lineAt(selection.main.head)
    const cursors = selection.ranges.length > 1 ? `, ${selection.ranges.length} cursors` : ''
    element('position').textContent = `Ln ${line.number}, Col ${selection.main.head - line.from + 1}${cursors}`
}

function renderProblems(view: EditorView) {
    const count = diagnosticCount(view.state)
    element('problems').hidden = count === 0
    element('problems').textContent = `${count} ${count === 1 ? 'problem' : 'problems'}`
}

/** Counts search matches, while the find panel is open or the cursor is on a match. */
function renderMatches({ state }: EditorView) {
    const query = getSearchQuery(state)
    const { from } = state.selection.main
    let count = 0
    let current = 0
    if (query.valid) {
        const cursor = query.getCursor(state)
        for (let match = cursor.next(); !match.done && count <= maxMatches; match = cursor.next()) {
            count++
            if (match.value.from === from) current = count
        }
    }
    const total = count > maxMatches ? `${maxMatches}+` : String(count)
    const show = query.valid && (searchPanelOpen(state) || current > 0)
    element('matches').textContent = show ? (current ? `${current} of ${total}` : `${total} matches`) : ''
}

export function renderStatus(view: EditorView) {
    renderPosition(view)
    renderProblems(view)
    renderMatches(view)
}

export function updateStatus({ view, startState, state, selectionSet, docChanged }: ViewUpdate) {
    const moved = selectionSet || docChanged
    if (moved) renderPosition(view)
    if (diagnosticCount(startState) !== diagnosticCount(state)) renderProblems(view)
    const searchChanged =
        getSearchQuery(startState) !== getSearchQuery(state) || searchPanelOpen(startState) !== searchPanelOpen(state)
    if (moved || searchChanged) renderMatches(view)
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
