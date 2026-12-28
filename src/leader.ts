import type { EditorView } from 'codemirror'

export interface LeaderCommand {
    label: string
    run: (view: EditorView) => unknown
}

export interface LeaderGroup {
    label: string
    items: LeaderMenu
}

/** Each key is one key press. A value with `items` opens a submenu. */
export type LeaderMenu = Record<string, LeaderCommand | LeaderGroup>

const keyName = (key: string) => (key === ' ' ? 'Space' : key)
const isGroup = (entry: LeaderCommand | LeaderGroup): entry is LeaderGroup => 'items' in entry

/** Flattens the menu to [keys, label] rows for the cheat sheet. */
export function leaderShortcuts(menu: LeaderMenu, prefix = 'Space'): [string, string][] {
    return Object.entries(menu).flatMap(([key, entry]): [string, string][] =>
        isGroup(entry)
            ? leaderShortcuts(entry.items, `${prefix} ${keyName(key)}`)
            : [[`${prefix} ${keyName(key)}`, entry.label]],
    )
}

/** Which-key style menu. `canOpen` decides whether Space in the editor starts it. */
export function createLeader(panel: HTMLElement, view: EditorView, root: LeaderMenu, canOpen: () => boolean) {
    let path: string[] = []
    let current: LeaderMenu | null = null

    function menuAt(keys: string[]): LeaderMenu {
        return keys.reduce((menu, key) => (menu[key] as LeaderGroup).items, root)
    }

    function render(message = 'Esc to close, Backspace to go back') {
        panel.hidden = current === null
        if (!current) return
        const title = document.createElement('div')
        title.className = 'mb-4 flex flex-col gap-1 px-2 text-sm'
        const keys = document.createElement('span')
        keys.className = 'font-semibold'
        keys.textContent = ['Space', ...path].join(' ')
        const hint = document.createElement('span')
        hint.className = 'text-muted'
        hint.textContent = message
        title.append(keys, hint)

        const grid = document.createElement('div')
        grid.className = 'flex flex-col gap-1'
        for (const [key, entry] of Object.entries(current)) {
            const button = document.createElement('button')
            button.className = 'flex items-center gap-3 rounded px-2 py-1 text-left hover:bg-raised'
            const kbd = document.createElement('kbd')
            kbd.className = 'min-w-5 text-center font-semibold text-mode'
            kbd.textContent = keyName(key)
            const label = document.createElement('span')
            label.textContent = isGroup(entry) ? `${entry.label}…` : entry.label
            button.append(kbd, label)
            button.addEventListener('click', () => press(key))
            grid.append(button)
        }
        panel.replaceChildren(title, grid)
    }

    function open() {
        path = []
        current = root
        render()
    }

    function close() {
        current = null
        render()
    }

    function press(key: string) {
        const entry = current && Object.hasOwn(current, key) ? current[key] : undefined
        if (!entry) return render(`Nothing on ${keyName(key)}. Esc to close`)
        if (isGroup(entry)) {
            path.push(key)
            current = entry.items
            return render()
        }
        close()
        // Focus first, so a command that opens a panel can move focus there.
        view.focus()
        entry.run(view)
    }

    window.addEventListener(
        'keydown',
        (event) => {
            if (!current) {
                const plainSpace =
                    event.key === ' ' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey
                if (!plainSpace || !view.contentDOM.contains(event.target as Node) || !canOpen()) return
                open()
            } else if (['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) {
                return
            } else if (event.key === 'Escape') {
                close()
                view.focus()
            } else if (event.key === 'Backspace') {
                path.pop()
                current = menuAt(path)
                render()
            } else {
                press(event.key)
            }
            event.preventDefault()
            event.stopPropagation()
        },
        { capture: true },
    )

    window.addEventListener('pointerdown', (event) => {
        if (current && !panel.contains(event.target as Node)) close()
    })

    return { open }
}
