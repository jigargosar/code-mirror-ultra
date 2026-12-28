/** The files the app starts with. They live in memory only. */
export const mockFiles: Record<string, string> = {
    'sample.ts': `// Press Space for the menu, or Space ? for all shortcuts
import { UserStore, type User } from './users'

const store = new UserStore()

const people: User[] = [
    { id: 1, name: 'Ada', tags: ['admin'] },
    { id: 2, name: 'Grace' },
]
for (const person of people) store.add(person)

// TODO: load the people from a server
export function report(): string {
    return people.map(({ id }) => store.greet(id)).join('\\n')
}

console.log(report())
`,
    'users.ts': `export interface User {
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
`,
    'script.js': `const button = document.querySelector('#greet')
const output = document.querySelector('#output')

let count = 0

button?.addEventListener('click', () => {
    count += 1
    output.textContent = \`Greeted \${count} times\`
})
`,
    'page.html': `<!doctype html>
<html lang="en">
    <head>
        <meta charset="utf-8" />
        <title>Greeter</title>
        <link rel="stylesheet" href="styles.css" />
    </head>
    <body>
        <main>
            <h1>Greeter</h1>
            <button id="greet">Say hello</button>
            <p id="output">Nobody greeted yet</p>
        </main>
        <script src="script.js"></script>
    </body>
</html>
`,
    'styles.css': `:root {
    --accent: #7fb7e6;
    --surface: #12282d;
}

body {
    margin: 0;
    font-family: sans-serif;
    color: #d5e0dc;
    background: var(--surface);
}

button {
    padding: 8px 16px;
    border: 1px solid var(--accent);
    border-radius: 6px;
}

button:hover {
    background: #23434a;
}
`,
    'readme.md': `# Greeter

A small page that says hello.

## Files

- \`page.html\` is the page
- \`script.js\` counts the greetings
- \`users.ts\` holds the people

## Notes

Use **bold** and *italic* for emphasis, and [links](https://example.com) for sources.
`,
    'notes.txt': `Things to try

Open another file with Space o.
Go back to the last file with Space b.
Search every file with Space /.
`,
}
