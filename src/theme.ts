import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'
import { EditorView } from '@codemirror/view'

const chrome = EditorView.theme(
    {
        '&': {
            height: '100%',
            fontSize: 'var(--code-size)',
            color: 'var(--ink)',
            backgroundColor: 'var(--page)',
        },
        '&.cm-focused': { outline: 'none' },
        '.cm-scroller': { fontFamily: 'var(--code-font)', lineHeight: '1.6' },
        '.cm-content': { padding: '8px 0', caretColor: 'var(--mode)' },
        '.cm-line': { padding: '0 16px 0 18px' },

        '.cm-cursor, .cm-dropCursor': { borderLeft: '2px solid var(--mode)' },
        '&.cm-focused .cm-fat-cursor': {
            background: 'var(--mode) !important',
            color: 'var(--page) !important',
        },
        '&:not(.cm-focused) .cm-fat-cursor': { outline: '1px solid var(--mode) !important' },
        '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {
            backgroundColor: 'var(--selection)',
        },

        '.cm-gutters': {
            backgroundColor: 'var(--gutter)',
            color: 'var(--line-number)',
            border: 'none',
            borderRight: '1px solid var(--border)',
        },
        // Four digits fit before the gutter has to grow.
        '.cm-lineNumbers .cm-gutterElement': { minWidth: '5ch', padding: '0 4px 0 0' },
        '.cm-activeLine': { backgroundColor: 'var(--active-line)' },
        '.cm-activeLineGutter': { backgroundColor: 'transparent' },
        '.cm-lineNumbers .cm-activeLineGutter': { color: 'var(--mode)', fontWeight: '600' },

        '.cm-foldGutter .cm-gutterElement': { width: '22px', padding: '0' },
        '.cm-fold-icon': {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '1.6em',
            opacity: '0',
            transition: 'opacity 120ms',
            '&:hover': { color: 'var(--ink)' },
        },
        '.cm-gutters:hover .cm-fold-icon': { opacity: '1' },
        '.cm-fold-icon.cm-folded': { opacity: '1', color: 'var(--mode)' },

        '.cm-gutter-lint': { width: '16px' },
        '.cm-gutter-lint .cm-gutterElement': {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0',
        },
        '.cm-lint-marker': { width: '7px', height: '7px', borderRadius: '50%' },
        '.cm-lint-marker-error': { content: 'normal', backgroundColor: 'var(--error)' },
        '.cm-foldPlaceholder': {
            backgroundColor: 'var(--raised)',
            color: 'var(--ink)',
            border: 'none',
            padding: '0 6px',
        },

        '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--insert) 25%, transparent) !important' },
        '.cm-searchMatch-selected': {
            backgroundColor: 'color-mix(in srgb, var(--insert) 50%, transparent) !important',
        },
        '.cm-selectionMatch': { backgroundColor: 'color-mix(in srgb, var(--selection) 60%, transparent)' },
        '&.cm-focused .cm-matchingBracket': { backgroundColor: 'var(--selection)', outline: 'none' },
        '&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'color-mix(in srgb, var(--error) 45%, transparent)' },

        '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--ink)', border: 'none' },
        '.cm-panels.cm-panels-bottom': { borderTop: 'none' },
        '.cm-panel.cm-search, .cm-panel.cm-gotoLine, .cm-dialog': {
            padding: '10px 14px',
            fontFamily: 'var(--ui-font)',
            fontSize: '14px',
        },
        '.cm-panel.cm-search label': { fontSize: '13px' },
        '.cm-textfield': {
            backgroundColor: 'var(--page)',
            border: '1px solid var(--border)',
            borderRadius: '4px',
            padding: '4px 8px',
            fontFamily: 'var(--code-font)',
        },
        '.cm-button': {
            backgroundImage: 'none',
            backgroundColor: 'var(--raised)',
            border: 'none',
            borderRadius: '4px',
            padding: '4px 10px',
            '&:hover': { backgroundColor: 'var(--border)' },
            '&:active': { backgroundImage: 'none' },
        },

        '.cm-panel.cm-panel-lint ul': { fontFamily: 'var(--ui-font)' },
        '.cm-panel.cm-panel-lint ul [aria-selected]': { backgroundColor: 'var(--raised)' },
        '.cm-diagnostic': { padding: '6px 10px', fontFamily: 'var(--ui-font)' },
        '.cm-diagnostic-error': { borderLeft: '3px solid var(--error)' },
        '.cm-trailingSpace': { backgroundColor: 'color-mix(in srgb, var(--error) 25%, transparent)' },

        '.cm-tooltip': {
            backgroundColor: 'var(--panel)',
            border: '1px solid var(--border)',
            borderRadius: '6px',
            overflow: 'hidden',
        },
        '.cm-tooltip.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--code-font)' },
        '.cm-tooltip.cm-tooltip-autocomplete > ul > li': { padding: '3px 10px 3px 4px' },
        '.cm-tooltip-autocomplete ul li[aria-selected]': {
            backgroundColor: 'var(--selection)',
            color: 'var(--ink)',
        },
        '.cm-type-info': {
            maxWidth: '640px',
            maxHeight: '300px',
            overflow: 'auto',
            padding: '6px 10px',
            whiteSpace: 'pre-wrap',
            '& code': { fontFamily: 'var(--code-font)' },
            '& strong': { color: 'var(--mode)' },
            '& p': { marginTop: '6px', fontFamily: 'var(--ui-font)', color: 'var(--muted)' },
        },
        '.cm-jump-label': {
            position: 'absolute',
            zIndex: '1',
            padding: '0 2px',
            borderRadius: '3px',
            backgroundColor: 'var(--insert)',
            color: 'var(--page)',
            fontWeight: '600',
        },
        '.cm-todo': { color: 'var(--insert)', fontWeight: '600' },
        '.cm-swatch': {
            display: 'inline-block',
            width: '0.8em',
            height: '0.8em',
            marginRight: '0.3em',
            border: '1px solid var(--border)',
            borderRadius: '2px',
            verticalAlign: 'middle',
        },
        '.cm-completionMatchedText': { textDecoration: 'none', color: 'var(--mode)' },
    },
    { dark: true },
)

const syntax = HighlightStyle.define([
    { tag: [t.keyword, t.modifier, t.self, t.null, t.bool], color: 'var(--keyword)' },
    { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--string)' },
    { tag: t.number, color: 'var(--number)' },
    { tag: [t.typeName, t.className, t.namespace], color: 'var(--type)' },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--function)' },
    { tag: t.propertyName, color: 'var(--property)' },
    { tag: [t.operator, t.punctuation, t.bracket], color: 'var(--operator)' },
    { tag: t.tagName, color: 'var(--keyword)' },
    { tag: t.attributeName, color: 'var(--property)' },
    { tag: t.heading, color: 'var(--function)', fontWeight: '600' },
    { tag: t.strong, fontWeight: '600' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: [t.link, t.url], color: 'var(--type)', textDecoration: 'underline' },
    { tag: t.monospace, color: 'var(--string)' },
    { tag: t.comment, color: 'var(--comment)', fontStyle: 'italic' },
    { tag: t.invalid, color: 'var(--error)' },
])

/** Uses the CSS variables that themes/index.ts sets, so changing the theme needs no editor change. */
export const editorTheme = [chrome, syntaxHighlighting(syntax)]
