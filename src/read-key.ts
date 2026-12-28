let reading = false

/** True while the next key belongs to a command that asked for it. */
export const isReadingKey = () => reading

/** Takes the next key press away from the editor. Gives undefined when it is Escape or a click. */
export function readKey(): Promise<string | undefined> {
    reading = true
    return new Promise((resolve) => {
        const listeners = new AbortController()
        const options = { capture: true, signal: listeners.signal }

        function finish(key?: string) {
            listeners.abort()
            reading = false
            resolve(key)
        }

        window.addEventListener(
            'keydown',
            (event) => {
                if (['Shift', 'Control', 'Alt', 'AltGraph', 'Meta'].includes(event.key)) return
                event.preventDefault()
                event.stopImmediatePropagation()
                finish(event.key.length === 1 ? event.key : undefined)
            },
            options,
        )
        window.addEventListener('pointerdown', () => finish(), options)
    })
}
