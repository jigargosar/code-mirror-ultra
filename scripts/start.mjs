// One command to run the editor: pull, install, start Vite.
// Each step prints what it is doing, so the terminal never sits silent.
// While Vite runs, new commits on GitHub are pulled automatically every
// 15 seconds and Vite reloads the page. Local changes are never touched:
// a dirty tree or a non-fast-forward pull warns once and keeps serving.
//
// Guardrails:
// - Wrong branch: warn and stop. Starting would run the wrong code.
// - Pull fails with no merge conflict (offline, GitHub unreachable): warn
//   and continue with the local code.
// - Pull leaves a merge conflict: stop. The code is not in a runnable state.
// - Install or Vite fails: stop, naming the step.
import { execSync, spawn, spawnSync } from 'node:child_process'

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

const git = (command) => execSync(`git ${command}`, { encoding: 'utf8' }).trim()

console.log('')
console.log('code-mirror-power')
console.log('=================')

let branch = ''
try {
    branch = git('branch --show-current')
} catch {
    stop('FAILED: this folder is not a git repository. Run pnpm start from the project folder.')
}
if (branch !== 'main') {
    stop(`FAILED: you are on branch "${branch || '(detached)'}", not main. Switch with: git switch main`)
}
console.log('Branch: main')

const pull = run('Pulling latest code from GitHub', 'git pull', 1)
if (!pull.ok) {
    const conflicts = git('diff --name-only --diff-filter=U')
    if (conflicts) {
        stop(`FAILED: pull left merge conflicts in:\n${conflicts}\nResolve them, then run: pnpm start`)
    }
    console.log('')
    console.log('WARNING: pull failed (offline or GitHub unreachable).')
    console.log('Continuing with the local code, which may not be the latest.')
} else {
    console.log(`Done in ${pull.seconds}s`)
}

spawnSync('node scripts/cleanup.mjs', { shell: true, stdio: 'inherit' })

const install = run('Installing dependencies with pnpm', 'pnpm install', 2)
if (!install.ok) stop('FAILED at step 2: installing dependencies. Fix the error above, then run: pnpm start')
console.log(`Done in ${install.seconds}s`)

console.log('')
console.log('[3/3] Starting Vite dev server')
console.log('$ pnpm exec vite --open')
console.log('Editor: http://localhost:5199')
console.log('New commits on GitHub pull in automatically. Stop with Ctrl+C')
console.log('')
const vite = spawn('pnpm exec vite --open', { shell: true, stdio: 'inherit' })

let warned = ''
function warnOnce(key, message) {
    if (warned === key) return
    warned = key
    console.log('')
    console.log(message)
}

// Every 15 seconds: fetch quietly, pull only a clean fast-forward.
const watcher = setInterval(() => {
    try {
        execSync('git fetch --quiet', { stdio: 'ignore' })
        const head = git('rev-parse HEAD')
        const remote = git('rev-parse origin/main')
        if (head === remote) return
        if (git('status --porcelain')) {
            warnOnce(remote, 'Auto-pull paused: you have uncommitted local changes. Commit or stash them and the next push will pull in.')
            return
        }
        const before = git('log -1 --oneline')
        const result = spawnSync('git pull --ff-only', { shell: true, encoding: 'utf8' })
        if (result.status !== 0) {
            warnOnce(remote, 'Auto-pull failed: not a fast-forward. Run git pull yourself to see why. Serving local code meanwhile.')
            return
        }
        warned = ''
        console.log('')
        console.log(`Pulled ${git('log -1 --oneline')} (was ${before.split(' ')[0]}). Vite is reloading the page.`)
        const changed = git(`diff --name-only ${head} HEAD`)
        if (changed.split('\n').includes('package.json')) {
            console.log('package.json changed, running pnpm install...')
            const again = spawnSync('pnpm install', { shell: true, stdio: 'inherit' })
            console.log(again.status === 0 ? 'Install done.' : 'WARNING: pnpm install failed. See above.')
        }
    } catch {
        // Offline or fetch failed: stay silent, try again in 15 seconds.
    }
}, 15_000)

vite.on('exit', (status) => {
    clearInterval(watcher)
    if (status !== 0 && status !== null) {
        stop('FAILED at step 3: Vite did not start. If port 5199 is busy, stop the old server with Ctrl+C, then run: pnpm start')
    }
    process.exit(0)
})
