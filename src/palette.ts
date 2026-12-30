import { element } from './layout'

export interface PaletteCommand {
    label: string
    /** Keyboard shortcut or state, shown on the right. */
    hint?: string
    /** Marks the choice that is active now. */
    current?: boolean
    run: () => void
    /** Toggle commands stay in the palette, so the new state is visible. */
    keepOpen?: boolean
    /** Applies the choice while it is highlighted, and returns how to undo that. */
    preview?: () => () => void
}

export interface PaletteMenu {
    label: string
    /** Current choice, shown on the right before the menu arrow. */
    hint?: string
    items: (query: string) => PaletteEntry[]
    /** The menu answers the typed text itself, instead of having its items filtered by it. */
    search?: boolean
    placeholder?: string
    /** Text to start with. */
    initial?: () => string
}

export type PaletteEntry = PaletteCommand | PaletteMenu

interface Row {
    /** Full name, such as "Theme: Nord". */
    name: string
    label: string
    entry: PaletteEntry
    recent?: boolean
}

interface Options {
    root: () => PaletteEntry[]
    recent: () => string[]
    onRun: (name: string) => void
    onClose: () => void
}

const isMenu = (entry: PaletteEntry): entry is PaletteMenu => 'items' in entry

/** Every command at this level and in the menus below it. */
const flatten = (entries: PaletteEntry[], prefix = ''): Row[] =>
    entries.flatMap((entry) => {
        const name = prefix + entry.label
        return isMenu(entry) && !entry.search ? flatten(entry.items(''), `${name}: `) : [{ name, label: name, entry }]
    })

export function createPalette({ root, recent, onRun, onClose }: Options) {
    const dialog = element<HTMLDialogElement>('palette')
    const input = element<HTMLInputElement>('palette-input')
    const list = element('palette-list')
    const back = element('palette-back')

    let path: PaletteMenu[] = []
    let rows: Row[] = []
    let active = 0
    let undoPreview: (() => void) | undefined

    function stopPreview() {
        undoPreview?.()
        undoPreview = undefined
    }

    const prefix = () => path.map((menu) => `${menu.label}: `).join('')
    const entries = () => path.at(-1)?.items('') ?? root()

    function findRows(): Row[] {
        const menu = path.at(-1)
        if (menu?.search)
            return menu.items(input.value).map((entry) => ({ name: entry.label, label: entry.label, entry }))
        const words = input.value.toLowerCase().split(/\s+/).filter(Boolean)
        const all = flatten(entries(), prefix())
        if (words.length) {
            // The current menu's name is already shown beside the input, so leave it out of the rows.
            return all
                .filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)))
                .map((row) => ({ ...row, label: row.name.slice(prefix().length) }))
        }
        const here = entries().map((entry) => ({ name: prefix() + entry.label, label: entry.label, entry }))
        if (path.length) return here
        const used = recent().flatMap((name) =>
            all.filter((row) => row.name === name && (isMenu(row.entry) || !row.entry.keepOpen)),
        )
        return [...used.map((row) => ({ ...row, recent: true })), ...here]
    }

    function render(preview: boolean, keepActive = false) {
        const activeName = keepActive ? rows[active]?.name : undefined
        rows = findRows()
        const kept = activeName ? rows.findIndex((row) => row.name === activeName) : -1
        const current = rows.findIndex(({ entry }) => !isMenu(entry) && entry.current)
        active = kept >= 0 ? kept : path.length && !input.value && current >= 0 ? current : 0
        back.hidden = path.length === 0
        back.textContent = path.map((menu) => menu.label).join(' / ')
        input.placeholder =
            path.at(-1)?.placeholder ?? (path.length ? 'Choose, or Backspace to go back' : 'Search commands')
        list.replaceChildren(...rows.map(renderRow))
        if (!rows.length) list.textContent = 'No results'
        select(active, preview)
    }

    function renderRow({ label, entry, recent }: Row, index: number) {
        const button = document.createElement('button')
        button.type = 'button'
        button.tabIndex = -1
        button.className =
            'flex w-full items-center justify-between gap-4 rounded px-3 py-1.5 text-left aria-selected:bg-raised'
        const name = document.createElement('span')
        name.className = 'truncate'
        name.textContent = label
        const hint = document.createElement('span')
        hint.className = 'shrink-0 text-sm text-muted'
        hint.textContent = isMenu(entry)
            ? entry.hint
                ? `${entry.hint} ›`
                : '›'
            : entry.current
              ? 'Current'
              : (entry.hint ?? (recent ? 'Recent' : ''))
        button.append(name, hint)
        button.addEventListener('pointermove', () => index !== active && select(index, true))
        button.addEventListener('click', () => choose(index))
        return button
    }

    function select(index: number, preview: boolean) {
        list.children[active]?.removeAttribute('aria-selected')
        active = index
        list.children[active]?.setAttribute('aria-selected', 'true')
        list.children[active]?.scrollIntoView({ block: 'nearest' })
        stopPreview()
        const entry = rows[active]?.entry
        if (preview && entry && !isMenu(entry)) undoPreview = entry.preview?.()
    }

    function show(menus: PaletteMenu[]) {
        path = menus
        input.value = menus.at(-1)?.initial?.() ?? ''
        render(menus.length > 0)
        input.focus()
        input.select()
    }

    function choose(index: number) {
        const row = rows[index]
        if (!row) return
        if (isMenu(row.entry)) return show([...path, row.entry])
        const known = flatten(root()).some(({ name }) => name === row.name)
        stopPreview()
        if (row.entry.keepOpen) {
            row.entry.run()
            render(path.length > 0, true)
            input.focus()
            return
        }
        dialog.close()
        // After closing, so a command that moves focus keeps it.
        onClose()
        row.entry.run()
        // Rows of a menu opened on its own, such as search results, cannot be found again from here.
        if (known) onRun(row.name)
    }

    input.addEventListener('input', () => render(path.length > 0))
    input.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown' && rows.length) select((active + 1) % rows.length, true)
        else if (event.key === 'ArrowUp' && rows.length) select((active - 1 + rows.length) % rows.length, true)
        else if (event.key === 'Enter') choose(active)
        else if (event.key === 'Backspace' && !input.value && path.length) show(path.slice(0, -1))
        else return
        event.preventDefault()
    })
    back.addEventListener('click', () => show(path.slice(0, -1)))
    dialog.addEventListener('click', (event) => event.target === dialog && dialog.close())
    dialog.addEventListener('close', () => {
        // The command that closed it may have opened it again.
        if (dialog.open) return
        stopPreview()
        onClose()
    })

    /** Opens the palette, at one of its menus when given. */
    return function open(menu?: PaletteMenu) {
        if (!dialog.open) dialog.showModal()
        show(menu ? [menu] : [])
    }
}
