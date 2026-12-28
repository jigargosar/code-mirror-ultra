export const sample = `// Press Space for the menu, or Space ? for all shortcuts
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
