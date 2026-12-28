import { indentWithTab } from '@codemirror/commands'
import { javascript } from '@codemirror/lang-javascript'
import { Compartment } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { keymap } from '@codemirror/view'
import { vim } from '@replit/codemirror-vim'
import { EditorView, basicSetup } from 'codemirror'

const sample = `// Try: edit, undo/redo, fold, search, autocomplete, multiple cursors
import { readFile } from 'node:fs/promises'

interface User {
    id: number
    name: string
    tags?: string[]
}

const GREETING = 'Hello'

export class UserStore {
    private users = new Map<number, User>()

    add(user: User): this {
        this.users.set(user.id, user)
        return this
    }

    greet(id: number): string {
        const user = this.users.get(id)
        if (!user) throw new Error(\`No user with id \${id}\`)
        return \`\${GREETING}, \${user.name}!\`
    }
}

export async function loadUsers(path: string): Promise<User[]> {
    const text = await readFile(path, 'utf8')
    return JSON.parse(text)
}

const store = new UserStore().add({ id: 1, name: 'Ada', tags: ['admin'] })
console.log(store.greet(1))
`

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
    <div class="flex h-screen flex-col bg-white text-sm text-gray-700 dark:bg-[#282c34] dark:text-gray-300">
        <header class="flex items-center gap-2 border-b border-gray-200 px-3 py-2 dark:border-black/40">
            <span class="mr-auto font-medium">sample.ts</span>
            <button id="vim" class="cursor-pointer rounded px-2 py-1 hover:bg-gray-500/20"></button>
            <button id="theme" class="cursor-pointer rounded px-2 py-1 hover:bg-gray-500/20"></button>
        </header>
        <main id="editor" class="min-h-0 flex-1"></main>
        <footer class="flex justify-between border-t border-gray-200 px-3 py-1 text-xs dark:border-black/40">
            <span id="position"></span>
            <span>TypeScript</span>
        </footer>
    </div>
`

const vimButton = document.querySelector<HTMLButtonElement>('#vim')!
const themeButton = document.querySelector<HTMLButtonElement>('#theme')!
const position = document.querySelector<HTMLSpanElement>('#position')!

const vimMode = new Compartment()
const theme = new Compartment()
let vimOn = true
let dark = true

const vimExtension = () => (vimOn ? vim({ status: true }) : [])
const themeExtension = () => (dark ? oneDark : [])

function renderControls() {
    vimButton.textContent = `Vim: ${vimOn ? 'on' : 'off'}`
    themeButton.textContent = dark ? 'Dark' : 'Light'
    document.documentElement.classList.toggle('dark', dark)
}

function renderPosition(view: EditorView) {
    const head = view.state.selection.main.head
    const line = view.state.doc.lineAt(head)
    position.textContent = `Ln ${line.number}, Col ${head - line.from + 1}`
}

const view = new EditorView({
    doc: sample,
    extensions: [
        // Vim must come before every other keymap.
        vimMode.of(vimExtension()),
        basicSetup,
        keymap.of([indentWithTab]),
        javascript({ typescript: true }),
        theme.of(themeExtension()),
        EditorView.theme({
            '&': { height: '100%', fontSize: '14px' },
            '.cm-scroller': { fontFamily: 'Consolas, monospace' },
        }),
        EditorView.updateListener.of((update) => {
            if (update.selectionSet || update.docChanged) renderPosition(update.view)
        }),
    ],
    parent: document.querySelector('#editor')!,
})

vimButton.addEventListener('click', () => {
    vimOn = !vimOn
    view.dispatch({ effects: vimMode.reconfigure(vimExtension()) })
    renderControls()
    view.focus()
})

themeButton.addEventListener('click', () => {
    dark = !dark
    view.dispatch({ effects: theme.reconfigure(themeExtension()) })
    renderControls()
    view.focus()
})

renderControls()
renderPosition(view)
view.focus()
