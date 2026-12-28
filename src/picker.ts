import { element } from './layout'

/** Opens a filterable list. Resolves to the chosen name, or undefined when it is closed. */
export function pick(title: string, names: string[]): Promise<string | undefined> {
    const dialog = element<HTMLDialogElement>('picker')
    const input = element<HTMLInputElement>('picker-input')
    const list = element('picker-list')
    let matches = names
    let active = 0

    function render() {
        list.replaceChildren(
            ...matches.map((name, index) => {
                const button = document.createElement('button')
                button.type = 'button'
                button.tabIndex = -1
                button.className = `block w-full rounded px-3 py-1 text-left hover:bg-raised ${index === active ? 'bg-raised text-mode' : ''}`
                button.textContent = name
                button.addEventListener('click', () => dialog.close(name))
                return button
            }),
        )
        if (!matches.length) list.textContent = 'No match'
        list.children[active]?.scrollIntoView({ block: 'nearest' })
    }

    input.placeholder = title
    input.value = ''
    input.oninput = () => {
        const query = input.value.toLowerCase()
        const found = names.filter((name) => name.toLowerCase().includes(query))
        const starts = (name: string) => name.toLowerCase().startsWith(query)
        matches = [...found.filter(starts), ...found.filter((name) => !starts(name))]
        active = 0
        render()
    }
    input.onkeydown = (event) => {
        if (event.key === 'ArrowDown') active = Math.min(active + 1, matches.length - 1)
        else if (event.key === 'ArrowUp') active = Math.max(active - 1, 0)
        else if (event.key === 'Enter' && matches[active]) dialog.close(matches[active])
        else return
        event.preventDefault()
        render()
    }

    dialog.returnValue = ''
    render()
    dialog.showModal()
    input.focus()
    return new Promise((resolve) => {
        dialog.addEventListener('close', () => resolve(dialog.returnValue || undefined), { once: true })
    })
}
