// Scrolls through the 50,000-line sample while editing it, and reports the timings.
import { buffer } from "./buffer.js";
import { clampCursor } from "./cursor.js";
import { view, scrollTo, LINE_HEIGHT } from "./view.js";
import { openSample } from "./files.js";
import { showToast } from "./toast.js";

const STEPS = 120;
const nextFrame = () => new Promise(requestAnimationFrame);

export async function runBenchmark() {
  showToast("Running 50,000-line scroll + edit benchmark...", 0);
  const start = performance.now();
  openSample();
  const openMs = performance.now() - start;

  const times = [];
  for (let step = 0; step < STEPS; step++) {
    await nextFrame();
    const t0 = performance.now();
    buffer.row = Math.floor((step / STEPS) * (buffer.lines.length - 1));
    buffer.lines[buffer.row] = `  // Mutated during stress frame #${step} at row ${buffer.row + 1}`;
    clampCursor();
    scrollTo(buffer.row * LINE_HEIGHT);
    times.push(performance.now() - t0);
  }

  openSample();
  const average = times.reduce((a, b) => a + b, 0) / times.length;
  showToast(
    `50,000-Line Benchmark Complete\n` +
    `• Procedural 50k generation: ${openMs.toFixed(2)} ms\n` +
    `• Avg state+scroll step (${STEPS} frames): ${average.toFixed(3)} ms\n` +
    `• Peak frame step: ${Math.max(...times).toFixed(3)} ms\n` +
    `• Live render draw time: ${view.drawMs.toFixed(2)} ms/frame`,
    7000,
  );
}
