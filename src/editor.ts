import {
    autocompletion,
    closeBrackets,
    closeBracketsKeymap,
    completeAnyWord,
    completionKeymap,
} from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, foldKeymap, indentOnInput, indentUnit } from '@codemirror/language'
import { diagnosticCount, lintKeymap } from '@codemirror/lint'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { EditorState } from '@codemirror/state'
import {
    EditorView,
    crosshairCursor,
    drawSelection,
    dropCursor,
    highlightActiveLine,
    highlightSpecialChars,
    highlightTrailingWhitespace,
    keymap,
    rectangularSelection,
    scrollPastEnd,
} from '@codemirror/view'
import { indentationMarkers } from '@replit/codemirror-indentation-markers'
import { appearance } from './appearance'
import { gutter } from './gutter'
import { languageMode } from './language'
import { renderPosition, renderProblems } from './status-bar'
import { syntaxErrors } from './syntax-errors'
import { editorTheme } from './theme'
import { vimMode } from './vim-mode'

export const createEditor = (parent: HTMLElement, doc: string) =>
    new EditorView({
        doc,
        parent,
        extensions: [
            // Vim must come before every other keymap.
            vimMode(),
            gutter(),
            history(),
            drawSelection(),
            dropCursor(),
            rectangularSelection(),
            crosshairCursor(),
            EditorState.allowMultipleSelections.of(true),
            indentOnInput(),
            bracketMatching(),
            closeBrackets(),
            autocompletion(),
            highlightSpecialChars(),
            highlightActiveLine(),
            highlightSelectionMatches(),
            keymap.of([
                ...closeBracketsKeymap,
                ...defaultKeymap,
                ...searchKeymap,
                ...historyKeymap,
                ...foldKeymap,
                ...completionKeymap,
                ...lintKeymap,
                indentWithTab,
            ]),
            languageMode(),
            appearance(),
            indentUnit.of('    '),
            EditorState.tabSize.of(4),
            EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }]),
            indentationMarkers({ colors: { dark: 'var(--guide)', activeDark: 'var(--guide-active)' } }),
            highlightTrailingWhitespace(),
            scrollPastEnd(),
            syntaxErrors,
            editorTheme,
            EditorView.updateListener.of(({ view, startState, state, selectionSet, docChanged }) => {
                if (selectionSet || docChanged) renderPosition(view)
                if (diagnosticCount(startState) !== diagnosticCount(state)) renderProblems(view)
            }),
        ],
    })
