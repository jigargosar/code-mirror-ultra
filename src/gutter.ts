import { foldGutter } from '@codemirror/language'
import { lintGutter } from '@codemirror/lint'
import { highlightActiveLineGutter, lineNumbers } from '@codemirror/view'

function foldIcon(open: boolean) {
    const icon = document.createElement('span')
    icon.className = open ? 'cm-fold-icon' : 'cm-fold-icon cm-folded'
    icon.title = open ? 'Fold' : 'Unfold'
    icon.innerHTML = `<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${open ? 'M2.5 4.5 6 8l3.5-3.5' : 'M4.5 2.5 8 6l-3.5 3.5'}"/></svg>`
    return icon
}

/** Problem marks, then line numbers, then fold icons, from left to right. */
export const gutter = () => [
    lintGutter(),
    lineNumbers(),
    foldGutter({ markerDOM: foldIcon }),
    highlightActiveLineGutter(),
]
