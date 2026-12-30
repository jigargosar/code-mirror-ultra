import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete'
import { linter } from '@codemirror/lint'
import { EditorState, StateEffect, StateField, type ChangeSpec, type Extension, type Text } from '@codemirror/state'
import { EditorView, hoverTooltip, showTooltip, type Tooltip } from '@codemirror/view'
import type { Files } from './files'
import type { PaletteMenu } from './palette'
import { notify } from './status-bar'
import type { Api, Place, Request, Response } from './typescript-worker'

const isCode = (name: string) => /\.[jt]s$/i.test(name)

const completionTypes: Record<string, string> = {
    const: 'variable',
    let: 'variable',
    var: 'variable',
    'local var': 'variable',
    parameter: 'variable',
    alias: 'variable',
    function: 'function',
    'local function': 'function',
    method: 'method',
    property: 'property',
    getter: 'property',
    setter: 'property',
    class: 'class',
    interface: 'interface',
    type: 'type',
    enum: 'enum',
    module: 'namespace',
    keyword: 'keyword',
}

function typeBox(type: string, docs: string) {
    const box = document.createElement('div')
    box.className = 'cm-type-info'
    const code = document.createElement('code')
    code.textContent = type
    box.append(code)
    if (docs) {
        const text = document.createElement('p')
        text.textContent = docs
        box.append(text)
    }
    return box
}

type Signature = NonNullable<ReturnType<Api['signature']>>

function signatureBox({ before, parameters, separator, after, active }: Signature) {
    const box = document.createElement('div')
    box.className = 'cm-type-info'
    const code = document.createElement('code')
    code.append(before)
    parameters.forEach((parameter, index) => {
        if (index > 0) code.append(separator)
        const part = document.createElement(index === active ? 'strong' : 'span')
        part.textContent = parameter
        code.append(part)
    })
    code.append(after)
    box.append(code)
    return box
}

const setSignature = StateEffect.define<Signature | null>()

/** The parameters of the call being typed, shown above the cursor. */
const signatureField = StateField.define<Tooltip | null>({
    create: () => null,
    update(tooltip, transaction) {
        for (const effect of transaction.effects) {
            if (!effect.is(setSignature)) continue
            const signature = effect.value
            if (!signature) return null
            const pos = transaction.state.selection.main.head
            return { pos, above: true, create: () => ({ dom: signatureBox(signature) }) }
        }
        // Moving away without typing closes it.
        if (transaction.selection && !transaction.docChanged) return null
        return tooltip && { ...tooltip, pos: transaction.changes.mapPos(tooltip.pos) }
    },
    provide: (field) => showTooltip.from(field),
})

