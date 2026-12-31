// Pre-start cleanup: remove known stale paths Muse cannot delete via the
// GitHub API in one batch. Idempotent. Never commits or pushes: if tracked
// files were removed, prints the exact commands for Jigar to run once.
import { existsSync, rmSync } from 'node:fs'
import { execSync } from 'node:child_process'

const stale = ['spikes/ultra-editor/v1', 'spikes/ts-editor', 'spikes/UltimateEditor/main.js', 'spikes/UltimateEditor/style.css', 'spikes/UltimateEditor/web-tree-sitter.js', 'spikes/UltimateEditor/web-tree-sitter.wasm.b64.js', 'spikes/UltimateEditor/tree-sitter-javascript.wasm.b64.js']
const removed = []
for (const path of stale) {
    if (existsSync(path)) {
        rmSync(path, { recursive: true, force: true })
        console.log(`cleanup: removed ${path}`)
        removed.push(path)
    }
}
if (!removed.length) {
    console.log('cleanup: clean')
} else {
    let tracked = ''
    try {
        tracked = execSync(`git ls-files -- ${removed.join(' ')}`, { encoding: 'utf8' }).trim()
    } catch {}
    if (tracked) {
        console.log('')
        console.log('cleanup: those paths are still tracked in git. Commit the removal once:')
        console.log(`  git add -u ${removed.join(' ')}`)
        console.log('  git commit -m "Remove stale spike folders"')
        console.log('  git push')
    }
}
