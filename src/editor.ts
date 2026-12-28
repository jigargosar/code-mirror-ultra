import { completeAnyWord } from '@codemirror/autocomplete'
import { indentWithTab } from '@codemirror/commands'
import { indentUnit } from '@codemirror/language'
import { diagnosticCount } from '@codemirror/lint'
import { EditorState } from '@codemirror/state'
import { highlightTrailingWhitespace, keymap, scrollPastEnd } from '@codemirror/view'
import { indentationMarkers } from '@replit/codemirror-indentation-markers'
import { EditorView, basicSetup } from 'codemirror'
import { appearance } from './appearance'
import { languageMode } from './language'
import { renderPosition, renderProblems } from './status-bar'
import { syntaxErrors } from './syntax-errors'
import { petrol } from './theme'
import { vimMode } from './vim-mode'

export const createEditor = (parent: HTMLElement, doc: string) =>
    new EditorView({
        doc,
        parent,
        extensions: [
            // Vim must come before every other keymap.
            vimMode(),
            basicSetup,
            keymap.of([indentWithTab]),
            languageMode(),
            appearance(),
            indentUnit.of('    '),
            EditorState.tabSize.of(4),
            EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }]),
            indentationMarkers({ colors: { dark: '#2a4a51', activeDark: '#4d757c' } }),
            highlightTrailingWhitespace(),
            scrollPastEnd(),
            syntaxErrors,
            petrol,
            EditorView.updateListener.of(({ view, startState, state, selectionSet, docChanged }) => {
                if (selectionSet || docChanged) renderPosition(view)
                if (diagnosticCount(startState) !== diagnosticCount(state)) renderProblems(view)
            }),
        ],
    })
