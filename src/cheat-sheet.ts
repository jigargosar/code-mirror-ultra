import { element } from './layout'
import { leaderShortcuts, type LeaderMenu } from './leader'

const vimShortcuts: [string, string][] = [
    ['i / a', 'Insert before / after cursor'],
    ['o / O', 'New line below / above'],
    ['Esc', 'Back to Normal mode'],
    ['v / V', 'Select characters / lines'],
    ['w / b', 'Next / previous word'],
    ['0 / $', 'Start / end of line'],
    ['gg / G', 'Top / bottom of file'],
    ['dd / yy / p', 'Cut / copy / paste line'],
    ['ciw', 'Change word'],
    ['u / Ctrl+R', 'Undo / redo'],
    ['/ then n / N', 'Search, next / previous'],
    [':s/old/new/g', 'Replace in line'],
    ['jk', 'Leave Insert mode'],
    ['gd / gr / K', 'Definition / references / type'],
    ['Ctrl+O / Ctrl+I', 'Back / forward'],
    ['[d / ]d', 'Previous / next problem'],
    ['saiw)', 'Surround word with ()'],
    ['sd)', 'Delete surrounding ()'],
    [`sr)'`, `Replace () with ''`],
    [':w / :e name / :bd', 'Save / open or create / close file'],
    ['"+y / "+p', 'Copy / paste with the clipboard'],
]

const editorShortcuts: [string, string][] = [
    ['Ctrl+Z / Ctrl+Y', 'Undo / redo'],
    ['Ctrl+F', 'Find and replace'],
    ['Ctrl+Space', 'Autocomplete'],
    ['Ctrl+/', 'Toggle comment'],
    ['Alt+Up / Down', 'Move line'],
    ['Alt+Click', 'Add a cursor'],
    ['Ctrl+D', 'Add next match'],
    ['F8', 'Next problem'],
    ['Tab / Shift+Tab', 'Indent / outdent'],
]

const anywhereShortcuts: [string, string][] = [
    ['Ctrl+P', 'Open file'],
    ['Ctrl+Shift+P', 'All commands'],
    ['Ctrl+Shift+F', 'Search all files'],
    ['Ctrl+S', 'Save'],
    ['F12 / Shift+F12', 'Definition / references'],
    ['F2', 'Rename symbol'],
]

export function renderCheatSheet(menu: LeaderMenu) {
    const sections: [string, [string, string][]][] = [
        ['Space menu', leaderShortcuts(menu)],
        ['Vim', vimShortcuts],
        ['Everywhere', anywhereShortcuts],
        ['Editor, with Vim off', editorShortcuts],
    ]
    element('cheat-columns').replaceChildren(
        ...sections.map(([title, rows]) => {
            const section = document.createElement('section')
            const heading = document.createElement('h3')
            heading.className = 'mb-2 font-semibold'
            heading.textContent = title
            const list = document.createElement('dl')
            list.className = 'grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm'
            for (const [keys, label] of rows) {
                const term = document.createElement('dt')
                const kbd = document.createElement('kbd')
                kbd.textContent = keys
                term.append(kbd)
                const description = document.createElement('dd')
                description.className = 'text-muted'
                description.textContent = label
                list.append(term, description)
            }
            section.append(heading, list)
            return section
        }),
    )
}
