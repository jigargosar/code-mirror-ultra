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
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search'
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
import { celebrations } from './celebrate'
import { gutter } from './gutter'
import { jumpLabels } from './jump-labels'
import { languageOf } from './language'
import { marks } from './marks'
import { updateStatus } from './status-bar'
import { syntaxErrors } from './syntax-errors'
import { editorTheme } from './theme'
import { vimMode } from './vim-mode'
import { watchInserts } from './vim-undo'

/** Everything the editor needs to show a file, except what files.ts and typescript.ts add. */
export function editorExtensions(fileName: string): Extension {
    const language = languageOf(fileName)
    const isCode = language.name === 'TypeScript' || language.name === 'JavaScript'
    return [
        // Vim must come before every other keymap.
        vimMode(),
        gutter(),
        // Steps are counted to undo a whole Vim insert, so old ones must not be dropped soon.
        history({ minDepth: 5000 }),
        watchInserts,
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
        // Without it, searches from Vim are not kept in the state, and the match count misses them.
        search(),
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
        celebrations(),
    ]
}
