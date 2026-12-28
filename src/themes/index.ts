import { petrol } from './petrol'
import { oneDark } from './one-dark'
import { dracula } from './dracula'
import { nord } from './nord'
import { tokyoNight } from './tokyo-night'
import { catppuccinMocha } from './catppuccin-mocha'
import type { Theme } from './theme'

/** To add a theme, add its file here. The palette lists them in this order. */
export const themes: Theme[] = [petrol, oneDark, dracula, nord, tokyoNight, catppuccinMocha]

/** Shows a theme right away, without remembering it. */
export function showTheme(name: string) {
    // A theme that was remembered may have been removed since.
    const theme = themes.find((theme) => theme.name === name) ?? themes[0]
    for (const [key, color] of Object.entries(theme.colors)) {
        document.documentElement.style.setProperty(`--${key}`, color)
    }
}
