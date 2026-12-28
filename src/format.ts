import type { EditorView } from 'codemirror'

const parsers: Record<string, string> = {
    TypeScript: 'typescript',
    TSX: 'typescript',
    JavaScript: 'babel',
    JSX: 'babel',
    JSON: 'json',
    CSS: 'css',
    SCSS: 'scss',
    LESS: 'less',
    HTML: 'html',
    Vue: 'vue',
    Markdown: 'markdown',
    YAML: 'yaml',
}

/** Formats the document with Prettier. Returns a message when it could not. */
export async function formatDocument(view: EditorView, language: string): Promise<string | undefined> {
    const parser = parsers[language]
    if (!parser) return `No formatter for ${language}`

    const [{ formatWithCursor }, ...plugins] = await Promise.all([
        import('prettier/standalone'),
        import('prettier/plugins/babel'),
        import('prettier/plugins/estree'),
        import('prettier/plugins/html'),
        import('prettier/plugins/markdown'),
        import('prettier/plugins/postcss'),
        import('prettier/plugins/typescript'),
        import('prettier/plugins/yaml'),
    ])

    const { doc, selection } = view.state
    const before = doc.toString()
    let result
    try {
        result = await formatWithCursor(before, {
            parser,
            plugins: plugins as object[] as import('prettier').Plugin[],
            cursorOffset: selection.main.head,
            tabWidth: 4,
            singleQuote: true,
            semi: false,
            trailingComma: 'all',
            printWidth: 120,
        })
    } catch (error) {
        // Prettier cannot format code that does not parse. The user has to fix that first.
        if (error instanceof SyntaxError || (error as Error).name === 'SyntaxError')
            return 'Fix the syntax error, then format again'
        throw error
    }
    if (view.state.doc !== doc) return 'The text changed while formatting, so nothing was formatted'

    const after = result.formatted
    if (after === before) return 'Already formatted'
    // Replace only the part that differs, so folds and scroll position outside it survive.
    let from = 0
    while (from < before.length && before[from] === after[from]) from++
    let end = 0
    while (end < Math.min(before.length, after.length) - from && before.at(-1 - end) === after.at(-1 - end)) end++
    view.dispatch({
        changes: { from, to: before.length - end, insert: after.slice(from, after.length - end) },
        selection: { anchor: Math.max(0, Math.min(result.cursorOffset, after.length)) },
        scrollIntoView: true,
        userEvent: 'format',
    })
    return 'Formatted'
}
