import type { Files } from './files'
import { element } from './layout'

export function renderTabs(files: Files, close: (name: string) => void) {
    element('tabs').replaceChildren(
        ...files.tabs().map((name) => {
            const shown = name === files.current()
            const tab = document.createElement('div')
            tab.className = `flex shrink-0 items-center rounded ${shown ? 'bg-raised' : 'text-muted hover:text-ink'}`

            const open = document.createElement('button')
            open.className = 'py-1 pl-3 pr-1'
            open.textContent = name
            if (shown) open.setAttribute('aria-current', 'true')
            open.addEventListener('click', () => files.open(name))

            const unsaved = files.isUnsaved(name)
            const end = document.createElement('button')
            end.className = `w-7 py-1 ${unsaved ? 'text-mode' : 'text-muted'} hover:text-ink`
            end.textContent = unsaved ? '●' : '×'
            end.title = unsaved ? 'Close, with unsaved changes kept in memory' : 'Close'
            end.setAttribute('aria-label', `Close ${name}`)
            end.addEventListener('click', () => close(name))

            tab.append(open, end)
            return tab
        }),
    )
}
