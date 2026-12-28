import { EditorSelection } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/** Sorts the selected lines, or every line when nothing is selected. */
export function sortLines(view: EditorView) {
    const { doc, selection } = view.state
    const { from, to, empty } = selection.main
    const first = empty ? 1 : doc.lineAt(from).number
    // A selection that ends at the start of a line does not include that line.
    let last = empty ? doc.lines : doc.lineAt(to).number
    if (last > first && (empty ? doc.line(last).length === 0 : doc.line(last).from === to)) last--
    const lines = Array.from({ length: last - first + 1 }, (_, index) => doc.line(first + index).text)
    const sorted = [...lines].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    view.dispatch({
        changes: { from: doc.line(first).from, to: doc.line(last).to, insert: sorted.join('\n') },
        userEvent: 'input.sort',
    })
}

/** Changes the selections, or the word at each cursor. */
export function changeCase(view: EditorView, change: (text: string) => string) {
    const { state } = view
    view.dispatch(
        state.changeByRange((range) => {
            const target = range.empty ? state.wordAt(range.head) : range
            if (!target) return { range }
            const insert = change(state.sliceDoc(target.from, target.to))
            // Some letters change length, such as ß to SS.
            const after = range.empty ? range : EditorSelection.range(target.from, target.from + insert.length)
            return { changes: { from: target.from, to: target.to, insert }, range: after }
        }),
        { userEvent: 'input.case' },
    )
}

/** Wraps the selections in a Markdown mark, or takes the mark away. */
export function toggleMark(view: EditorView, mark: string) {
    const { state } = view
    const size = mark.length
    view.dispatch(
        state.changeByRange((range) => {
            const target = range.empty ? (state.wordAt(range.head) ?? range) : range
            const { from, to } = target
            const marked = state.sliceDoc(from - size, from) === mark && state.sliceDoc(to, to + size) === mark
            // One star beside a word can be half of a bold mark, which is not italic.
            const partOfLonger = mark === '*' && state.sliceDoc(from - 2, from) === '**'
            if (marked && !partOfLonger) {
                return {
                    changes: [
                        { from: from - size, to: from },
                        { from: to, to: to + size },
                    ],
                    range: EditorSelection.range(range.anchor - size, range.head - size),
                }
            }
            return {
                changes: [
                    { from, insert: mark },
                    { from: to, insert: mark },
                ],
                range: EditorSelection.range(range.anchor + size, range.head + size),
            }
        }),
        { userEvent: 'input.mark' },
    )
    return true
}
