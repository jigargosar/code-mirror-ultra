const defaults = {
    theme: 'Petrol',
    fonts: 'hyperlegible' as 'hyperlegible' | 'instrument',
    fontSize: 15,
    vim: true,
    wrap: false,
    relativeNumbers: false,
    celebrations: true,
    reduceMotion: 'system' as 'system' | 'on' | 'off',
    /** Names of the last commands run from the palette, newest first. */
    recentCommands: [] as string[],
}

const key = 'settings'

/** Preferences that survive a restart. Call `saveSettings` after changing one. */
export const settings: typeof defaults = { ...defaults, ...JSON.parse(localStorage.getItem(key) ?? '{}') }

export const saveSettings = () => localStorage.setItem(key, JSON.stringify(settings))
