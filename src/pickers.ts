import { ensureSyntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { Files } from './files'
import type { PaletteCommand, PaletteMenu } from './palette'

const maxResults = 200

/** Syntax nodes that get a line in the outline. */
const outlineNodes = new Set([
    'FunctionDeclaration',
    'ClassDeclaration',
    'MethodDeclaration',
    'InterfaceDeclaration',
    'TypeAliasDeclaration',
    'EnumDeclaration',
    'RuleSet',
    'ATXHeading1',
    'ATXHeading2',
    'ATXHeading3',
    'ATXHeading4',
    'ATXHeading5',
    'ATXHeading6',
])

function outline(state: EditorState) {
    const found: { label: string; pos: number }[] = []
    let depth = 0
    ensureSyntaxTree(state, state.doc.length, 500)?.iterate({
        enter(node) {
            // A function assigned to a name is shown by that name.
            const named = node.name === 'ArrowFunction' && node.node.parent?.name === 'VariableDeclaration'
            if (!named && !outlineNodes.has(node.name)) return
            const pos = named ? node.node.parent!.from : node.from
            const text = state.sliceDoc(pos, state.doc.lineAt(pos).to).replace(/\s*(\{|=>).*$/, '')
            const heading = /^ATXHeading(\d)$/.exec(node.name)
            const indent = heading ? Number(heading[1]) - 1 : depth
            found.push({ label: '\u2003'.repeat(indent) + text.replace(/^#+\s*/, ''), pos })
            if (!named) depth++
        },
        leave(node) {
            if (outlineNodes.has(node.name)) depth--
        },
    })
    return found
}

/** The palette menus that find or name a file, or find a place in one. */
export function createPickers(files: Files, state: () => EditorState) {
    function namePrompt(label: string, verb: string, run: (name: string) => void, initial?: () => string): PaletteMenu {
        return {
            label,
            search: true,
            placeholder: 'File name, such as list.ts',
            initial,
            items(query) {
                const name = query.trim()
                const problem = files.nameProblem(name)
                return problem ? [] : [{ label: `${verb} ${name}`, run: () => run(name) }]
            },
        }
    }

    const openFile: PaletteMenu = {
        label: 'Open file',
        placeholder: 'File name',
        items: () =>
            files
                .names()
                .slice(1)
                .map((name) => ({
                    label: name,
                    hint: files.isUnsaved(name) ? 'Unsaved' : undefined,
                    run: () => files.open(name),
                })),
    }

    const searchText: PaletteMenu = {
        label: 'Search all files',
        search: true,
        placeholder: 'Text in any file',
        items(query) {
            const wanted = query.toLowerCase()
            if (wanted.trim().length < 2) return []
            const results: PaletteCommand[] = []
            const documents = files.documents()
            for (const name of files.names()) {
                const doc = documents.get(name)!
                for (let number = 1; number <= doc.lines; number++) {
                    const line = doc.line(number)
                    const column = line.text.toLowerCase().indexOf(wanted)
                    if (column < 0) continue
                    results.push({
                        label: line.text.trim(),
                        hint: `${name}:${number}`,
                        run: () => files.open(name, line.from + column),
                    })
                    if (results.length === maxResults) return results
                }
            }
            return results
        },
    }

    const outlineMenu: PaletteMenu = {
        label: 'Outline',
        placeholder: 'Function, class or heading',
        items: () => outline(state()).map(({ label, pos }) => ({ label, run: () => files.open(files.current(), pos) })),
    }

    const deleteFile: PaletteMenu = {
        label: 'Delete file',
        search: true,
        placeholder: 'Enter to delete, Esc to keep',
        items: () =>
            files.names().length > 1
                ? [{ label: `Delete ${files.current()} for good`, run: () => files.remove() }]
                : [],
    }

    return {
        openFile,
        deleteFile,
        searchText,
        outline: outlineMenu,
        newFile: namePrompt('New file', 'Create', files.create),
        renameFile: namePrompt('Rename file', 'Rename to', files.rename, files.current),
    }
}

export type Pickers = ReturnType<typeof createPickers>
