import { deleteTrailingWhitespace } from '@codemirror/commands'
import { foldAll, unfoldAll } from '@codemirror/language'
import type { EditorView } from '@codemirror/view'
import { fontSets, showFonts, toggleRelativeNumbers, toggleWrap, type FontSet } from './appearance'
import { effectNames, playEffect } from './celebrate'
import type { App } from './commands'
import { flipKnob, knobs } from './knobs'
import type { PaletteEntry } from './palette'
import { saveSettings, settings } from './settings'
import { changeCase, sortLines } from './text-commands'
import { showTheme, themes } from './themes'
import { toggleVim } from './vim-mode'

const fontSizes = [11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28]
const onOff = (on: boolean) => (on ? 'On' : 'Off')

// Add less frequent commands here. An entry with `items` opens a menu inside the palette.
export function createPaletteEntries(view: EditorView, { pickers, code, ...app }: App): PaletteEntry[] {
    function applyFonts(fonts?: FontSet, size?: number) {
        showFonts(fonts, size)
        view.requestMeasure()
    }

    return [
        pickers.openFile,
        pickers.newFile,
        pickers.renameFile,
        pickers.deleteFile,
        { label: 'Save', hint: 'Ctrl+S', run: app.save },
        { label: 'Close file', hint: 'Space x', run: app.close },
        pickers.searchText,
        { label: 'Outline', hint: 'Space i', run: () => app.openPalette(pickers.outline) },
        { label: 'Rename symbol', hint: 'F2', run: code.renameSymbol },
        { label: 'Format', hint: 'Space f', run: app.format },
        { label: 'Sort lines', run: () => sortLines(view) },
        { label: 'Upper case', run: () => changeCase(view, (text) => text.toUpperCase()) },
        { label: 'Lower case', run: () => changeCase(view, (text) => text.toLowerCase()) },
        { label: 'Remove trailing spaces', run: () => deleteTrailingWhitespace(view) },
        {
            label: 'Theme',
            hint: settings.theme,
            items: () =>
                themes.map(({ name }) => ({
                    label: name,
                    current: name === settings.theme,
                    keepOpen: true,
                    preview() {
                        showTheme(name)
                        return () => showTheme(settings.theme)
                    },
                    run() {
                        settings.theme = name
                        saveSettings()
                        showTheme(name)
                    },
                })),
        },
        {
            label: 'Fonts',
            hint: fontSets[settings.fonts],
            items: () =>
                (Object.keys(fontSets) as FontSet[]).map((fonts) => ({
                    label: fontSets[fonts],
                    current: fonts === settings.fonts,
                    keepOpen: true,
                    preview() {
                        applyFonts(fonts)
                        return () => applyFonts()
                    },
                    run() {
                        settings.fonts = fonts
                        saveSettings()
                        applyFonts()
                    },
                })),
        },
        {
            label: 'Text size',
            hint: String(settings.fontSize),
            items: () =>
                fontSizes.map((size) => ({
                    label: String(size),
                    current: size === settings.fontSize,
                    keepOpen: true,
                    preview() {
                        applyFonts(undefined, size)
                        return () => applyFonts()
                    },
                    run() {
                        settings.fontSize = size
                        saveSettings()
                        applyFonts()
                    },
                })),
        },
        { label: 'Line wrap', hint: onOff(settings.wrap), keepOpen: true, run: () => toggleWrap(view) },
        {
            label: 'Relative line numbers',
            hint: onOff(settings.relativeNumbers),
            keepOpen: true,
            run: () => toggleRelativeNumbers(view),
        },
        { label: 'Vim keys', hint: onOff(settings.vim), keepOpen: true, run: () => toggleVim(view) },
        {
            label: 'Celebrations',
            hint: onOff(settings.celebrations),
            keepOpen: true,
            run() {
                settings.celebrations = !settings.celebrations
                saveSettings()
            },
        },
        {
            label: 'Reduce motion',
            hint: { system: 'Follow system', on: 'On', off: 'Off' }[settings.reduceMotion],
            items: () =>
                (
                    [
                        ['system', 'Follow system'],
                        ['on', 'On'],
                        ['off', 'Off'],
                    ] as const
                ).map(([value, label]) => ({
                    label,
                    current: settings.reduceMotion === value,
                    keepOpen: true,
                    run() {
                        settings.reduceMotion = value
                        saveSettings()
                    },
                })),
        },
        {
            label: 'Play an effect',
            items: () => effectNames.map((name) => ({ label: name, keepOpen: true, run: () => playEffect(name) })),
        },
        { label: 'Fold all', hint: 'Space z m', run: () => foldAll(view) },
        { label: 'Unfold all', hint: 'Space z r', run: () => unfoldAll(view) },
        {
            label: 'Knobs',
            items: () =>
                Object.values(knobs).map((knob) => ({
                    label: knob.label,
                    hint: knob.value === 'A' ? `A ${knob.a}` : `B ${knob.b}`,
                    keepOpen: true,
                    run: () => flipKnob(knob),
                })),
        },
        { label: 'Shortcuts', hint: 'Space ?', run: app.openCheatSheet },
    ]
}
