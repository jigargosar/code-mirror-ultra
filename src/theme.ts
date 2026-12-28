import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { EditorView } from 'codemirror'

const chrome = EditorView.theme(
    {
        '&': {
            height: '100%',
            fontSize: 'var(--code-size)',
            color: 'var(--color-ink)',
            backgroundColor: 'var(--color-page)',
        },
        '&.cm-focused': { outline: 'none' },
        '.cm-scroller': { fontFamily: 'var(--code-font)', lineHeight: '1.6' },
        '.cm-content': { padding: '8px 0', caretColor: 'var(--mode)' },
        '.cm-line': { padding: '0 16px 0 10px' },

        '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid var(--mode)' },
        '&.cm-focused .cm-fat-cursor': {
            background: 'var(--mode) !important',
            color: 'var(--color-page) !important',
        },
        '&:not(.cm-focused) .cm-fat-cursor': { outline: '1px solid var(--mode) !important' },
        '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
            backgroundColor: '#35606a',
        },

        '.cm-gutters': { backgroundColor: 'var(--color-page)', color: '#66827f', border: 'none' },
        '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 14px' },
        '.cm-activeLine': { backgroundColor: '#1a343a99' },
        '.cm-activeLineGutter': { backgroundColor: 'transparent' },
        '.cm-lineNumbers .cm-activeLineGutter': {
            backgroundColor: 'var(--mode)',
            color: 'var(--color-page)',
            fontWeight: '600',
        },
        '.cm-foldPlaceholder': {
            backgroundColor: 'var(--color-raised)',
            color: 'var(--color-ink)',
            border: 'none',
            padding: '0 6px',
        },

        '.cm-searchMatch': { backgroundColor: '#f2b84b40 !important' },
        '.cm-searchMatch-selected': { backgroundColor: '#f2b84b80 !important' },
        '.cm-selectionMatch': { backgroundColor: '#2b5059' },
        '&.cm-focused .cm-matchingBracket': { backgroundColor: '#35606a', outline: 'none' },
        '&.cm-focused .cm-nonmatchingBracket': { backgroundColor: '#7a3b3b' },

        '.cm-panels': { backgroundColor: 'var(--color-panel)', color: 'var(--color-ink)', border: 'none' },
        '.cm-panels.cm-panels-bottom': { borderTop: 'none' },
        '.cm-panel.cm-search, .cm-panel.cm-gotoLine, .cm-dialog': {
            padding: '10px 14px',
            fontFamily: 'var(--ui-font)',
            fontSize: '14px',
        },
        '.cm-panel.cm-search label': { fontSize: '13px' },
        '.cm-textfield': {
            backgroundColor: 'var(--color-page)',
            border: '1px solid #3b5f66',
            borderRadius: '4px',
            padding: '4px 8px',
            fontFamily: 'var(--code-font)',
        },
        '.cm-button': {
            backgroundImage: 'none',
            backgroundColor: 'var(--color-raised)',
            border: 'none',
            borderRadius: '4px',
            padding: '4px 10px',
            '&:hover': { backgroundColor: '#2f565f' },
            '&:active': { backgroundImage: 'none' },
        },

        '.cm-panel.cm-panel-lint ul': { fontFamily: 'var(--ui-font)' },
        '.cm-panel.cm-panel-lint ul [aria-selected]': { backgroundColor: 'var(--color-raised)' },
        '.cm-diagnostic': { padding: '6px 10px', fontFamily: 'var(--ui-font)' },
        '.cm-diagnostic-error': { borderLeft: '3px solid #ff9a8a' },
        '.cm-trailingSpace': { backgroundColor: '#ff9a8a40' },

        '.cm-tooltip': {
            backgroundColor: 'var(--color-panel)',
            border: '1px solid #3b5f66',
            borderRadius: '6px',
            overflow: 'hidden',
        },
        '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--code-font)' },
        '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '3px 10px 3px 4px' },
        '.cm-tooltip-autocomplete ul li[aria-selected]': {
            backgroundColor: '#35606a',
            color: 'var(--color-ink)',
        },
        '.cm-completionMatchedText': { textDecoration: 'none', color: 'var(--mode)' },
    },
    { dark: true },
)

const syntax = HighlightStyle.define([
    { tag: [t.keyword, t.modifier, t.self, t.null, t.bool], color: '#c9a6e8' },
    { tag: [t.string, t.special(t.string), t.regexp], color: '#a9d18e' },
    { tag: t.number, color: '#e8a87c' },
    { tag: [t.typeName, t.className, t.namespace], color: '#7fd1c7' },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#f0dfa0' },
    { tag: t.propertyName, color: '#a8cfe0' },
    { tag: [t.operator, t.punctuation, t.bracket], color: '#9fb6b4' },
    { tag: t.comment, color: '#8fa9a7', fontStyle: 'italic' },
    { tag: t.invalid, color: '#ff9a8a' },
])

export const petrol = [chrome, syntaxHighlighting(syntax)]
