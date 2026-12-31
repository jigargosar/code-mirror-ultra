(() => {
  const canvas = document.getElementById("editor-canvas");
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  const wrap = document.getElementById("editor-wrap");
  const track = document.getElementById("scrollbar-track");
  const thumb = document.getElementById("scrollbar-thumb");
  const modeBadge = document.getElementById("mode-badge");
  const fileLabel = document.getElementById("file-label");
  const posStat = document.getElementById("pos-stat");
  const linesStat = document.getElementById("lines-stat");
  const fpsStat = document.getElementById("fps-stat");
  const fileInput = document.getElementById("file-input");
  const regenBtn = document.getElementById("regen-btn");

  const FONT_SIZE = 14;
  const LINE_HEIGHT = 20;
  const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  const GUTTER_WIDTH = 64;
  const PADDING_LEFT = 12;

  let charWidth = 8.4;
  let width = 0;
  let height = 0;
  let dpr = window.devicePixelRatio || 1;

  // Editor state
  let lines = [];
  let mode = "NORMAL"; // "NORMAL" | "INSERT"
  let row = 0;
  let col = 0;
  let scrollTop = 0;
  let scrollLeft = 0;
  let pendingKey = "";

  // Procedural 50,000-line realistic TypeScript code generator
  function generateSyntheticLines(count = 50000) {
    const out = new Array(count);
    const templates = [
      (i) => `export function computeBlock_${i}(input: Uint32Array, offset: number): number {`,
      (i) => `  const base = (input[offset & 1023] ^ 0x${(i * 2654435761 >>> 0).toString(16)}) >>> 0;`,
      (i) => `  let acc = base + ${i % 97};`,
      (i) => `  for (let k = 0; k < 16; k++) {`,
      (i) => `    acc = Math.imul(acc ^ (k << 3), 0x85ebca6b) >>> 0;`,
      (i) => `  }`,
      (i) => `  // Synthetic benchmark node #${i} — viewport slice rendering test`,
      (i) => `  return (acc ^ (acc >>> 13)) >>> 0;`,
      (i) => `}`,
      (i) => ``
    ];
    for (let i = 0; i < count; i++) {
      out[i] = templates[i % templates.length](i);
    }
    return out;
  }

  function setMode(next) {
    mode = next;
    modeBadge.textContent = next;
    modeBadge.className = next === "NORMAL" ? "mode-normal" : "mode-insert";
    clampCursor();
  }

  function clampCursor() {
    if (lines.length === 0) lines = [""];
    row = Math.max(0, Math.min(lines.length - 1, row));
    const maxCol = mode === "NORMAL"
      ? Math.max(0, lines[row].length - 1)
      : lines[row].length;
    col = Math.max(0, Math.min(maxCol, col));
    posStat.textContent = `Ln ${row + 1}, Col ${col + 1}`;
  }

  function ensureCursorVisible() {
    const visibleLines = Math.max(1, Math.floor(height / LINE_HEIGHT));
    const cursorTop = row * LINE_HEIGHT;
    const cursorBottom = cursorTop + LINE_HEIGHT;
    if (cursorTop < scrollTop) {
      scrollTop = cursorTop;
    } else if (cursorBottom > scrollTop + height) {
      scrollTop = cursorBottom - height;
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

  // Viewport-sliced renderer
  let frameCount = 0;
  let lastFpsTime = performance.now();
  let lastDrawMs = 0;

  function render() {
    const t0 = performance.now();

    // Background
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, width, height);

    const firstLine = Math.floor(scrollTop / LINE_HEIGHT);
    const visibleCount = Math.ceil(height / LINE_HEIGHT) + 1;
    const lastLine = Math.min(lines.length - 1, firstLine + visibleCount);
    const offsetY = -(scrollTop % LINE_HEIGHT);

    // Active line highlight
    if (row >= firstLine && row <= lastLine) {
      const activeY = offsetY + (row - firstLine) * LINE_HEIGHT;
      ctx.fillStyle = "#161b22";
      ctx.fillRect(GUTTER_WIDTH, activeY, width - GUTTER_WIDTH, LINE_HEIGHT);
    }

    // Visible text lines
    ctx.font = `${FONT_SIZE}px ${FONT_FAMILY}`;
    ctx.textBaseline = "middle";
    const textStartX = GUTTER_WIDTH + PADDING_LEFT - scrollLeft;
    const maxVisibleChars = Math.ceil((width - GUTTER_WIDTH) / charWidth) + 4;
    const startChar = Math.max(0, Math.floor(scrollLeft / charWidth));

    for (let i = firstLine; i <= lastLine; i++) {
      const y = offsetY + (i - firstLine) * LINE_HEIGHT;
      const midY = y + LINE_HEIGHT / 2;
      const line = lines[i];

      if (line.length > startChar) {
        const slice = line.slice(startChar, startChar + maxVisibleChars);
        ctx.fillStyle = line.trimStart().startsWith("//") ? "#8b949e" : "#e6edf3";
        ctx.fillText(slice, textStartX + startChar * charWidth, midY);
      }

      // Cursor
      if (i === row) {
        const cx = textStartX + col * charWidth;
        if (mode === "NORMAL") {
          ctx.fillStyle = "rgba(88, 166, 255, 0.45)";
          ctx.fillRect(cx, y + 2, charWidth, LINE_HEIGHT - 4);
          ctx.strokeStyle = "#58a6ff";
          ctx.strokeRect(cx + 0.5, y + 2.5, charWidth - 1, LINE_HEIGHT - 5);
        } else {
          ctx.fillStyle = "#3fb950";
          ctx.fillRect(cx, y + 2, 2, LINE_HEIGHT - 4);
        }
      }
    }

    // Gutter background & line numbers
    ctx.fillStyle = "#0d1117";
    ctx.fillRect(0, 0, GUTTER_WIDTH, height);
    ctx.fillStyle = "#21262d";
    ctx.fillRect(GUTTER_WIDTH - 1, 0, 1, height);

    ctx.textAlign = "right";
    for (let i = firstLine; i <= lastLine; i++) {
      const y = offsetY + (i - firstLine) * LINE_HEIGHT + LINE_HEIGHT / 2;
      ctx.fillStyle = i === row ? "#c9d1d9" : "#484f58";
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

  // Mouse wheel & scrollbar interactions
  wrap.addEventListener("wheel", (e) => {
    e.preventDefault();
    scrollTop += e.deltaY;
    scrollLeft += e.deltaX;
    clampScroll();
  }, { passive: false });

  canvas.addEventListener("mousedown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    row = Math.floor((scrollTop + y) / LINE_HEIGHT);
    col = Math.max(0, Math.round((x - GUTTER_WIDTH - PADDING_LEFT + scrollLeft) / charWidth));
    clampCursor();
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

  window.addEventListener("mousemove", (e) => {
    if (!draggingThumb) return;
    const trackHeight = track.clientHeight;
    const thumbHeight = thumb.clientHeight;
    const maxTop = Math.max(1, trackHeight - thumbHeight);
    const deltaY = e.clientY - dragStartY;
    const ratio = deltaY / maxTop;
    scrollTop = dragStartScroll + ratio * maxScrollTop();
    clampScroll();
  });

  window.addEventListener("mouseup", () => {
    if (draggingThumb) {
      draggingThumb = false;
      thumb.classList.remove("dragging");
    }
  });

  // Modal keyboard handler
  window.addEventListener("keydown", (e) => {
    if (e.target === fileInput) return;

    if (mode === "INSERT") {
      if (e.key === "Escape") {
        e.preventDefault();
        col = Math.max(0, col - 1);
        setMode("NORMAL");
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const line = lines[row];
        const before = line.slice(0, col);
        const after = line.slice(col);
        lines[row] = before;
        lines.splice(row + 1, 0, after);
        row++;
        col = 0;
        linesStat.textContent = `${lines.length.toLocaleString()} lines`;
        clampCursor();
        ensureCursorVisible();
        return;
      }
      if (e.key === "Backspace") {
        e.preventDefault();
        if (col > 0) {
          const line = lines[row];
          lines[row] = line.slice(0, col - 1) + line.slice(col);
          col--;
        } else if (row > 0) {
          const prevLen = lines[row - 1].length;
          lines[row - 1] += lines[row];
          lines.splice(row, 1);
          row--;
          col = prevLen;
          linesStat.textContent = `${lines.length.toLocaleString()} lines`;
        }
        clampCursor();
        ensureCursorVisible();
        return;
      }
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        const line = lines[row];
        lines[row] = line.slice(0, col) + e.key + line.slice(col);
        col++;
        clampCursor();
        ensureCursorVisible();
      }
      return;
    }

    // NORMAL mode
    if (e.ctrlKey && (e.key === "d" || e.key === "u")) {
      e.preventDefault();
      const halfPage = Math.max(1, Math.floor(height / LINE_HEIGHT / 2));
      row += e.key === "d" ? halfPage : -halfPage;
      clampCursor();
      ensureCursorVisible();
      pendingKey = "";
      return;
    }

    if (e.key === "g") {
      e.preventDefault();
      if (pendingKey === "g") {
        row = 0;
        col = 0;
        pendingKey = "";
        clampCursor();
        ensureCursorVisible();
      } else {
        pendingKey = "g";
      }
      return;
    }

    if (e.key === "d") {
      e.preventDefault();
      if (pendingKey === "d") {
        if (lines.length > 1) {
          lines.splice(row, 1);
        } else {
          lines[0] = "";
        }
        linesStat.textContent = `${lines.length.toLocaleString()} lines`;
        pendingKey = "";
        clampCursor();
        ensureCursorVisible();
      } else {
        pendingKey = "d";
      }
      return;
    }

    pendingKey = "";

    switch (e.key) {
      case "h":
      case "ArrowLeft":
        e.preventDefault();
        col--;
        break;
      case "j":
      case "ArrowDown":
        e.preventDefault();
        row++;
        break;
      case "k":
      case "ArrowUp":
        e.preventDefault();
        row--;
        break;
      case "l":
      case "ArrowRight":
        e.preventDefault();
        col++;
        break;
      case "0":
        e.preventDefault();
        col = 0;
        break;
      case "$":
        e.preventDefault();
        col = Math.max(0, lines[row].length - 1);
        break;
      case "w": {
        e.preventDefault();
        const rest = lines[row].slice(col);
        const match = rest.match(/^\S*\s+/);
        if (match) {
          col += match[0].length;
        } else if (row < lines.length - 1) {
          row++;
          col = 0;
        }
        break;
      }
      case "b": {
        e.preventDefault();
        const before = lines[row].slice(0, col);
        const match = before.match(/\S+\s*$/);
        if (match) {
          col -= match[0].length;
        } else if (row > 0) {
          row--;
          col = Math.max(0, lines[row].length - 1);
        }
        break;
      }
      case "G":
        e.preventDefault();
        row = lines.length - 1;
        break;
      case "i":
        e.preventDefault();
        setMode("INSERT");
        break;
      case "a":
        e.preventDefault();
        col = Math.min(lines[row].length, col + 1);
        setMode("INSERT");
        break;
      case "o":
        e.preventDefault();
        lines.splice(row + 1, 0, "");
        row++;
        col = 0;
        linesStat.textContent = `${lines.length.toLocaleString()} lines`;
        setMode("INSERT");
        break;
      default:
        return;
    }

    clampCursor();
    ensureCursorVisible();
  });

  // File loading & regeneration
  function loadText(text, name) {
    lines = text.split(/\r?\n/);
    if (lines.length === 0) lines = [""];
    fileLabel.textContent = name;
    linesStat.textContent = `${lines.length.toLocaleString()} lines`;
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

  regenBtn.addEventListener("click", () => {
    lines = generateSyntheticLines(50000);
    fileLabel.textContent = "synthetic_50k.ts";
    linesStat.textContent = `${lines.length.toLocaleString()} lines`;
    row = 0;
    col = 0;
    scrollTop = 0;
    scrollLeft = 0;
    setMode("NORMAL");
    clampScroll();
  });

  window.addEventListener("resize", resize);

  // Initialize
  lines = generateSyntheticLines(50000);
  resize();
  clampCursor();
  requestAnimationFrame(render);
})();
