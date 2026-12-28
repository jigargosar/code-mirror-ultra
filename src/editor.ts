import {
    autocompletion,
    closeBrackets,
    closeBracketsKeymap,
    completeAnyWord,
    completionKeymap,
} from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { bracketMatching, foldKeymap, indentOnInput, indentUnit } from '@codemirror/language'
import { lintKeymap } from '@codemirror/lint'
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search'
import { EditorState, type Extension } from '@codemirror/state'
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
import { jumpLabels } from './jump-labels'
import { languageOf } from './language'
import { marks } from './marks'
import { updateStatus } from './status-bar'
import { syntaxErrors } from './syntax-errors'
import { editorTheme } from './theme'
import { vimMode } from './vim-mode'

/** Everything the editor needs to show a file, except what files.ts and typescript.ts add. */
export function editorExtensions(fileName: string): Extension {
    const language = languageOf(fileName)
    const isCode = language.name === 'TypeScript' || language.name === 'JavaScript'
    return [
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
        language.extension(),
        // TypeScript gives its own completions and errors.
        isCode ? [] : [syntaxErrors, EditorState.languageData.of(() => [{ autocomplete: completeAnyWord }])],
        jumpLabels,
        marks,
        appearance(),
        indentUnit.of('    '),
        EditorState.tabSize.of(4),
        indentationMarkers({ colors: { dark: 'var(--guide)', activeDark: 'var(--guide-active)' } }),
        highlightTrailingWhitespace(),
        scrollPastEnd(),
        editorTheme,
        EditorView.updateListener.of(updateStatus),
    ]
}
