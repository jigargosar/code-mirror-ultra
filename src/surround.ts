import type { EditorView } from '@codemirror/view'
import { readKey } from './read-key'
import { notify } from './status-bar'

const brackets = ['()', '[]', '{}', '<>']

/** The opening and closing text for a typed character. */
function pairOf(key: string): [string, string] {
    const pair = brackets.find((pair) => pair.includes(key))
    return pair ? [pair[0], pair[1]] : [key, key]
}

/** Positions of the pair around the cursor. */
function findPair(view: EditorView, [open, close]: [string, string]) {
    const { doc, selection } = view.state
    const pos = selection.main.head

    if (open === close) {
        const line = doc.lineAt(pos)
        const marks: number[] = []
        for (let i = 0; i < line.length; i++) {
            if (line.text[i] === '\\') i++
            else if (line.text[i] === open) marks.push(line.from + i)
        }
        for (let i = 0; i + 1 < marks.length; i += 2) {
            if (marks[i] <= pos && pos <= marks[i + 1]) return { from: marks[i], to: marks[i + 1] }
        }
        return
    }

    const text = doc.toString()
    let depth = 0
    let from = text[pos] === close ? pos - 1 : pos
    for (; from >= 0; from--) {
        if (text[from] === close) depth++
        else if (text[from] === open && depth-- === 0) break
    }
    if (from < 0) return
    depth = 0
    for (let to = from + 1; to < text.length; to++) {
        if (text[to] === open) depth++
        else if (text[to] === close && depth-- === 0) return { from, to }
    }
}

async function ask(view: EditorView, question: string) {
    const { doc } = view.state
    notify(question)
    const key = await readKey()
    notify('')
    return key && view.state.doc === doc ? pairOf(key) : undefined
}

export async function addSurround(view: EditorView, from: number, to: number) {
    const pair = await ask(view, 'Surround with which character?')
    if (!pair) return
    view.dispatch({
        changes: [
            { from, insert: pair[0] },
            { from: to, insert: pair[1] },
        ],
        selection: { anchor: from },
        userEvent: 'input.surround',
    })
}

export async function deleteSurround(view: EditorView) {
    const pair = await ask(view, 'Delete which surrounding character?')
    if (!pair) return
    const found = findPair(view, pair)
    if (!found) return notify(`No ${pair.join(' ')} around the cursor`)
    view.dispatch({
        changes: [
            { from: found.from, to: found.from + 1 },
            { from: found.to, to: found.to + 1 },
        ],
        userEvent: 'delete.surround',
    })
}

export async function replaceSurround(view: EditorView) {
    const old = await ask(view, 'Replace which surrounding character?')
    if (!old) return
    const found = findPair(view, old)
    if (!found) return notify(`No ${old.join(' ')} around the cursor`)
    const pair = await ask(view, `Replace ${old.join(' ')} with which character?`)
    if (!pair) return
    view.dispatch({
        changes: [
            { from: found.from, to: found.from + 1, insert: pair[0] },
            { from: found.to, to: found.to + 1, insert: pair[1] },
        ],
        userEvent: 'input.surround',
    })
}
