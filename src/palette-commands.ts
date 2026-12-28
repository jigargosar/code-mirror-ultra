import { foldAll, unfoldAll } from '@codemirror/language'
import type { EditorView } from '@codemirror/view'
import { fontSets, showFonts, toggleRelativeNumbers, toggleWrap, type FontSet } from './appearance'
import { languageName, languageNames, setLanguage } from './language'
import type { PaletteEntry } from './palette'
import { saveSettings, settings } from './settings'
import { showTheme, themes } from './themes'
import { toggleVim } from './vim-mode'

const fontSizes = [11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28]
const onOff = (on: boolean) => (on ? 'On' : 'Off')

// Add less frequent commands here. An entry with `items` opens a menu inside the palette.
export function createPaletteEntries(view: EditorView, openCheatSheet: () => void): PaletteEntry[] {
    function applyFonts(fonts?: FontSet, size?: number) {
        showFonts(fonts, size)
        view.requestMeasure()
    }

    return [
        {
            label: 'Theme',
            items: () =>
                themes.map(({ name }) => ({
                    label: name,
                    current: name === settings.theme,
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
            items: () =>
                (Object.keys(fontSets) as FontSet[]).map((fonts) => ({
                    label: fontSets[fonts],
                    current: fonts === settings.fonts,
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
            items: () =>
                fontSizes.map((size) => ({
                    label: String(size),
                    current: size === settings.fontSize,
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
        {
            label: 'Language',
            items: () =>
                languageNames.map((name) => ({
                    label: name,
                    current: name === languageName(),
                    run: () => setLanguage(view, name),
                })),
        },
        { label: 'Line wrap', hint: onOff(settings.wrap), run: () => toggleWrap(view) },
        {
            label: 'Relative line numbers',
            hint: onOff(settings.relativeNumbers),
            run: () => toggleRelativeNumbers(view),
        },
        { label: 'Vim keys', hint: onOff(settings.vim), run: () => toggleVim(view) },
        { label: 'Fold all', hint: 'Space z m', run: () => foldAll(view) },
        { label: 'Unfold all', hint: 'Space z r', run: () => unfoldAll(view) },
        { label: 'Shortcuts', hint: 'Space ?', run: openCheatSheet },
    ]
}
