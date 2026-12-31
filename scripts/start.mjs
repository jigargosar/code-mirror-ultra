// One command to run the editor: pull, install, start Vite.
// Each step prints what it is doing, so the terminal never sits silent.
//
// Guardrails:
// - Wrong branch: warn and stop. Starting would run the wrong code.
// - Pull fails with no merge conflict (offline, GitHub unreachable): warn
//   and continue with the local code.
// - Pull leaves a merge conflict: stop. The code is not in a runnable state.
// - Install or Vite fails: stop, naming the step.
import { execSync, spawnSync } from 'node:child_process'

function run(label, command, step) {
    console.log('')
    console.log(`[${step}/3] ${label}`)
    console.log(`$ ${command}`)
    const started = Date.now()
    const result = spawnSync(command, { shell: true, stdio: 'inherit' })
    return { ok: result.status === 0, seconds: ((Date.now() - started) / 1000).toFixed(1) }
}

function stop(message) {
    console.log('')
    console.log(message)
    process.exit(1)
}

console.log('')
console.log('code-mirror-power')
console.log('=================')

let branch = ''
try {
    branch = execSync('git branch --show-current', { encoding: 'utf8' }).trim()
} catch {
    stop('FAILED: this folder is not a git repository. Run pnpm start from the project folder.')
}
if (branch !== 'main') {
    stop(`FAILED: you are on branch "${branch || '(detached)'}", not main. Switch with: git switch main`)
}
console.log('Branch: main')

const pull = run('Pulling latest code from GitHub', 'git pull', 1)
if (!pull.ok) {
    const conflicts = execSync('git diff --name-only --diff-filter=U', { encoding: 'utf8' }).trim()
    if (conflicts) {
        stop(`FAILED: pull left merge conflicts in:\n${conflicts}\nResolve them, then run: pnpm start`)
    }
    console.log('')
    console.log('WARNING: pull failed (offline or GitHub unreachable).')
    console.log('Continuing with the local code, which may not be the latest.')
} else {
    console.log(`Done in ${pull.seconds}s`)
}

const install = run('Installing dependencies with pnpm', 'pnpm install', 2)
if (!install.ok) stop('FAILED at step 2: installing dependencies. Fix the error above, then run: pnpm start')
console.log(`Done in ${install.seconds}s`)

console.log('')
console.log('[3/3] Starting Vite dev server')
console.log('$ pnpm exec vite --open')
console.log('Editor: http://localhost:5199')
console.log('Stop with Ctrl+C')
console.log('')
const vite = spawnSync('pnpm exec vite --open', { shell: true, stdio: 'inherit' })
if (vite.status !== 0) {
    stop('FAILED at step 3: Vite did not start. If port 5199 is busy, stop the old server with Ctrl+C, then run: pnpm start')
}
