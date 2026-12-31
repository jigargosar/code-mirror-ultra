import { execSync, spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const run = (label, cmd, cwd) => { console.log(`\n[${label}] ${cmd}`); execSync(cmd, { stdio: "inherit", cwd }); };
run("1/5 pull", "git pull");
run("2/5 cleanup", "node scripts/cleanup.mjs");

// Real .wasm files so Chrome's WASM code cache works: it only caches
// modules loaded via compileStreaming/instantiateStreaming from a URL.
// (IndexedDB cannot store WebAssembly.Module in Chrome — proven on
// Jigar's desktop 2026-12-31: DataCloneError.) Binaries are generated
// locally from the committed base64 sources and gitignored; the push
// route is text-only, so binaries never enter git.
console.log("\n[3/5 wasm] decoding base64 sources -> spikes/UltimateEditor/public/wasm/");
const wasmDir = resolve("spikes/UltimateEditor/public/wasm");
mkdirSync(wasmDir, { recursive: true });
const wasmFiles = [
  ["spikes/UltimateEditor/src/web-tree-sitter.wasm.b64.js", "WEB_TREE_SITTER_WASM_B64", "web-tree-sitter.wasm"],
  ["spikes/UltimateEditor/src/tree-sitter-javascript.wasm.b64.js", "JS_GRAMMAR_WASM_B64", "tree-sitter-javascript.wasm"],
];
for (const [src, exportName, outName] of wasmFiles) {
  try {
    const mod = await import(pathToFileURL(resolve(src)).href);
    const bytes = Buffer.from(mod[exportName], "base64");
    const magic = bytes.subarray(0, 4);
    if (!(magic[0] === 0x00 && magic[1] === 0x61 && magic[2] === 0x73 && magic[3] === 0x6d)) {
      throw new Error(`bad WASM magic bytes in ${src}: ${[...magic].map(b => b.toString(16)).join(" ")}`);
    }
    writeFileSync(resolve(wasmDir, outName), bytes);
    console.log(`  ${outName}: ${bytes.length.toLocaleString()} bytes, magic ok`);
  } catch (e) {
    console.error(`\n[3/5 wasm] FAILED for ${outName}: ${e.stack || e}`);
    console.error("Editor would fall back to slow base64 compile. Fix the source above and rerun: pnpm ultimate");
    process.exit(1);
  }
}

run("4/5 install", "pnpm install", "spikes/UltimateEditor");
console.log("\n[5/5 dev] http://localhost:8123/?lines=50000");
spawn("pnpm", ["dev"], { stdio: "inherit", cwd: "spikes/UltimateEditor", shell: true });
