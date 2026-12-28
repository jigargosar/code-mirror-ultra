const defaults = {
    fonts: 'hyperlegible' as 'hyperlegible' | 'instrument',
    fontSize: 15,
    vim: true,
    wrap: false,
    relativeNumbers: false,
}

const key = 'settings'

/** Preferences that survive a restart. Call `saveSettings` after changing one. */
export const settings: typeof defaults = { ...defaults, ...JSON.parse(localStorage.getItem(key) ?? '{}') }

export const saveSettings = () => localStorage.setItem(key, JSON.stringify(settings))
export const defaultFontSize = defaults.fontSize
