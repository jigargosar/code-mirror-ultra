// Opening text into the editor.
import { setLines } from "./buffer.js";
import { setMode, clearJumps } from "./cursor.js";
import { clearSearch } from "./search.js";
import { scrollTo } from "./view.js";
import { generateSample } from "./sample.js";

export function openLines(lines, name) {
  setLines(lines, name);
  clearJumps();
  clearSearch();
  setMode("NORMAL");
  scrollTo(0, 0);
}

export async function openFile(file) {
  if (file) openLines((await file.text()).split(/\r?\n/), file.name);
}

export const openSample = () => openLines(generateSample(), "synthetic_50k.ts");
