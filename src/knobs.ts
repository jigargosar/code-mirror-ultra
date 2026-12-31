// AB knobs: one small switch per feature. A is normal, B is the testing
// variant. Knobs stay in releases, hidden by obscurity in the palette,
// so any version can be tested by flipping a switch instead of waiting.
// Knobs reset to A on reload; testing state never becomes permanent.
export type KnobValue = 'A' | 'B'

export interface Knob {
    label: string
    a: string
    b: string
    value: KnobValue
}

export const knobs: Record<'celebrationsSpeed', Knob> = {
    celebrationsSpeed: { label: 'Celebrations speed', a: 'normal', b: 'fast', value: 'A' },
}

const listeners = new Set<() => void>()

export function flipKnob(knob: Knob) {
    knob.value = knob.value === 'A' ? 'B' : 'A'
    for (const listener of listeners) listener()
}

export const anyKnobOnB = () => Object.values(knobs).some((knob) => knob.value === 'B')

export function onKnobsChange(listener: () => void) {
    listeners.add(listener)
}
