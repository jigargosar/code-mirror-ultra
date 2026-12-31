import { execSync, spawn } from "node:child_process";
const run = (label, cmd, cwd) => { console.log(`\n[${label}] ${cmd}`); execSync(cmd, { stdio: "inherit", cwd }); };
run("1/4 pull", "git pull");
run("2/4 cleanup", "node scripts/cleanup.mjs");
run("3/4 install", "pnpm install", "spikes/UltimateEditor");
console.log("\n[4/4 dev] http://localhost:8123/?lines=50000");
spawn("pnpm", ["dev"], { stdio: "inherit", cwd: "spikes/UltimateEditor", shell: true });
