import { ensureSyntaxTree, language } from '@codemirror/language'
import { linter, type Diagnostic } from '@codemirror/lint'

const maxProblems = 100

/** Marks places where the language parser could not understand the text. */
export const syntaxErrors = linter(
    ({ state }) => {
        const problems: Diagnostic[] = []
        ensureSyntaxTree(state, state.doc.length, 200)?.iterate({
            enter(node) {
                if (problems.length >= maxProblems) return false
                if (!node.type.isError) return
                const line = state.doc.lineAt(node.from)
                // Many error nodes are empty, so widen them to one visible character.
                const from = node.from === line.to && node.from > line.from ? node.from - 1 : node.from
                const to = Math.min(state.doc.length, Math.max(node.to, from + 1))
                problems.push({ from, to, severity: 'error', message: 'Syntax error' })
            },
        })
        return problems
    },
    { delay: 400, needsRefresh: (update) => update.startState.facet(language) !== update.state.facet(language) },
)
