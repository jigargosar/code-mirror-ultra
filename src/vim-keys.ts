import { nextDiagnostic, previousDiagnostic } from '@codemirror/lint'
import type { EditorView } from '@codemirror/view'
import { Vim } from '@replit/codemirror-vim'
import type { Files } from './files'
import { notify } from './status-bar'
import { addSurround, deleteSurround, replaceSurround } from './surround'
import type { TypeScript } from './typescript'

interface Options {
    files: Files
    code: TypeScript
    save: () => void
    close: () => void
    format: () => void
}

/** Adds our own Vim keys and ":" commands. The Vim plugin shares them between all editors, so call it once. */
export function addVimKeys({ files, code, save, close, format }: Options) {
    function key(keys: string, name: string, run: (view: EditorView) => unknown) {
        // Vim finishes its own work on the key first, because the command may show another file.
        Vim.defineAction(name, (cm) => void setTimeout(() => run(cm.cm6)))
        Vim.mapCommand(keys, 'action', name, {}, { context: 'normal' })
    }
    function command(name: string, short: string, run: (argument?: string) => void) {
        Vim.defineEx(name, short, (_, params) => void setTimeout(() => run(params.args?.[0])))
    }

    Vim.map('jk', '<Esc>', 'insert')

    key('gd', 'goToDefinition', code.goToDefinition)
    key('gr', 'findReferences', code.findReferences)
    key('K', 'showType', code.showType)
    key(']d', 'nextProblem', nextDiagnostic)
    key('[d', 'previousProblem', previousDiagnostic)
    // The plugin has its own jump list, but it knows only one file.
    key('<C-o>', 'placeBack', files.back)
    key('<C-i>', 'placeForward', files.forward)

    // "s" repeats what "cl" does, so it makes room for surround, as in mini.surround.
    Vim.unmap('s', 'normal')
    Vim.unmap('s', 'visual')
    key('sd', 'deleteSurround', deleteSurround)
    key('sr', 'replaceSurround', replaceSurround)
    Vim.defineOperator('addSurround', (cm, _args, _ranges, oldAnchor) => {
        const view: EditorView = cm.cm6
        const { from, to } = view.state.selection.main
        // A selection of whole lines includes the last line break.
        const end = to > from && view.state.sliceDoc(to - 1, to) === '\n' ? to - 1 : to
        setTimeout(() => addSurround(view, from, end))
        return oldAnchor
    })
    Vim.mapCommand('sa', 'operator', 'addSurround', {}, {})

    command('write', 'w', save)
    command('quit', 'q', close)
    command('bdelete', 'bd', close)
    command('format', 'format', format)
    command('wq', 'wq', () => {
        save()
        close()
    })
    command('edit', 'e', (name) => {
        if (!name) notify('Type a file name after :e')
        else if (files.has(name)) files.open(name)
        else files.create(name)
    })
}