/** TypeScript help for the .ts and .js files. The compiler runs in a worker, so typing never waits for it. */
export function createTypeScript(view: EditorView, files: () => Files, openMenu: (menu: PaletteMenu) => void) {
    const worker = new Worker(new URL('./typescript-worker.ts', import.meta.url), { type: 'module' })
    const waiting = new Map<number, { resolve: (result: never) => void; reject: (error: Error) => void }>()
    let sent = new Map<string, Text>()
    let nextId = 0

    worker.addEventListener('message', ({ data }: MessageEvent<Response>) => {
        const { resolve, reject } = waiting.get(data.id)!
        waiting.delete(data.id)
        if ('error' in data) reject(new Error(data.error))
        else resolve(data.result as never)
    })

    function call<M extends keyof Api>(method: M, ...args: Parameters<Api[M]>): Promise<ReturnType<Api[M]>> {
        const documents = new Map([...files().documents()].filter(([name]) => isCode(name)))
        const changed: Request['changed'] = []
        for (const [name, doc] of documents) if (sent.get(name) !== doc) changed.push([name, doc.toString()])
        for (const name of sent.keys()) if (!documents.has(name)) changed.push([name, null])
        sent = documents

        const id = nextId++
        const request: Request = { id, method, args, changed }
        worker.postMessage(request)
        return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }))
    }

    async function complete(name: string, context: CompletionContext): Promise<CompletionResult | null> {
        const word = context.matchBefore(/[\w$]+/)
        const afterDot = context.matchBefore(/\.\s*/)
        if (!word && !afterDot && !context.explicit) return null
        // A number or a comment is no place for suggestions.
        if (!context.explicit && context.tokenBefore(['Number', 'LineComment', 'BlockComment', 'String'])) return null
        const { pos } = context
        const entries = await call('completions', name, pos)
        if (context.aborted || !entries.length) return null
        return {
            from: word?.from ?? pos,
            validFor: /^[\w$]*$/,
            options: entries.map(({ label, kind }): Completion => ({
                label,
                type: completionTypes[kind],
                async info() {
                    const info = await call('completionInfo', name, pos, label)
                    return info ? typeBox(info.type, info.docs) : null
                },
            })),
        }
    }

    async function updateSignature(name: string, { state }: EditorView) {
        const pos = state.selection.main.head
        const opened = state.field(signatureField) !== null
        if (!opened && !/[(,]/.test(state.sliceDoc(pos - 1, pos))) return
        const signature = (await call('signature', name, pos)) ?? null
        if (view.state.doc === state.doc && view.state.selection.eq(state.selection))
            view.dispatch({ effects: setSignature.of(signature) })
    }

    function extension(name: string): Extension {
        if (!isCode(name)) return []
        // One function for the whole file, because CodeMirror matches answers to it by identity.
        const completion = [{ autocomplete: (context: CompletionContext) => complete(name, context) }]
        return [
            EditorState.languageData.of(() => completion),
            linter(
                async ({ state }) => {
                    const problems = await call('problems', name)
                    return problems.map(({ from, to, error, message }) => ({
                        from: Math.min(from, state.doc.length),
                        to: Math.min(to, state.doc.length),
                        severity: error ? 'error' : 'warning',
                        message,
                    }))
                },
                { delay: 400 },
            ),
            signatureField,
            EditorView.updateListener.of((update) => {
                if (update.transactions.some((transaction) => transaction.isUserEvent('input.type')))
                    void updateSignature(name, update.view)
            }),
            hoverTooltip(async (view, pos) => {
                const { doc } = view.state
                const info = await call('typeAt', name, pos)
                if (!info || view.state.doc !== doc) return null
                return { pos: info.from, end: info.to, create: () => ({ dom: typeBox(info.type, info.docs) }) }
            }),
        ]
    }

    /** Asks about the cursor position. Gives nothing when the user has moved on before the answer. */
    async function ask<M extends 'typeAt' | 'definition' | 'references' | 'renameTarget'>(method: M) {
        const name = files().current()
        if (!isCode(name)) {
            notify('Only for TypeScript and JavaScript files')
            return
        }
        const { state } = view
        const pos = state.selection.main.head
        // All four methods take a file name and a position, which TypeScript does not see through M.
        const answer = await call(method, ...([name, pos] as unknown as Parameters<Api[M]>))
        const same = view.state.doc === state.doc && view.state.selection.eq(state.selection)
        return same ? { name, pos, answer } : undefined
    }

    const isInFile = <P extends Place>(place: P): place is P & { name: string } => place.name !== undefined

    return {
        extension,

        async showType() {
            const found = await ask('typeAt')
            if (found) notify(found.answer?.type.replace(/\s+/g, ' ') ?? 'No type here')
        },

        async goToDefinition() {
            const found = await ask('definition')
            if (!found) return
            const { answer } = found
            if (!answer) notify('No definition found')
            else if (isInFile(answer)) files().open(answer.name, answer.from)
            else notify('Defined in the TypeScript library')
        },

        async findReferences() {
            const found = await ask('references')
            if (!found) return
            const places = found.answer.filter(isInFile)
            if (!places.length) return notify('No references found')
            const documents = files().documents()
            openMenu({
                label: 'References',
                items: () =>
                    places.map(({ name, from }) => {
                        const line = documents.get(name)!.lineAt(from)
                        return {
                            label: line.text.trim(),
                            hint: `${name}:${line.number}`,
                            run: () => files().open(name, from),
                        }
                    }),
            })
        },

        async renameSymbol() {
            const found = await ask('renameTarget')
            if (!found) return
            const { name, pos, answer: oldName } = found
            if (!oldName) return notify('This cannot be renamed')

            async function rename(newName: string) {
                const before = files().documents()
                const places = (await call('renamePlaces', name, pos)).filter(isInFile)
                const now = files().documents()
                if (places.some((place) => before.get(place.name) !== now.get(place.name)))
                    return notify('The text changed, so nothing was renamed')
                const changes = new Map<string, ChangeSpec[]>()
                for (const { name, from, to, before, after } of places) {
                    changes.set(name, [...(changes.get(name) ?? []), { from, to, insert: before + newName + after }])
                }
                files().edit(changes)
                notify(`Renamed ${places.length} in ${changes.size} ${changes.size === 1 ? 'file' : 'files'}`)
            }

            openMenu({
                label: 'Rename symbol',
                search: true,
                placeholder: 'New name',
                initial: () => oldName,
                items: (query) =>
                    /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(query) && query !== oldName
                        ? [{ label: `Rename to ${query}`, run: () => rename(query) }]
                        : [],
            })
        },
    }
}

export type TypeScript = ReturnType<typeof createTypeScript>
