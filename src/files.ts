import { historyField } from '@codemirror/commands'
import { foldState } from '@codemirror/language'
import {
    EditorSelection,
    EditorState,
    Text,
    type ChangeSpec,
    type Extension,
    type StateEffect,
    type StateField,
} from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { inserts } from './vim-undo'

interface File {
    state: EditorState
    saved: Text
    scroll?: StateEffect<unknown>
}

interface Place {
    name: string
    pos: number
}

interface Options {
    view: EditorView
    contents: Record<string, string>
    extensions: (fileName: string) => Extension
    /** Another file is shown, or a name or unsaved mark changed. */
    onChange: () => void
    /** The editor got a new state, so anything tied to the old one must be connected again. */
    onShow: () => void
}

/** What a file keeps, besides its text and cursor, while another file is shown. */
const carried = [historyField, foldState, inserts] as StateField<unknown>[]

/** Moving the cursor further than this counts as a jump, for back and forward. */
const jumpLines = 10

/** All files, in memory. The editor shows one of them, and the others keep their state here. */
export function createFiles({ view, contents, extensions, onChange, onShow }: Options) {
    const files = new Map<string, File>()
    /** Every file, most recently shown first. */
    let recent = Object.keys(contents)
    /** The files with a tab, in tab order. */
    let tabs = recent.slice(0, 1)
    let current = recent[0]
    let past: Place[] = []
    let future: Place[] = []
    let moving = false

    function createState(name: string, doc: Text | string, extra: Extension = [], selection?: EditorSelection) {
        return EditorState.create({ doc, selection, extensions: [extra, extensions(name), watch] })
    }

    const watch = EditorView.updateListener.of(({ docChanged, selectionSet, startState, state, changes }) => {
        if (docChanged) {
            const move = (place: Place) =>
                place.name === current ? { ...place, pos: changes.mapPos(Math.min(place.pos, changes.length)) } : place
            past = past.map(move)
            future = future.map(move)
            const { saved } = files.get(current)!
            if (startState.doc.eq(saved) !== state.doc.eq(saved)) onChange()
        } else if (selectionSet && !moving) {
            const from = startState.selection.main.head
            const lines = state.doc.lineAt(from).number - state.doc.lineAt(state.selection.main.head).number
            if (Math.abs(lines) > jumpLines) remember({ name: current, pos: from })
        }
    })

    for (const [name, text] of Object.entries(contents)) {
        const state = createState(name, text)
        files.set(name, { state, saved: state.doc })
    }

    const here = (): Place => ({ name: current, pos: view.state.selection.main.head })
    const stateOf = (name: string) => (name === current ? view.state : files.get(name)!.state)

    function remember(place: Place) {
        const last = past.at(-1)
        if (last?.name !== place.name || last.pos !== place.pos) past = [...past.slice(-99), place]
        future = []
    }

    /** Keeps what the editor shows now, before it shows something else. */
    function keep() {
        const file = files.get(current)!
        file.state = view.state
        file.scroll = view.scrollSnapshot()
    }

    /** Builds a fresh state, so settings changed while the file was hidden apply to it. */
    function show(name: string) {
        const { state, scroll } = files.get(name)!
        current = name
        recent = [name, ...recent.filter((other) => other !== name)]
        if (!tabs.includes(name)) tabs = [...tabs, name]
        const extra = carried.flatMap((field: StateField<unknown>) => {
            const value = state.field(field, false)
            return value === undefined ? [] : [field.init(() => value)]
        })
        view.setState(createState(name, state.doc, extra, state.selection))
        if (scroll) view.dispatch({ effects: scroll })
        onShow()
        onChange()
    }

    function moveTo(pos: number) {
        const target = Math.min(pos, view.state.doc.length)
        view.dispatch({
            selection: { anchor: target },
            effects: EditorView.scrollIntoView(target, { y: 'center' }),
        })
    }

    function goTo(place: Place) {
        moving = true
        if (place.name !== current) {
            keep()
            show(place.name)
        }
        moveTo(place.pos)
        moving = false
    }

    /** Opens a file at a position, or where its cursor was. */
    function open(name: string, pos?: number) {
        const from = here()
        if (name !== current) {
            keep()
            show(name)
        }
        if (pos !== undefined) {
            moving = true
            moveTo(pos)
            moving = false
        }
        if (here().name !== from.name || here().pos !== from.pos) remember(from)
        view.focus()
    }

    /** Says why a name cannot be used for a new file. */
    function nameProblem(name: string) {
        if (!name) return 'Type a file name'
        if (files.has(name)) return 'That name is taken'
    }

    return {
        nameProblem,
        open,
        current: () => current,
        tabs: () => tabs,
        /** Every file name, the shown one first and then the most recent. */
        names: () => recent,
        has: (name: string) => files.has(name),
        isUnsaved: (name: string) => !stateOf(name).doc.eq(files.get(name)!.saved),
        documents: () => new Map([...files.keys()].map((name) => [name, stateOf(name).doc])),

        create(name: string) {
            files.set(name, { state: createState(name, ''), saved: Text.empty })
            recent = [...recent, name]
            open(name)
        },

        rename(name: string) {
            const old = current
            const swap = (other: string) => (other === old ? name : other)
            const swapPlace = (place: Place) => ({ ...place, name: swap(place.name) })
            keep()
            files.set(name, files.get(old)!)
            files.delete(old)
            recent = recent.map(swap)
            tabs = tabs.map(swap)
            past = past.map(swapPlace)
            future = future.map(swapPlace)
            show(name)
        },

        save() {
            files.get(current)!.saved = view.state.doc
            onChange()
        },

        /** Closes the tab. The file and its unsaved changes stay in memory. Returns false for the last tab. */
        close(name: string) {
            if (tabs.length === 1) return false
            const next = recent.find((other) => other !== name && tabs.includes(other))!
            if (name === current) open(next)
            tabs = tabs.filter((other) => other !== name)
            onChange()
            return true
        },

        /** Deletes the shown file for good. Returns false for the last file. */
        remove() {
            if (files.size === 1) return false
            const name = current
            const isOther = (place: Place) => place.name !== name
            show(recent[1])
            files.delete(name)
            recent = recent.filter((other) => other !== name)
            tabs = tabs.filter((other) => other !== name)
            past = past.filter(isOther)
            future = future.filter(isOther)
            onChange()
            return true
        },

        /** Changes several files as one undo step in each. */
        edit(changes: Map<string, ChangeSpec[]>) {
            for (const [name, specs] of changes) {
                const spec = { changes: specs, userEvent: 'input.rename' }
                if (name === current) view.dispatch(spec)
                else files.get(name)!.state = files.get(name)!.state.update(spec).state
            }
            onChange()
        },

        back() {
            const place = past.pop()
            if (!place) return false
            future.push(here())
            goTo(place)
            return true
        },

        forward() {
            const place = future.pop()
            if (!place) return false
            past.push(here())
            goTo(place)
            return true
        },

        /** Shows the first file. Call once, when everything that reads files is ready. */
        start: () => show(current),
    }
}

export type Files = ReturnType<typeof createFiles>
