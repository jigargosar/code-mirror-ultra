import { redo, undo, undoDepth } from '@codemirror/commands'
import { StateEffect, StateField } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

/** Undo depth before and after one stay in Insert mode, including the command that started it. */
interface Insert {
    start: number
    end: number
}

const addInsert = StateEffect.define<Insert>()

/** Vim undoes a whole insert at once, while CodeMirror keeps several steps for it. This remembers which belong together. */
export const inserts = StateField.define<Insert[]>({
    create: () => [],
    update(value, transaction) {
        if (transaction.docChanged && !transaction.isUserEvent('undo') && !transaction.isUserEvent('redo')) {
            // A new change replaces everything that was undone.
            const depth = undoDepth(transaction.startState)
            if (value.some(({ end }) => end > depth)) value = value.filter(({ end }) => end <= depth)
        }
        for (const effect of transaction.effects) if (effect.is(addInsert)) value = [...value, effect.value]
        return value
    },
})

let inserting = false
let start = 0

/** Notes the depth before each key, since commands such as "o" and "cw" change text before Insert mode starts. */
export const watchInserts = [
    inserts,
    EditorView.domEventObservers({
        keydown(_event, view) {
            if (!inserting) start = undoDepth(view.state)
        },
    }),
]

export function trackInsert(view: EditorView, nowInserting: boolean) {
    const end = undoDepth(view.state)
    if (inserting && !nowInserting && end > start + 1) view.dispatch({ effects: addInsert.of({ start, end }) })
    inserting = nowInserting
}

function step(view: EditorView, move: typeof undo, goal: 'start' | 'end') {
    if (!move(view)) return false
    const depth = undoDepth(view.state)
    const insert = view.state.field(inserts).find(({ start, end }) => start < depth && depth < end)
    if (insert) while (undoDepth(view.state) !== insert[goal] && move(view));
    return true
}

export const undoStep = (view: EditorView) => step(view, undo, 'start')
export const redoStep = (view: EditorView) => step(view, redo, 'end')
