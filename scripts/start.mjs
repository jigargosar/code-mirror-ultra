// One command to run the editor: pull, install, start Vite.
// Each step prints what it is doing, so the terminal never sits silent.
import { spawnSync } from 'node:child_process'

const steps = [
    ['Pulling latest code from GitHub', 'git pull'],
    ['Installing dependencies with pnpm', 'pnpm install'],
    ['Starting Vite dev server', 'pnpm exec vite --open'],
]

console.log('')
console.log('code-mirror-power')
console.log('=================')

for (const [index, [label, command]] of steps.entries()) {
    console.log('')
    console.log(`[${index + 1}/${steps.length}] ${label}`)
    console.log(`$ ${command}`)
    if (index === steps.length - 1) {
        console.log('Editor: http://localhost:5199')
        console.log('Stop with Ctrl+C')
        console.log('')
    }
    const started = Date.now()
    const result = spawnSync(command, { shell: true, stdio: 'inherit' })
    if (result.status !== 0) {
        console.log('')
        console.log(`FAILED at step ${index + 1}: ${label}`)
        console.log('Nothing after this step was run. Fix the error above, then run: pnpm start')
        process.exit(result.status ?? 1)
    }
    if (index < steps.length - 1) {
        console.log(`Done in ${((Date.now() - started) / 1000).toFixed(1)}s`)
    }
}
