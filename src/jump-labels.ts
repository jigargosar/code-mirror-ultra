import { StateEffect, StateField } from '@codemirror/state'
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view'
import { readKey } from './read-key'

const letters = 'asdfghjklqwertyuiopzxcvbnm'

interface Target {
    pos: number
    label: string
}

class LabelWidget extends WidgetType {
    constructor(readonly label: string) {
        super()
    }
    eq(other: LabelWidget) {
        return other.label === this.label
    }
    toDOM() {
        const box = document.createElement('span')
        box.className = 'cm-jump-label'
        box.textContent = this.label
        return box
    }
}

const setTargets = StateEffect.define<Target[]>()

export const jumpLabels = StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(labels, transaction) {
        for (const effect of transaction.effects) {
            if (!effect.is(setTargets)) continue
            return Decoration.set(
                effect.value.map(({ pos, label }) =>
                    Decoration.widget({ widget: new LabelWidget(label), side: -1 }).range(pos),
                ),
            )
        }
        return labels.map(transaction.changes)
    },
    provide: (field) => EditorView.decorations.from(field),
})

/** Starts of the words on screen, top to bottom. */
function visibleWords(view: EditorView) {
    const screen = view.scrollDOM.getBoundingClientRect()
    const first = view.lineBlockAtHeight(screen.top - view.documentTop).from
    const last = view.lineBlockAtHeight(screen.bottom - view.documentTop).to
    return view.visibleRanges.flatMap(({ from, to }) => {
        const start = Math.max(from, first)
        const text = view.state.sliceDoc(start, Math.max(start, Math.min(to, last)))
        return [...text.matchAll(/[\p{L}\p{N}_$]{2,}/gu)].map((match) => start + match.index)
    })
}

/** Puts a label on every visible word, and moves the cursor to the one whose label is typed. */
export async function jumpToLabel(view: EditorView) {
    const words = visibleWords(view).slice(0, letters.length ** 2)
    const long = words.length > letters.length
    let targets = words.map((pos, index) => ({
        pos,
        label: (long ? letters[Math.floor(index / letters.length)] : '') + letters[index % letters.length],
    }))
    const { state } = view
    let shown = state.doc

    while (targets.length) {
        view.dispatch({ effects: setTargets.of(targets) })
        const key = await readKey()
        // Another file may have been opened meanwhile.
        if (view.state.doc !== shown) return
        targets = key ? targets.filter(({ label }) => label.startsWith(key)) : []
        const [target] = targets
        if (target?.label.length === 1) {
            view.dispatch({ effects: setTargets.of([]), selection: { anchor: target.pos } })
            return
        }
        targets = targets.map(({ pos, label }) => ({ pos, label: label.slice(1) }))
        shown = view.state.doc
    }
    view.dispatch({ effects: setTargets.of([]) })
}
