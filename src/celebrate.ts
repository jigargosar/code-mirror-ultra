import { diagnosticCount } from '@codemirror/lint'
import { EditorView, type ViewUpdate } from '@codemirror/view'
import confetti from 'canvas-confetti'
import { knobs } from './knobs'
import { settings } from './settings'
import { notify } from './status-bar'

// A normal / B fast, flipped by the Celebrations speed knob in the palette.
const params = () =>
    knobs.celebrationsSpeed.value === 'B'
        ? { pauseMs: 300, breakMs: 30_000, typedMilestones: [5, 10, 20], lineMilestones: [5, 10, 20] }
        : {
              pauseMs: 2500,
              breakMs: 25 * 60_000,
              typedMilestones: [100, 500, 1000, 2500, 5000],
              lineMilestones: [50, 100, 250, 500, 1000, 2500, 5000],
          }

const themeColors = () => {
    const style = getComputedStyle(document.documentElement)
    return ['--normal', '--insert', '--visual', '--string', '--type'].map((name) => style.getPropertyValue(name).trim())
}

// No worker: an explicit effect must not fail silently in NW.js.
const fire = confetti.create(undefined, { resize: true, useWorker: false })

const throwParticles = (options: confetti.Options, manual = false) => {
    const reduceMotion =
        !manual &&
        (settings.reduceMotion === 'on' ||
            (settings.reduceMotion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches))
    if (reduceMotion) return
    fire({ colors: themeColors(), disableForReducedMotion: false, zIndex: 50, ...options })
}

/** Runs a step several times, for effects that last a while. */
function repeat(times: number, everyMs: number, step: () => void) {
    step()
    if (times > 1) setTimeout(() => repeat(times - 1, everyMs, step), everyMs)
}

function emoji(text: string, manual: boolean) {
    const scalar = 2.5
    throwParticles(
        {
            shapes: [confetti.shapeFromText({ text, scalar })],
            scalar,
            particleCount: 30,
            spread: 100,
            origin: { y: 0.7 },
        },
        manual,
    )
}

const effects = {
    confetti: (manual: boolean) => throwParticles({ particleCount: 140, spread: 90, origin: { y: 0.8 } }, manual),
    cannons(manual: boolean) {
        throwParticles({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.8 } }, manual)
        throwParticles({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.8 } }, manual)
    },
    fireworks: (manual: boolean) =>
        repeat(6, 300, () =>
            throwParticles(
                {
                    particleCount: 60,
                    spread: 360,
                    startVelocity: 25,
                    ticks: 70,
                    origin: { x: 0.15 + Math.random() * 0.7, y: 0.1 + Math.random() * 0.4 },
                },
                manual,
            ),
        ),
    stars: (manual: boolean) =>
        throwParticles(
            { shapes: ['star'], particleCount: 60, spread: 360, gravity: 0, decay: 0.94, ticks: 80 },
            manual,
        ),
    // Slow puffs that rise from the bottom and drift apart.
    gas: (manual: boolean) =>
        repeat(12, 150, () =>
            throwParticles(
                {
                    shapes: ['circle'],
                    particleCount: 6,
                    scalar: 4,
                    flat: true,
                    gravity: -0.15,
                    startVelocity: 12,
                    spread: 70,
                    drift: Math.random() - 0.5,
                    ticks: 160,
                    origin: { x: 0.3 + Math.random() * 0.4, y: 1 },
                },
                manual,
            ),
        ),
    snow: (manual: boolean) =>
        repeat(40, 100, () =>
            throwParticles(
                {
                    shapes: ['circle'],
                    particleCount: 2,
                    startVelocity: 0,
                    gravity: 0.4,
                    drift: Math.random() - 0.5,
                    ticks: 300,
                    origin: { x: Math.random(), y: -0.05 },
                },
                manual,
            ),
        ),
    rockets: (manual: boolean) => emoji('🚀', manual),
    party: (manual: boolean) => emoji('🎉', manual),
}

export type Effect = keyof typeof effects
export const effectNames = Object.keys(effects) as Effect[]
/** A manual effect always plays. Reduced motion only limits automatic celebrations. */
export const playEffect = (name: Effect) => effects[name](true)

const surprise = () => effects[effectNames[Math.floor(Math.random() * effectNames.length)]](false)

let typed = 0
let celebratedTyped = 0
let hadProblems = false
let lastBreak = Date.now()
let pause: number | undefined

const highest = (milestones: number[], value: number) => milestones.filter((step) => step <= value).at(-1) ?? 0

/** The one thing worth celebrating at this pause, if any. */
function findReason(view: EditorView, linesBefore: number): string | undefined {
    const { breakMs, typedMilestones, lineMilestones } = params()
    const repeatStep = typedMilestones.at(-1)!
    const typedStep = Math.max(
        highest(typedMilestones, typed),
        typed >= repeatStep ? Math.floor(typed / repeatStep) * repeatStep : 0,
    )
    const lineStep = highest(lineMilestones, view.state.doc.lines)
    const fixed = hadProblems && diagnosticCount(view.state) === 0
    const newTyped = typedStep > celebratedTyped
    const newLines = lineStep > highest(lineMilestones, linesBefore)
    if (fixed) hadProblems = false
    if (newTyped) celebratedTyped = typedStep

    if (Date.now() - lastBreak >= breakMs) {
        lastBreak = Date.now()
        return breakMs >= 60_000
            ? `${breakMs / 60_000} minutes of work. Good moment for a break`
            : 'Break reminder (knob B)'
    }
    if (fixed) return 'All problems fixed'
    if (newLines) return `This file passed ${lineStep} lines`
    if (newTyped) return `${typedStep} characters typed`
}

/** Watches the typing in a file, and celebrates at the next pause after a milestone. */
export function celebrations() {
    let linesBefore: number | undefined
    const listener = ({ view, docChanged, startState, transactions }: ViewUpdate) => {
        if (diagnosticCount(view.state) > 0) hadProblems = true
        if (!docChanged) return
        linesBefore ??= startState.doc.lines
        for (const transaction of transactions) {
            if (!transaction.isUserEvent('input.type')) continue
            transaction.changes.iterChanges((_fromA, _toA, _fromB, _toB, inserted) => void (typed += inserted.length))
        }
        clearTimeout(pause)
        pause = window.setTimeout(() => {
            // Another file is shown now, so its lines and problems say nothing about this one.
            if (!view.state.facet(EditorView.updateListener).includes(listener)) return
            const reason = findReason(view, linesBefore ?? 0)
            linesBefore = Math.max(linesBefore ?? 0, view.state.doc.lines)
            if (!reason || !settings.celebrations) return
            notify(reason)
            surprise()
        }, params().pauseMs)
    }
    return EditorView.updateListener.of(listener)
}
