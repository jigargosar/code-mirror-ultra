(() => {
  const canvas = document.getElementById("editor-canvas");
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  const wrap = document.getElementById("editor-wrap");
  const imeProxy = document.getElementById("ime-proxy");
  const track = document.getElementById("scrollbar-track");
  const thumb = document.getElementById("scrollbar-thumb");
  const modeBadge = document.getElementById("mode-badge");
  const cmdDisplay = document.getElementById("cmd-display");
  const fileLabel = document.getElementById("file-label");
  const posStat = document.getElementById("pos-stat");
  const searchStat = document.getElementById("search-stat");
  const fpsStat = document.getElementById("fps-stat");
  const fileInput = document.getElementById("file-input");
  const regenBtn = document.getElementById("regen-btn");
  const benchBtn = document.getElementById("bench-btn");
  const toast = document.getElementById("toast");

  const FONT_SIZE = 14;
  const LINE_HEIGHT = 20;
  const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  const GUTTER_WIDTH = 68;
  const PADDING_LEFT = 12;

  let charWidth = 8.4;
  let width = 0;
  let height = 0;
  let dpr = window.devicePixelRatio || 1;

  // --- CORE EDITOR STATE ---
  let lines = [];
  let currentFileName = "synthetic_50k.ts";
  let mode = "NORMAL"; // "NORMAL" | "INSERT" | "VISUAL" | "VISUAL_LINE" | "COMMAND" | "SEARCH"
  let row = 0;
  let col = 0;
  let scrollTop = 0;
  let scrollLeft = 0;

  // Selection state
  let selAnchor = null; // { row, col }

  // Command / Search / Count state
  let countPrefix = "";
  let pendingKey = "";
  let cmdBuffer = "";
  let searchQuery = "";
  let searchMatches = []; // Array<{ row, startCol, endCol }>
  let activeMatchIdx = -1;

  // Yank register
  let yankRegister = "";
  let yankIsLinewise = false;

  // Decoupled Intra-File Jump Stack (Ctrl+o / Ctrl+i)
  let jumpStack = [];
  let jumpIndex = -1;

  // Undo / Redo Command Log
  let undoStack = [];
  let redoStack = [];

  // Syntax token rules
  const KEYWORDS = new Set([
    "export", "import", "from", "function", "const", "let", "var",
    "for", "while", "if", "else", "return", "switch", "case", "break",
    "new", "async", "await", "interface", "type", "class", "true", "false", "null"
  ]);
  const TYPES = new Set([
    "number", "string", "boolean", "void", "Uint32Array", "Float32Array",
    "ArrayBuffer", "Promise", "Map", "Set", "RegExp"
  ]);

  let toastTimer = null;
  function showToast(msg, durationMs = 4500) {
    toast.textContent = msg;
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    if (durationMs > 0) {
      toastTimer = setTimeout(() => { toast.hidden = true; }, durationMs);
    }
  }

  // --- PROCEDURAL 50,000-LINE REALISTIC CODE GENERATOR ---
  function generateSyntheticLines(count = 50000) {
    const out = new Array(count);
    const templates = [
      (i) => `export function computeBlock_${i}(input: Uint32Array, offset: number): number {`,
      (i) => `  const label = "node_${i % 2048}";`,
      (i) => `  const seed = (input[offset & 1023] ^ 0x${((i * 2654435761) >>> 0).toString(16)}) >>> 0;`,
      (i) => `  let acc: number = seed + ${i % 97};`,
      (i) => `  for (let k = 0; k < 16; k++) {`,
      (i) => `    acc = Math.imul(acc ^ (k << 3), 0x85ebca6b) >>> 0;`,
      (i) => `  }`,
      (i) => `  // Synthetic benchmark block #${i} — direct viewport-sliced Canvas 2D`,
      (i) => `  return (acc ^ (acc >>> 13)) >>> 0;`,
      (i) => `}`,
      (i) => ``
    ];
    for (let i = 0; i < count; i++) {
      out[i] = templates[i % templates.length](i);
    }
    return out;
  }

  // --- UNDO / REDO & JUMP HISTORY HELPERS ---
  function pushUndo(entry) {
    undoStack.push(entry);
    if (undoStack.length > 500) undoStack.shift();
    redoStack.length = 0;
  }

  function applyUndoEntry(entry, isRedo) {
    if (entry.type === "replace_lines") {
      const before = entry.oldLines.slice();
      const after = entry.newLines.slice();
      if (!isRedo) {
        lines.splice(entry.startRow, after.length, ...before);
        row = entry.prevCursor.row;
        col = entry.prevCursor.col;
      } else {
        lines.splice(entry.startRow, before.length, ...after);
        row = entry.nextCursor.row;
        col = entry.nextCursor.col;
      }
    }
    if (lines.length === 0) lines = [""];
    if (searchQuery) runSearch(searchQuery, false);
    clampCursor();
    ensureCursorVisible();
  }

  function recordJump(targetRow, targetCol) {
    if (Math.abs(targetRow - row) < 5 && targetRow !== 0 && targetRow !== lines.length - 1) {
      return;
    }
    const current = { row, col };
    if (jumpIndex < jumpStack.length - 1) {
      jumpStack = jumpStack.slice(0, jumpIndex + 1);
    }
    const last = jumpStack[jumpStack.length - 1];
    if (!last || last.row !== current.row || last.col !== current.col) {
      jumpStack.push(current);
    }
    jumpStack.push({ row: targetRow, col: targetCol });
    if (jumpStack.length > 200) jumpStack.shift();
    jumpIndex = jumpStack.length - 1;
  }

  function shiftJumpOffsets(atRow, delta) {
    if (delta === 0) return;
    for (let i = 0; i < jumpStack.length; i++) {
      if (jumpStack[i].row > atRow) {
        jumpStack[i].row = Math.max(0, jumpStack[i].row + delta);
      }
    }
  }

  // --- SELECTION NORMALIZATION & EXTRACTION ---
  function getNormalizedSelection() {
    if (!selAnchor) return null;
    if (mode === "VISUAL_LINE") {
      const startRow = Math.min(selAnchor.row, row);
      const endRow = Math.max(selAnchor.row, row);
      return { startRow, startCol: 0, endRow, endCol: lines[endRow].length, linewise: true };
    }
    let a = selAnchor;
    let b = { row, col };
    if (a.row > b.row || (a.row === b.row && a.col > b.col)) {
      [a, b] = [b, a];
    }
    return {
      startRow: a.row,
      startCol: a.col,
      endRow: b.row,
      endCol: Math.min(lines[b.row].length, b.col + 1),
      linewise: false,
    };
  }

  function getSelectedText() {
    const sel = getNormalizedSelection();
    if (!sel) return "";
    if (sel.linewise) {
      return lines.slice(sel.startRow, sel.endRow + 1).join("\n");
    }
    if (sel.startRow === sel.endRow) {
      return lines[sel.startRow].slice(sel.startCol, sel.endCol);
    }
    const parts = [lines[sel.startRow].slice(sel.startCol)];
    for (let r = sel.startRow + 1; r < sel.endRow; r++) {
      parts.push(lines[r]);
    }
    parts.push(lines[sel.endRow].slice(0, sel.endCol));
    return parts.join("\n");
  }

  function deleteSelection() {
    const sel = getNormalizedSelection();
    if (!sel) return;
    const prevCursor = { row, col };

    if (sel.linewise) {
      const count = sel.endRow - sel.startRow + 1;
      const oldLines = lines.slice(sel.startRow, sel.endRow + 1);
      yankRegister = oldLines.join("\n");
      yankIsLinewise = true;
      lines.splice(sel.startRow, count);
      if (lines.length === 0) lines = [""];
      shiftJumpOffsets(sel.startRow, -count);
      row = Math.min(sel.startRow, lines.length - 1);
      col = 0;
      pushUndo({
        type: "replace_lines",
        startRow: sel.startRow,
        oldLines,
        newLines: lines.length === 1 && lines[0] === "" && oldLines.length === count ? [""] : [],
        prevCursor,
        nextCursor: { row, col },
      });
    } else {
      yankRegister = getSelectedText();
      yankIsLinewise = false;
      const oldLines = lines.slice(sel.startRow, sel.endRow + 1);
      const prefix = lines[sel.startRow].slice(0, sel.startCol);
      const suffix = lines[sel.endRow].slice(sel.endCol);
      const merged = prefix + suffix;
      lines.splice(sel.startRow, sel.endRow - sel.startRow + 1, merged);
      shiftJumpOffsets(sel.startRow, -(sel.endRow - sel.startRow));
      row = sel.startRow;
      col = sel.startCol;
      pushUndo({
        type: "replace_lines",
        startRow: sel.startRow,
        oldLines,
        newLines: [merged],
        prevCursor,
        nextCursor: { row, col },
      });
    }

    if (navigator.clipboard && yankRegister) {
      navigator.clipboard.writeText(yankRegister).catch(() => {});
    }
    selAnchor = null;
    if (searchQuery) runSearch(searchQuery, false);
  }

  // --- INCREMENTAL SEARCH ---
  function runSearch(query, jumpToNearest = true) {
    searchQuery = query;
    searchMatches = [];
    activeMatchIdx = -1;
    if (!query) {
      searchStat.hidden = true;
      return;
    }
    const needle = query.toLowerCase();
    const len = needle.length;
    for (let r = 0; r < lines.length; r++) {
      const hay = lines[r].toLowerCase();
      let idx = hay.indexOf(needle, 0);
      while (idx !== -1) {
        searchMatches.push({ row: r, startCol: idx, endCol: idx + len });
        idx = hay.indexOf(needle, idx + len);
      }
    }
    if (searchMatches.length === 0) {
      searchStat.hidden = false;
      searchStat.textContent = "0 matches";
      return;
    }
    if (jumpToNearest) {
      let found = searchMatches.findIndex((m) => m.row > row || (m.row === row && m.startCol >= col));
      if (found === -1) found = 0;
      activeMatchIdx = found;
      recordJump(searchMatches[found].row, searchMatches[found].startCol);
      row = searchMatches[found].row;
      col = searchMatches[found].startCol;
      clampCursor();
      ensureCursorVisible();
    }
    searchStat.hidden = false;
    searchStat.textContent = `${activeMatchIdx >= 0 ? activeMatchIdx + 1 : 0}/${searchMatches.length}`;
  }

  function stepSearch(dir) {
    if (searchMatches.length === 0) return;
    activeMatchIdx = (activeMatchIdx + dir + searchMatches.length) % searchMatches.length;
    const m = searchMatches[activeMatchIdx];
    recordJump(m.row, m.startCol);
    row = m.row;
    col = m.startCol;
    searchStat.hidden = false;
    searchStat.textContent = `${activeMatchIdx + 1}/${searchMatches.length}`;
    clampCursor();
    ensureCursorVisible();
  }

  // --- HUD & MODE MANAGEMENT ---
  function updateHud() {
    modeBadge.textContent = mode.replace("_", " ");
    modeBadge.className =
      mode === "NORMAL" ? "mode-normal" :
      mode === "INSERT" ? "mode-insert" :
      mode.startsWith("VISUAL") ? "mode-visual" : "mode-cmd";

    if (mode === "COMMAND") {
      cmdDisplay.hidden = false;
      cmdDisplay.textContent = `:${cmdBuffer}`;
    } else if (mode === "SEARCH") {
      cmdDisplay.hidden = false;
      cmdDisplay.textContent = `/${cmdBuffer}`;
    } else if (countPrefix || pendingKey) {
      cmdDisplay.hidden = false;
      cmdDisplay.textContent = `${countPrefix}${pendingKey}`;
    } else {
      cmdDisplay.hidden = true;
    }

    posStat.textContent = `Ln ${(row + 1).toLocaleString()} / ${lines.length.toLocaleString()}, Col ${col + 1}`;
  }

  function setMode(next) {
    mode = next;
    if (!next.startsWith("VISUAL")) selAnchor = null;
    if (next !== "COMMAND" && next !== "SEARCH") cmdBuffer = "";
    clampCursor();
    updateHud();
  }

  function clampCursor() {
    if (lines.length === 0) lines = [""];
    row = Math.max(0, Math.min(lines.length - 1, row));
    const maxCol = (mode === "NORMAL" || mode.startsWith("VISUAL"))
      ? Math.max(0, lines[row].length - 1)
      : lines[row].length;
    col = Math.max(0, Math.min(maxCol, col));
    updateHud();
  }

  function ensureCursorVisible() {
    const cursorTop = row * LINE_HEIGHT;
    const cursorBottom = cursorTop + LINE_HEIGHT;
    if (cursorTop < scrollTop) {
      scrollTop = cursorTop;
    } else if (cursorBottom > scrollTop + height) {
      scrollTop = cursorBottom - height;
    }
    const textWidth = width - GUTTER_WIDTH - PADDING_LEFT;
    const cursorX = col * charWidth;
    if (cursorX < scrollLeft) {
      scrollLeft = cursorX;
    } else if (cursorX + charWidth > scrollLeft + textWidth) {
      scrollLeft = cursorX + charWidth - textWidth;
    }
    clampScroll();
  }

  function maxScrollTop() {
    return Math.max(0, lines.length * LINE_HEIGHT - height);
  }

  function clampScroll() {
    scrollTop = Math.max(0, Math.min(maxScrollTop(), scrollTop));
    scrollLeft = Math.max(0, scrollLeft);
    updateScrollbar();
  }

  function updateScrollbar() {
    const totalHeight = Math.max(1, lines.length * LINE_HEIGHT);
    const trackHeight = track.clientHeight;
    const ratio = Math.min(1, height / totalHeight);
    const thumbHeight = Math.max(24, Math.floor(trackHeight * ratio));
    const maxTop = Math.max(1, trackHeight - thumbHeight);
    const scrollRatio = maxScrollTop() > 0 ? scrollTop / maxScrollTop() : 0;
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.top = `${Math.round(scrollRatio * maxTop)}px`;
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    width = wrap.clientWidth - 12;
    height = wrap.clientHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `${FONT_SIZE}px ${FONT_FAMILY}`;
    ctx.textBaseline = "middle";
    charWidth = ctx.measureText("M").width;
    clampScroll();
  }

  // --- SINGLE-PASS SYNTAX TOKENIZER & CANVAS 2D VIEWPORT RENDERER ---
  function drawSyntaxLine(line, y, textStartX, startChar, endChar) {
    const midY = y + LINE_HEIGHT / 2;
    let c = 0;

    while (c < endChar) {
      const code = line.charCodeAt(c);

      // Line comment //
      if (code === 47 && line.charCodeAt(c + 1) === 47) {
        if (endChar > startChar) {
          const visStart = Math.max(c, startChar);
          ctx.fillStyle = "#8b949e";
          ctx.fillText(line.slice(visStart, endChar), textStartX + visStart * charWidth, midY);
        }
        return;
      }

      // String literal "..." or '...'
      if (code === 34 || code === 39) {
        const quote = code;
        let end = c + 1;
        while (end < line.length && line.charCodeAt(end) !== quote) {
          if (line.charCodeAt(end) === 92) end++;
          end++;
        }
        if (end < line.length) end++;
        const visStart = Math.max(c, startChar);
        const visEnd = Math.min(end, endChar);
        if (visEnd > visStart) {
          ctx.fillStyle = "#a5d6ff";
          ctx.fillText(line.slice(visStart, visEnd), textStartX + visStart * charWidth, midY);
        }
        c = end;
        continue;
      }

      // Identifier / Keyword / Type
      if ((code >= 65 && code <= 90) || (code >= 97 && code <= 122) || code === 95) {
        let end = c + 1;
        while (end < line.length) {
          const cc = line.charCodeAt(end);
          if ((cc >= 65 && cc <= 90) || (cc >= 97 && cc <= 122) || (cc >= 48 && cc <= 57) || cc === 95) {
            end++;
          } else {
            break;
          }
        }
        const visStart = Math.max(c, startChar);
        const visEnd = Math.min(end, endChar);
        if (visEnd > visStart) {
          const word = line.slice(c, end);
          ctx.fillStyle = KEYWORDS.has(word) ? "#ff7b72" : TYPES.has(word) ? "#79c0ff" : "#e6edf3";
          ctx.fillText(line.slice(visStart, visEnd), textStartX + visStart * charWidth, midY);
        }
        c = end;
        continue;
      }

      // Numeric / Hex literal
      if (code >= 48 && code <= 57) {
        let end = c + 1;
        while (end < line.length) {
          const cc = line.charCodeAt(end);
          if ((cc >= 48 && cc <= 57) || (cc >= 65 && cc <= 70) || (cc >= 97 && cc <= 102) || cc === 120 || cc === 46) {
            end++;
          } else {
            break;
          }
        }
        const visStart = Math.max(c, startChar);
        const visEnd = Math.min(end, endChar);
        if (visEnd > visStart) {
          ctx.fillStyle = "#7ee787";
          ctx.fillText(line.slice(visStart, visEnd), textStartX + visStart * charWidth, midY);
        }
        c = end;
        continue;
      }

      // Punctuation / Whitespace
      let end = c + 1;
      while (end < endChar) {
        const cc = line.charCodeAt(end);
        if (
          (cc === 47 && line.charCodeAt(end + 1) === 47) ||
          cc === 34 || cc === 39 ||
          (cc >= 65 && cc <= 90) || (cc >= 97 && cc <= 122) || cc === 95 ||
          (cc >= 48 && cc <= 57)
        ) {
          break;
        }
        end++;
      }
      const visStart = Math.max(c, startChar);
      const visEnd = Math.min(end, endChar);
      if (visEnd > visStart) {
        ctx.fillStyle = "#c9d1d9";
        ctx.fillText(line.slice(visStart, visEnd), textStartX + visStart * charWidth, midY);
      }
      c = end;
    }
  }

  let frameCount = 0;
  let lastFpsTime = performance.now();
  let lastDrawMs = 0;

  function render() {
    const t0 = performance.now();

    // Clear viewport
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, width, height);

    const firstLine = Math.floor(scrollTop / LINE_HEIGHT);
    const visibleCount = Math.ceil(height / LINE_HEIGHT) + 1;
    const lastLine = Math.min(lines.length - 1, firstLine + visibleCount);
    const offsetY = -(scrollTop % LINE_HEIGHT);
    const textStartX = GUTTER_WIDTH + PADDING_LEFT - scrollLeft;
    const startChar = Math.max(0, Math.floor(scrollLeft / charWidth));
    const maxVisibleChars = Math.ceil((width - GUTTER_WIDTH) / charWidth) + 4;

    // Active line background
    if (row >= firstLine && row <= lastLine) {
      const activeY = offsetY + (row - firstLine) * LINE_HEIGHT;
      ctx.fillStyle = "#161b22";
      ctx.fillRect(GUTTER_WIDTH, activeY, width - GUTTER_WIDTH, LINE_HEIGHT);
    }

    // Visual selection highlights
    const sel = getNormalizedSelection();
    if (sel) {
      ctx.fillStyle = "rgba(137, 87, 229, 0.35)";
      const visStartRow = Math.max(firstLine, sel.startRow);
      const visEndRow = Math.min(lastLine, sel.endRow);
      for (let r = visStartRow; r <= visEndRow; r++) {
        const y = offsetY + (r - firstLine) * LINE_HEIGHT;
        if (sel.linewise) {
          ctx.fillRect(GUTTER_WIDTH, y, width - GUTTER_WIDTH, LINE_HEIGHT);
        } else {
          const sCol = r === sel.startRow ? sel.startCol : 0;
          const eCol = r === sel.endRow ? sel.endCol : Math.max(1, lines[r].length);
          const sx = textStartX + sCol * charWidth;
          const sw = Math.max(charWidth, (eCol - sCol) * charWidth);
          ctx.fillRect(sx, y, sw, LINE_HEIGHT);
        }
      }
    }

    // Search match highlights (visible rows only)
    if (searchMatches.length > 0) {
      for (let mIdx = 0; mIdx < searchMatches.length; mIdx++) {
        const m = searchMatches[mIdx];
        if (m.row < firstLine) continue;
        if (m.row > lastLine) break;
        const y = offsetY + (m.row - firstLine) * LINE_HEIGHT;
        const mx = textStartX + m.startCol * charWidth;
        const mw = (m.endCol - m.startCol) * charWidth;
        ctx.fillStyle = mIdx === activeMatchIdx ? "rgba(255, 166, 87, 0.45)" : "rgba(63, 185, 80, 0.25)";
        ctx.fillRect(mx, y + 1, mw, LINE_HEIGHT - 2);
      }
    }

    // Visible syntax-highlighted lines & cursor
    ctx.font = `${FONT_SIZE}px ${FONT_FAMILY}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    for (let i = firstLine; i <= lastLine; i++) {
      const y = offsetY + (i - firstLine) * LINE_HEIGHT;
      const line = lines[i];
      if (line.length > startChar) {
        drawSyntaxLine(line, y, textStartX, startChar, Math.min(line.length, startChar + maxVisibleChars));
      }

      if (i === row) {
        const cx = textStartX + col * charWidth;
        if (mode === "INSERT") {
          ctx.fillStyle = "#3fb950";
          ctx.fillRect(cx, y + 2, 2, LINE_HEIGHT - 4);
        } else {
          ctx.fillStyle = "rgba(88, 166, 255, 0.45)";
          ctx.fillRect(cx, y + 2, charWidth, LINE_HEIGHT - 4);
          ctx.strokeStyle = "#58a6ff";
          ctx.strokeRect(cx + 0.5, y + 2.5, charWidth - 1, LINE_HEIGHT - 5);
        }
      }
    }

    // Gutter background, divider & right-aligned line numbers
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, GUTTER_WIDTH, height);
    ctx.fillStyle = "#21262d";
    ctx.fillRect(GUTTER_WIDTH - 1, 0, 1, height);

    ctx.textAlign = "right";
    for (let i = firstLine; i <= lastLine; i++) {
      const y = offsetY + (i - firstLine) * LINE_HEIGHT + LINE_HEIGHT / 2;
      ctx.fillStyle = i === row ? "#f0f6fc" : "#484f58";
      ctx.fillText(String(i + 1), GUTTER_WIDTH - 10, y);
    }
    ctx.textAlign = "left";

    lastDrawMs = performance.now() - t0;
    frameCount++;
    const now = performance.now();
    if (now - lastFpsTime >= 500) {
      const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
      fpsStat.textContent = `${fps} FPS (${lastDrawMs.toFixed(2)} ms)`;
      frameCount = 0;
      lastFpsTime = now;
    }

    requestAnimationFrame(render);
  }

  // --- CAPTURE-PHASE MOUSE, SCROLLBAR & KEYBOARD HANDLERS ---
  window.addEventListener("wheel", (e) => {
    e.preventDefault();
    scrollTop += e.deltaY;
    scrollLeft += e.deltaX;
    clampScroll();
  }, { passive: false, capture: true });

  let mouseSelecting = false;

  canvas.addEventListener("mousedown", (e) => {
    wrap.focus();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    row = Math.floor((scrollTop + y) / LINE_HEIGHT);
    col = Math.max(0, Math.round((x - GUTTER_WIDTH - PADDING_LEFT + scrollLeft) / charWidth));
    clampCursor();
    selAnchor = { row, col };
    mouseSelecting = true;
  });

  window.addEventListener("mousemove", (e) => {
    if (draggingThumb) {
      const trackHeight = track.clientHeight;
      const thumbHeight = thumb.clientHeight;
      const maxTop = Math.max(1, trackHeight - thumbHeight);
      const deltaY = e.clientY - dragStartY;
      scrollTop = dragStartScroll + (deltaY / maxTop) * maxScrollTop();
      clampScroll();
      return;
    }
    if (mouseSelecting) {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      row = Math.floor((scrollTop + y) / LINE_HEIGHT);
      col = Math.max(0, Math.round((x - GUTTER_WIDTH - PADDING_LEFT + scrollLeft) / charWidth));
      if (selAnchor && (row !== selAnchor.row || col !== selAnchor.col)) {
        mode = "VISUAL";
      }
      clampCursor();
    }
  });

  window.addEventListener("mouseup", () => {
    if (draggingThumb) {
      draggingThumb = false;
      thumb.classList.remove("dragging");
    }
    if (mouseSelecting) {
      mouseSelecting = false;
      if (selAnchor && selAnchor.row === row && selAnchor.col === col && mode === "VISUAL") {
        setMode("NORMAL");
      }
    }
  });

  let draggingThumb = false;
  let dragStartY = 0;
  let dragStartScroll = 0;

  thumb.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    draggingThumb = true;
    dragStartY = e.clientY;
    dragStartScroll = scrollTop;
    thumb.classList.add("dragging");
  });

  // Paste support via OS clipboard
  function insertTextAtCursor(text) {
    const clean = text.replace(/\r\n/g, "\n");
    const parts = clean.split("\n");
    const prevCursor = { row, col };
    const oldLines = [lines[row]];

    if (parts.length === 1) {
      const line = lines[row];
      lines[row] = line.slice(0, col) + parts[0] + line.slice(col);
      col += parts[0].length;
      pushUndo({
        type: "replace_lines",
        startRow: row,
        oldLines,
        newLines: [lines[row]],
        prevCursor,
        nextCursor: { row, col },
      });
    } else {
      const prefix = lines[row].slice(0, col);
      const suffix = lines[row].slice(col);
      const inserted = [prefix + parts[0], ...parts.slice(1, -1), parts[parts.length - 1] + suffix];
      lines.splice(row, 1, ...inserted);
      shiftJumpOffsets(row, inserted.length - 1);
      row += inserted.length - 1;
      col = parts[parts.length - 1].length;
      pushUndo({
        type: "replace_lines",
        startRow: prevCursor.row,
        oldLines,
        newLines: inserted,
        prevCursor,
        nextCursor: { row, col },
      });
    }
    if (searchQuery) runSearch(searchQuery, false);
    clampCursor();
    ensureCursorVisible();
  }

  window.addEventListener("paste", (e) => {
    const pasted = e.clipboardData && e.clipboardData.getData("text");
    if (!pasted) return;
    e.preventDefault();
    if (mode.startsWith("VISUAL")) deleteSelection();
    insertTextAtCursor(pasted);
  });

  function executeExCommand(cmd) {
    const trimmed = cmd.trim();
    if (/^\d+$/.test(trimmed)) {
      const target = Math.max(0, Math.min(lines.length - 1, parseInt(trimmed, 10) - 1));
      recordJump(target, 0);
      row = target;
      col = 0;
      ensureCursorVisible();
    } else if (trimmed === "$") {
      const target = lines.length - 1;
      recordJump(target, 0);
      row = target;
      col = 0;
      ensureCursorVisible();
    } else if (trimmed === "noh" || trimmed === "nohlsearch") {
      searchQuery = "";
      searchMatches = [];
      activeMatchIdx = -1;
      searchStat.hidden = true;
    } else if (trimmed === "bench" || trimmed === "test") {
      runBenchmark();
    }
  }

  window.addEventListener("keydown", (e) => {
    if (e.target === fileInput) return;

    // Native copy/paste shortcuts
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && mode.startsWith("VISUAL")) {
      e.preventDefault();
      const text = getSelectedText();
      yankRegister = text;
      yankIsLinewise = mode === "VISUAL_LINE";
      if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
      setMode("NORMAL");
      return;
    }

    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "PageUp", "PageDown", "Home", "End"].includes(e.code) ||
      (e.ctrlKey && ["d", "u", "f", "g", "s", "p", "w", "o", "i", "r"].includes(e.key.toLowerCase()))
    ) {
      e.preventDefault();
      e.stopPropagation();
    }

    // COMMAND (:...) or SEARCH (/...) mode
    if (mode === "COMMAND" || mode === "SEARCH") {
      e.preventDefault();
      if (e.key === "Escape") {
        setMode("NORMAL");
        return;
      }
      if (e.key === "Enter") {
        const val = cmdBuffer;
        const wasSearch = mode === "SEARCH";
        setMode("NORMAL");
        if (wasSearch) runSearch(val, true);
        else executeExCommand(val);
        return;
      }
      if (e.key === "Backspace") {
        cmdBuffer = cmdBuffer.slice(0, -1);
        if (cmdBuffer.length === 0) setMode("NORMAL");
        else updateHud();
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        cmdBuffer += e.key;
        updateHud();
      }
      return;
    }

    // INSERT mode
    if (mode === "INSERT") {
      if (e.key === "Escape") {
        e.preventDefault();
        col = Math.max(0, col - 1);
        setMode("NORMAL");
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        insertTextAtCursor("  ");
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const prevCursor = { row, col };
        const line = lines[row];
        const indent = (line.match(/^\s*/) || [""])[0];
        const before = line.slice(0, col);
        const after = indent + line.slice(col);
        lines.splice(row, 1, before, after);
        shiftJumpOffsets(row, 1);
        row++;
        col = indent.length;
        pushUndo({
          type: "replace_lines",
          startRow: prevCursor.row,
          oldLines: [line],
          newLines: [before, after],
          prevCursor,
          nextCursor: { row, col },
        });
        if (searchQuery) runSearch(searchQuery, false);
        clampCursor();
        ensureCursorVisible();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        if (col > 0) {
          const prevCursor = { row, col };
          const oldLine = lines[row];
          lines[row] = oldLine.slice(0, col - 1) + oldLine.slice(col);
          col--;
          pushUndo({
            type: "replace_lines",
            startRow: row,
            oldLines: [oldLine],
            newLines: [lines[row]],
            prevCursor,
            nextCursor: { row, col },
          });
        } else if (row > 0) {
          const prevCursor = { row, col };
          const oldLines = [lines[row - 1], lines[row]];
          const prevLen = lines[row - 1].length;
          const merged = lines[row - 1] + lines[row];
          lines.splice(row - 1, 2, merged);
          shiftJumpOffsets(row - 1, -1);
          row--;
          col = prevLen;
          pushUndo({
            type: "replace_lines",
            startRow: row,
            oldLines,
            newLines: [merged],
            prevCursor,
            nextCursor: { row, col },
          });
        }
        if (searchQuery) runSearch(searchQuery, false);
        clampCursor();
        ensureCursorVisible();
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        insertTextAtCursor(e.key);
      }
      return;
    }

    // NORMAL & VISUAL modes
    if (mode.startsWith("VISUAL")) {
      if (e.key === "Escape") {
        e.preventDefault();
        setMode("NORMAL");
        return;
      }
      if (e.key === "y") {
        e.preventDefault();
        yankRegister = getSelectedText();
        yankIsLinewise = mode === "VISUAL_LINE";
        if (navigator.clipboard) navigator.clipboard.writeText(yankRegister).catch(() => {});
        setMode("NORMAL");
        return;
      }
      if (e.key === "d" || e.key === "x") {
        e.preventDefault();
        deleteSelection();
        setMode("NORMAL");
        return;
      }
    }

    // Jump stack navigation (Ctrl+o / Ctrl+i)
    if (e.ctrlKey && e.key.toLowerCase() === "o") {
      if (jumpIndex > 0) {
        jumpIndex--;
        row = Math.min(lines.length - 1, jumpStack[jumpIndex].row);
        col = jumpStack[jumpIndex].col;
        clampCursor();
        ensureCursorVisible();
      }
      return;
    }
    if (e.ctrlKey && e.key.toLowerCase() === "i") {
      if (jumpIndex < jumpStack.length - 1) {
        jumpIndex++;
        row = Math.min(lines.length - 1, jumpStack[jumpIndex].row);
        col = jumpStack[jumpIndex].col;
        clampCursor();
        ensureCursorVisible();
      }
      return;
    }

    // Redo (Ctrl+r)
    if (e.ctrlKey && e.key.toLowerCase() === "r") {
      if (redoStack.length > 0) {
        const entry = redoStack.pop();
        undoStack.push(entry);
        applyUndoEntry(entry, true);
      }
      return;
    }

    // Undo (u)
    if (e.key === "u" && !e.ctrlKey) {
      e.preventDefault();
      if (undoStack.length > 0) {
        const entry = undoStack.pop();
        redoStack.push(entry);
        applyUndoEntry(entry, false);
      }
      return;
    }

    // Command / Search triggers
    if (e.key === ":") {
      e.preventDefault();
      countPrefix = "";
      pendingKey = "";
      setMode("COMMAND");
      return;
    }
    if (e.key === "/") {
      e.preventDefault();
      countPrefix = "";
      pendingKey = "";
      setMode("SEARCH");
      return;
    }

    // Numeric count prefix (e.g., 120j, 500G)
    if (/^[1-9]$/.test(e.key) || (e.key === "0" && countPrefix.length > 0)) {
      e.preventDefault();
      countPrefix += e.key;
      updateHud();
      return;
    }

    const repeat = countPrefix ? parseInt(countPrefix, 10) : 1;

    // Half-page jumps (Ctrl+d / Ctrl+u)
    if (e.ctrlKey && (e.key.toLowerCase() === "d" || e.key.toLowerCase() === "u")) {
      const halfPage = Math.max(1, Math.floor(height / LINE_HEIGHT / 2));
      const target = Math.max(0, Math.min(lines.length - 1, row + (e.key.toLowerCase() === "d" ? halfPage : -halfPage) * repeat));
      recordJump(target, col);
      row = target;
      countPrefix = "";
      pendingKey = "";
      clampCursor();
      ensureCursorVisible();
      return;
    }

    if (e.key === "g") {
      e.preventDefault();
      if (pendingKey === "g") {
        const target = countPrefix ? Math.max(0, Math.min(lines.length - 1, repeat - 1)) : 0;
        recordJump(target, 0);
        row = target;
        col = 0;
        countPrefix = "";
        pendingKey = "";
        clampCursor();
        ensureCursorVisible();
      } else {
        pendingKey = "g";
        updateHud();
      }
      return;
    }

    if (e.key === "d" && mode === "NORMAL") {
      e.preventDefault();
      if (pendingKey === "d") {
        const delCount = Math.min(repeat, lines.length - row);
        const prevCursor = { row, col };
        const oldLines = lines.slice(row, row + delCount);
        yankRegister = oldLines.join("\n");
        yankIsLinewise = true;
        lines.splice(row, delCount);
        if (lines.length === 0) lines = [""];
        shiftJumpOffsets(row, -delCount);
        const nextRow = Math.min(row, lines.length - 1);
        pushUndo({
          type: "replace_lines",
          startRow: row,
          oldLines,
          newLines: lines.length === 1 && lines[0] === "" && oldLines.length === delCount ? [""] : [],
          prevCursor,
          nextCursor: { row: nextRow, col: 0 },
        });
        row = nextRow;
        col = 0;
        countPrefix = "";
        pendingKey = "";
        if (searchQuery) runSearch(searchQuery, false);
        clampCursor();
        ensureCursorVisible();
      } else {
        pendingKey = "d";
        updateHud();
      }
      return;
    }

    if (e.key === "y" && mode === "NORMAL") {
      e.preventDefault();
      if (pendingKey === "y") {
        const yankCount = Math.min(repeat, lines.length - row);
        yankRegister = lines.slice(row, row + yankCount).join("\n");
        yankIsLinewise = true;
        if (navigator.clipboard) navigator.clipboard.writeText(yankRegister).catch(() => {});
        countPrefix = "";
        pendingKey = "";
        updateHud();
      } else {
        pendingKey = "y";
        updateHud();
      }
      return;
    }

    countPrefix = "";
    pendingKey = "";

    switch (e.key) {
      case "h":
      case "ArrowLeft":
        col -= repeat;
        break;
      case "j":
      case "ArrowDown":
        row += repeat;
        break;
      case "k":
      case "ArrowUp":
        row -= repeat;
        break;
      case "l":
      case "ArrowRight":
        col += repeat;
        break;
      case "0":
        col = 0;
        break;
      case "$":
        col = Math.max(0, lines[row].length - 1);
        break;
      case "w": {
        for (let r = 0; r < repeat; r++) {
          const rest = lines[row].slice(col);
          const match = rest.match(/^\S*\s+/);
          if (match) {
            col += match[0].length;
          } else if (row < lines.length - 1) {
            row++;
            col = 0;
          }
        }
        break;
      }
      case "b": {
        for (let r = 0; r < repeat; r++) {
          const before = lines[row].slice(0, col);
          const match = before.match(/\S+\s*$/);
          if (match) {
            col -= match[0].length;
          } else if (row > 0) {
            row--;
            col = Math.max(0, lines[row].length - 1);
          }
        }
        break;
      }
      case "G": {
        const target = repeat > 1 ? Math.min(lines.length - 1, repeat - 1) : lines.length - 1;
        recordJump(target, 0);
        row = target;
        break;
      }
      case "n":
        stepSearch(1);
        return;
      case "N":
        stepSearch(-1);
        return;
      case "v":
        selAnchor = { row, col };
        setMode("VISUAL");
        return;
      case "V":
        selAnchor = { row, col: 0 };
        setMode("VISUAL_LINE");
        return;
      case "p": {
        if (!yankRegister) return;
        if (yankIsLinewise) {
          const prevCursor = { row, col };
          const pastedLines = yankRegister.split("\n");
          lines.splice(row + 1, 0, ...pastedLines);
          shiftJumpOffsets(row, pastedLines.length);
          row++;
          col = 0;
          pushUndo({
            type: "replace_lines",
            startRow: row,
            oldLines: [],
            newLines: pastedLines,
            prevCursor,
            nextCursor: { row, col },
          });
        } else {
          col = Math.min(lines[row].length, col + 1);
          insertTextAtCursor(yankRegister);
          col = Math.max(0, col - 1);
        }
        break;
      }
      case "x": {
        if (lines[row].length > 0) {
          const prevCursor = { row, col };
          const oldLine = lines[row];
          yankRegister = oldLine[col] || "";
          yankIsLinewise = false;
          lines[row] = oldLine.slice(0, col) + oldLine.slice(col + 1);
          pushUndo({
            type: "replace_lines",
            startRow: row,
            oldLines: [oldLine],
            newLines: [lines[row]],
            prevCursor,
            nextCursor: { row, col },
          });
        }
        break;
      }
      case "i":
        setMode("INSERT");
        return;
      case "a":
        col = Math.min(lines[row].length, col + 1);
        setMode("INSERT");
        return;
      case "o": {
        const prevCursor = { row, col };
        const indent = (lines[row].match(/^\s*/) || [""])[0];
        lines.splice(row + 1, 0, indent);
        shiftJumpOffsets(row, 1);
        row++;
        col = indent.length;
        pushUndo({
          type: "replace_lines",
          startRow: row,
          oldLines: [],
          newLines: [indent],
          prevCursor,
          nextCursor: { row, col },
        });
        setMode("INSERT");
        return;
      }
      case "O": {
        const prevCursor = { row, col };
        const indent = (lines[row].match(/^\s*/) || [""])[0];
        lines.splice(row, 0, indent);
        shiftJumpOffsets(row - 1, 1);
        col = indent.length;
        pushUndo({
          type: "replace_lines",
          startRow: row,
          oldLines: [],
          newLines: [indent],
          prevCursor,
          nextCursor: { row, col },
        });
        setMode("INSERT");
        return;
      }
      default:
        updateHud();
        return;
    }

    clampCursor();
    ensureCursorVisible();
  }, { capture: true });

  // --- AUTOMATED 50,000-LINE STRESS & FRAME-TIME BENCHMARK ---
  function runBenchmark() {
    showToast("Running 50,000-line scroll + edit benchmark...", 0);
    const genStart = performance.now();
    lines = generateSyntheticLines(50000);
    const genMs = performance.now() - genStart;

    let step = 0;
    const totalSteps = 120;
    const frameTimes = [];

    function benchTick() {
      const t0 = performance.now();
      // Rapidly scrub across all 50,000 lines and mutate active line
      row = Math.floor((step / totalSteps) * (lines.length - 1));
      lines[row] = `  // Mutated during stress frame #${step} at row ${row + 1}`;
      scrollTop = row * LINE_HEIGHT;
      clampCursor();
      clampScroll();
      frameTimes.push(performance.now() - t0);
      step++;

      if (step < totalSteps) {
        requestAnimationFrame(benchTick);
      } else {
        const avgUpdate = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
        const maxUpdate = Math.max(...frameTimes);
        lines = generateSyntheticLines(50000);
        row = 0;
        col = 0;
        scrollTop = 0;
        clampCursor();
        clampScroll();
        showToast(
          `50,000-Line Benchmark Complete\n` +
          `• Procedural 50k generation: ${genMs.toFixed(2)} ms\n` +
          `• Avg state+scroll step (120 frames): ${avgUpdate.toFixed(3)} ms\n` +
          `• Peak frame step: ${maxUpdate.toFixed(3)} ms\n` +
          `• Live render draw time: ${lastDrawMs.toFixed(2)} ms/frame`,
          7000
        );
      }
    }

    requestAnimationFrame(benchTick);
  }

  // --- FILE LOADING & DRAG-AND-DROP ---
  function loadText(text, name) {
    lines = text.split(/\r?\n/);
    if (lines.length === 0) lines = [""];
    currentFileName = name;
    fileLabel.textContent = name;
    undoStack = [];
    redoStack = [];
    jumpStack = [];
    jumpIndex = -1;
    searchQuery = "";
    searchMatches = [];
    searchStat.hidden = true;
    row = 0;
    col = 0;
    scrollTop = 0;
    scrollLeft = 0;
    setMode("NORMAL");
    clampScroll();
  }

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result || ""), file.name);
    reader.readAsText(file);
  });

  wrap.addEventListener("dragover", (e) => e.preventDefault());
  wrap.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result || ""), file.name);
    reader.readAsText(file);
  });

  regenBtn.addEventListener("click", () => {
    lines = generateSyntheticLines(50000);
    fileLabel.textContent = "synthetic_50k.ts";
    undoStack = [];
    redoStack = [];
    jumpStack = [];
    jumpIndex = -1;
    row = 0;
    col = 0;
    scrollTop = 0;
    scrollLeft = 0;
    setMode("NORMAL");
    clampScroll();
  });

  benchBtn.addEventListener("click", runBenchmark);
  window.addEventListener("resize", resize);

  // Initialize
  lines = generateSyntheticLines(50000);
  resize();
  clampCursor();
  wrap.focus();
  requestAnimationFrame(render);
})();
