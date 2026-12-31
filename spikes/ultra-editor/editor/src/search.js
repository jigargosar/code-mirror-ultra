// Case-insensitive search over the whole buffer.
import { buffer, onEdit } from "./buffer.js";
import { jumpTo } from "./cursor.js";

export const search = { query: "", matches: [], active: -1 };

export function clearSearch() {
  Object.assign(search, { query: "", matches: [], active: -1 });
}

function findMatches() {
  search.matches = [];
  search.active = -1;
  const needle = search.query.toLowerCase();
  if (!needle) return;
  buffer.lines.forEach((line, row) => {
    const hay = line.toLowerCase();
    for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + needle.length)) {
      search.matches.push({ row, startCol: i, endCol: i + needle.length });
    }
  });
}

function goTo(index) {
  search.active = index;
  const match = search.matches[index];
  jumpTo(match.row, match.startCol);
}

// Search, then jump to the first match at or after the cursor.
export function runSearch(query) {
  search.query = query;
  findMatches();
  if (search.matches.length === 0) return;
  const { row, col } = buffer;
  const next = search.matches.findIndex((m) => m.row > row || (m.row === row && m.startCol >= col));
  goTo(Math.max(0, next));
}

export function stepSearch(dir) {
  const count = search.matches.length;
  if (count > 0) goTo((search.active + dir + count) % count);
}

onEdit(() => {
  if (search.query) findMatches();
});
