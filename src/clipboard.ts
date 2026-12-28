import type { EditorView } from 'codemirror'
import { notify } from './status-bar'

/** Copies the selection, or the whole line when nothing is selected. */
export async function copy(view: EditorView) {
    const { state } = view
    const { main, ranges } = state.selection
    const text = main.empty
        ? state.doc.lineAt(main.head).text + '\n'
        : ranges.map((range) => state.sliceDoc(range.from, range.to)).join('\n')
    await navigator.clipboard.writeText(text)
    notify(main.empty ? 'Copied line' : 'Copied selection')
}

export async function paste(view: EditorView) {
    const text = await navigator.clipboard.readText()
    view.dispatch(view.state.replaceSelection(text), { userEvent: 'input.paste', scrollIntoView: true })
}
