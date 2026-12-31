(async () => {
  const canvas = document.getElementById("gpu-canvas");
  const wrap = document.getElementById("editor-wrap");
  const track = document.getElementById("scrollbar-track");
  const thumb = document.getElementById("scrollbar-thumb");
  const modeBadge = document.getElementById("mode-badge");
  const cmdDisplay = document.getElementById("cmd-display");
  const posStat = document.getElementById("pos-stat");
  const fpsStat = document.getElementById("fps-stat");
  const quadStat = document.getElementById("quad-stat");
  const fileInput = document.getElementById("file-input");
  const regenBtn = document.getElementById("regen-btn");
  const errorBanner = document.getElementById("error-banner");

  function showError(msg) {
    errorBanner.hidden = false;
    errorBanner.textContent = msg;
  }

  if (!navigator.gpu) {
    showError("WebGPU is unavailable. Enable chrome://flags/#enable-unsafe-webgpu or use a modern Chromium build.");
    return;
  }

  const adapter = await navigator.gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) {
    showError("Failed to acquire a WebGPU adapter.");
    return;
  }

  const device = await adapter.requestDevice();
  const context = canvas.getContext("webgpu");
  const presentationFormat = navigator.gpu.getPreferredCanvasFormat();

  // --- 1. MONOSPACE GLYPH TEXTURE ATLAS (Rasterized once on startup) ---
  const dpr = window.devicePixelRatio || 1;
  const FONT_SIZE = 14;
  const LINE_HEIGHT = 20;
  const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';
  const GUTTER_WIDTH = 68;
  const PADDING_LEFT = 12;

  const measureCanvas = document.createElement("canvas");
  const mctx = measureCanvas.getContext("2d");
  mctx.font = `${FONT_SIZE}px ${FONT_FAMILY}`;
  const CHAR_WIDTH = mctx.measureText("M").width;

  const ATLAS_COLS = 16;
  const ATLAS_ROWS = 8;
  const CELL_W = Math.ceil(CHAR_WIDTH * dpr) + 4;
  const CELL_H = Math.ceil(LINE_HEIGHT * dpr) + 4;
  const ATLAS_W = ATLAS_COLS * CELL_W;
  const ATLAS_H = ATLAS_ROWS * CELL_H;

  const atlasCanvas = document.createElement("canvas");
  atlasCanvas.width = ATLAS_W;
  atlasCanvas.height = ATLAS_H;
  const actx = atlasCanvas.getContext("2d");
  actx.clearRect(0, 0, ATLAS_W, ATLAS_H);

  // Glyph 0: solid white block for cursor, active line, gutter
  actx.fillStyle = "#ffffff";
  actx.fillRect(1, 1, CELL_W - 2, CELL_H - 2);

  // Glyphs 1..95: ASCII 32..126 in pure white (tinted in fragment shader)
  actx.font = `${FONT_SIZE * dpr}px ${FONT_FAMILY}`;
  actx.textBaseline = "middle";
  actx.textAlign = "left";
  actx.fillStyle = "#ffffff";

  for (let code = 32; code <= 126; code++) {
    const idx = code - 31;
    const gx = (idx % ATLAS_COLS) * CELL_W;
    const gy = Math.floor(idx / ATLAS_COLS) * CELL_H;
    actx.fillText(String.fromCharCode(code), gx + 2, gy + CELL_H / 2);
  }

  const atlasTexture = device.createTexture({
    size: [ATLAS_W, ATLAS_H, 1],
    format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
  });

  device.queue.copyExternalImageToTexture(
    { source: atlasCanvas },
    { texture: atlasTexture },
    [ATLAS_W, ATLAS_H]
  );

  const sampler = device.createSampler({ magFilter: "nearest", minFilter: "nearest" });

  // --- 2. WGSL SHADER (1 instanced draw call for all syntax-colored glyphs & quads) ---
  const shaderModule = device.createShaderModule({
    code: `
      struct Uniforms {
        viewportSize: vec2<f32>,
      };

      @group(0) @binding(0) var<uniform> u: Uniforms;
      @group(0) @binding(1) var atlasTex: texture_2d<f32>;
      @group(0) @binding(2) var atlasSampler: sampler;

      struct InstanceInput {
        @location(0) rectPos: vec2<f32>,
        @location(1) rectSize: vec2<f32>,
        @location(2) uvOrigin: vec2<f32>,
        @location(3) uvSpan: vec2<f32>,
        @location(4) colorPacked: u32,
      };

      struct VertexOutput {
        @builtin(position) position: vec4<f32>,
        @location(0) uv: vec2<f32>,
        @location(1) color: vec4<f32>,
      };

      @vertex
      fn vs_main(@builtin(vertex_index) vid: u32, inst: InstanceInput) -> VertexOutput {
        var corners = array<vec2<f32>, 6>(
          vec2<f32>(0.0, 0.0),
          vec2<f32>(1.0, 0.0),
          vec2<f32>(0.0, 1.0),
          vec2<f32>(0.0, 1.0),
          vec2<f32>(1.0, 0.0),
          vec2<f32>(1.0, 1.0)
        );

        let corner = corners[vid];
        let pixelPos = inst.rectPos + corner * inst.rectSize;
        let ndc = vec2<f32>(
          (pixelPos.x / u.viewportSize.x) * 2.0 - 1.0,
          1.0 - (pixelPos.y / u.viewportSize.y) * 2.0
        );

        let r = f32((inst.colorPacked >> 0u) & 0xFFu) / 255.0;
        let g = f32((inst.colorPacked >> 8u) & 0xFFu) / 255.0;
        let b = f32((inst.colorPacked >> 16u) & 0xFFu) / 255.0;
        let a = f32((inst.colorPacked >> 24u) & 0xFFu) / 255.0;

        var out: VertexOutput;
        out.position = vec4<f32>(ndc, 0.0, 1.0);
        out.uv = inst.uvOrigin + corner * inst.uvSpan;
        out.color = vec4<f32>(r, g, b, a);
        return out;
      }

      @fragment
      fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
        let texel = textureSample(atlasTex, atlasSampler, in.uv);
        let alpha = texel.a * in.color.a;
        if (alpha <= 0.01) {
          discard;
        }
        return vec4<f32>(in.color.rgb, alpha);
      }
    `,
  });

  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: {
      module: shaderModule,
      entryPoint: "vs_main",
      buffers: [
        {
          arrayStride: 36,
          stepMode: "instance",
          attributes: [
            { shaderLocation: 0, offset: 0, format: "float32x2" },
            { shaderLocation: 1, offset: 8, format: "float32x2" },
            { shaderLocation: 2, offset: 16, format: "float32x2" },
            { shaderLocation: 3, offset: 24, format: "float32x2" },
            { shaderLocation: 4, offset: 32, format: "uint32" },
          ],
        },
      ],
    },
    fragment: {
      module: shaderModule,
      entryPoint: "fs_main",
      targets: [
        {
          format: presentationFormat,
          blend: {
            color: { srcFactor: "src-alpha", dstFactor: "one-minus-src-alpha", operation: "add" },
            alpha: { srcFactor: "one", dstFactor: "one-minus-src-alpha", operation: "add" },
          },
        },
      ],
    },
    primitive: { topology: "triangle-list" },
  });

  const uniformBuffer = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const MAX_INSTANCES = 65536;
  const INSTANCE_FLOATS = 9;
  const instanceStaging = new ArrayBuffer(MAX_INSTANCES * INSTANCE_FLOATS * 4);
  const f32View = new Float32Array(instanceStaging);
  const u32View = new Uint32Array(instanceStaging);

  const instanceBuffer = device.createBuffer({
    size: instanceStaging.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });

  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: uniformBuffer } },
      { binding: 1, resource: atlasTexture.createView() },
      { binding: 2, resource: sampler },
    ],
  });

  const uvTable = new Float32Array(96 * 4);
  for (let idx = 0; idx < 96; idx++) {
    const gx = (idx % ATLAS_COLS) * CELL_W;
    const gy = Math.floor(idx / ATLAS_COLS) * CELL_H;
    uvTable[idx * 4 + 0] = (gx + 2) / ATLAS_W;
    uvTable[idx * 4 + 1] = (gy + 2) / ATLAS_H;
    uvTable[idx * 4 + 2] = (idx === 0 ? CELL_W - 4 : CHAR_WIDTH * dpr) / ATLAS_W;
    uvTable[idx * 4 + 3] = (idx === 0 ? CELL_H - 4 : LINE_HEIGHT * dpr) / ATLAS_H;
  }

  // Syntax & UI colors (packed ABGR little-endian)
  const COL_ACTIVE_LINE = 0xff221b16;
  const COL_GUTTER_BG   = 0xff17110d;
  const COL_GUTTER_LINE = 0xff2d2621;
  const COL_TEXT        = 0xfff3ede6;
  const COL_COMMENT     = 0xff9e948b;
  const COL_KEYWORD     = 0xff727bff; // coral/red keywords
  const COL_TYPE        = 0xffffa658; // blue types
  const COL_STRING      = 0xfffaa5a5; // light blue strings
  const COL_NUMBER      = 0xff57d979; // green numbers
  const COL_PUNCT       = 0xffb3a89e;
  const COL_LINE_NUM    = 0xff584f48;
  const COL_LINE_ACTIVE = 0xfff0f6fc;
  const COL_CURSOR_NORM = 0x88ffa658;
  const COL_CURSOR_INS  = 0xff50b93f;

  const KEYWORDS = new Set([
    "export", "import", "from", "function", "const", "let", "var",
    "for", "while", "if", "else", "return", "switch", "case", "break",
    "new", "async", "await", "interface", "type", "class"
  ]);
  const TYPES = new Set([
    "number", "string", "boolean", "void", "Uint32Array", "Float32Array",
    "ArrayBuffer", "Promise", "Map", "Set"
  ]);

  // --- 3. PROCEDURAL 50K CODE GENERATOR & STATE ---
  let viewW = 0;
  let viewH = 0;
  let lines = [];
  let mode = "NORMAL"; // "NORMAL" | "INSERT" | "COMMAND"
  let row = 0;
  let col = 0;
  let scrollTop = 0;
  let scrollLeft = 0;
  let countPrefix = "";
  let pendingKey = "";
  let cmdBuffer = "";

  function generateSyntheticLines(count = 50000) {
    const out = new Array(count);
    const templates = [
      (i) => `export function computeBlock_${i}(input: Uint32Array, offset: number): number {`,
      (i) => `  const tag = "block_${i % 1024}";`,
      (i) => `  const base = (input[offset & 1023] ^ 0x${((i * 2654435761) >>> 0).toString(16)}) >>> 0;`,
      (i) => `  let acc: number = base + ${i % 97};`,
      (i) => `  for (let k = 0; k < 16; k++) {`,
      (i) => `    acc = Math.imul(acc ^ (k << 3), 0x85ebca6b) >>> 0;`,
      (i) => `  }`,
      (i) => `  // Synthetic benchmark node #${i} — single-draw WebGPU viewport slice`,
      (i) => `  return (acc ^ (acc >>> 13)) >>> 0;`,
      (i) => `}`,
      (i) => ``
    ];
    for (let i = 0; i < count; i++) {
      out[i] = templates[i % templates.length](i);
    }
    return out;
  }

  function updateHud() {
    modeBadge.textContent = mode;
    modeBadge.className =
      mode === "NORMAL" ? "mode-normal" :
      mode === "INSERT" ? "mode-insert" : "mode-cmd";

    if (mode === "COMMAND") {
      cmdDisplay.hidden = false;
      cmdDisplay.textContent = `:${cmdBuffer}`;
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
    if (next !== "COMMAND") cmdBuffer = "";
    clampCursor();
    updateHud();
  }

  function clampCursor() {
    if (lines.length === 0) lines = [""];
    row = Math.max(0, Math.min(lines.length - 1, row));
    const maxCol = mode === "NORMAL"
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
    } else if (cursorBottom > scrollTop + viewH) {
      scrollTop = cursorBottom - viewH;
    }
    const textWidth = viewW - GUTTER_WIDTH - PADDING_LEFT;
    const cursorX = col * CHAR_WIDTH;
    if (cursorX < scrollLeft) {
      scrollLeft = cursorX;
    } else if (cursorX + CHAR_WIDTH > scrollLeft + textWidth) {
      scrollLeft = cursorX + CHAR_WIDTH - textWidth;
    }
    clampScroll();
  }

  function maxScrollTop() {
    return Math.max(0, lines.length * LINE_HEIGHT - viewH);
  }

  function clampScroll() {
    scrollTop = Math.max(0, Math.min(maxScrollTop(), scrollTop));
    scrollLeft = Math.max(0, scrollLeft);
    updateScrollbar();
  }

  function updateScrollbar() {
    const totalHeight = Math.max(1, lines.length * LINE_HEIGHT);
    const trackHeight = track.clientHeight;
    const ratio = Math.min(1, viewH / totalHeight);
    const thumbHeight = Math.max(24, Math.floor(trackHeight * ratio));
    const maxTop = Math.max(1, trackHeight - thumbHeight);
    const scrollRatio = maxScrollTop() > 0 ? scrollTop / maxScrollTop() : 0;
    thumb.style.height = `${thumbHeight}px`;
    thumb.style.top = `${Math.round(scrollRatio * maxTop)}px`;
  }

  function resize() {
    viewW = wrap.clientWidth - 12;
    viewH = wrap.clientHeight;
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;

    context.configure({
      device,
      format: presentationFormat,
      alphaMode: "opaque",
    });

    device.queue.writeBuffer(uniformBuffer, 0, new Float32Array([viewW, viewH]));
    clampScroll();
  }

  // --- 4. SINGLE-PASS SYNTAX TOKENIZER & INSTANCE BUFFER BUILDER ---
  let instanceCount = 0;

  function pushQuad(x, y, w, h, glyphIdx, color) {
    if (instanceCount >= MAX_INSTANCES) return;
    const base = instanceCount * INSTANCE_FLOATS;
    const uvBase = glyphIdx * 4;
    f32View[base + 0] = x;
    f32View[base + 1] = y;
    f32View[base + 2] = w;
    f32View[base + 3] = h;
    f32View[base + 4] = uvTable[uvBase + 0];
    f32View[base + 5] = uvTable[uvBase + 1];
    f32View[base + 6] = uvTable[uvBase + 2];
    f32View[base + 7] = uvTable[uvBase + 3];
    u32View[base + 8] = color;
    instanceCount++;
  }

  function buildFrameInstances() {
    instanceCount = 0;
    const firstLine = Math.floor(scrollTop / LINE_HEIGHT);
    const visibleCount = Math.ceil(viewH / LINE_HEIGHT) + 1;
    const lastLine = Math.min(lines.length - 1, firstLine + visibleCount);
    const offsetY = -(scrollTop % LINE_HEIGHT);

    // Active line highlight
    if (row >= firstLine && row <= lastLine) {
      const activeY = offsetY + (row - firstLine) * LINE_HEIGHT;
      pushQuad(GUTTER_WIDTH, activeY, viewW - GUTTER_WIDTH, LINE_HEIGHT, 0, COL_ACTIVE_LINE);
    }

    const textStartX = GUTTER_WIDTH + PADDING_LEFT - scrollLeft;
    const startChar = Math.max(0, Math.floor(scrollLeft / CHAR_WIDTH));
    const maxVisibleChars = Math.ceil((viewW - GUTTER_WIDTH) / CHAR_WIDTH) + 4;

    for (let i = firstLine; i <= lastLine; i++) {
      const y = offsetY + (i - firstLine) * LINE_HEIGHT;
      const line = lines[i];
      const endChar = Math.min(line.length, startChar + maxVisibleChars);

      let c = 0;
      while (c < endChar) {
        const code = line.charCodeAt(c);

        // Line comment //
        if (code === 47 && line.charCodeAt(c + 1) === 47) {
          for (let k = Math.max(c, startChar); k < endChar; k++) {
            const ch = line.charCodeAt(k);
            if (ch > 32 && ch <= 126) {
              pushQuad(textStartX + k * CHAR_WIDTH, y, CHAR_WIDTH, LINE_HEIGHT, ch - 31, COL_COMMENT);
            }
          }
          break;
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
          for (let k = visStart; k < visEnd; k++) {
            const ch = line.charCodeAt(k);
            if (ch > 32 && ch <= 126) {
              pushQuad(textStartX + k * CHAR_WIDTH, y, CHAR_WIDTH, LINE_HEIGHT, ch - 31, COL_STRING);
            }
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
          const word = line.slice(c, end);
          const color = KEYWORDS.has(word) ? COL_KEYWORD : TYPES.has(word) ? COL_TYPE : COL_TEXT;
          const visStart = Math.max(c, startChar);
          const visEnd = Math.min(end, endChar);
          for (let k = visStart; k < visEnd; k++) {
            pushQuad(textStartX + k * CHAR_WIDTH, y, CHAR_WIDTH, LINE_HEIGHT, line.charCodeAt(k) - 31, color);
          }
          c = end;
          continue;
        }

        // Number / Hex literal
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
          for (let k = visStart; k < visEnd; k++) {
            pushQuad(textStartX + k * CHAR_WIDTH, y, CHAR_WIDTH, LINE_HEIGHT, line.charCodeAt(k) - 31, COL_NUMBER);
          }
          c = end;
          continue;
        }

        // Punctuation & symbols
        if (c >= startChar && code > 32 && code <= 126) {
          pushQuad(textStartX + c * CHAR_WIDTH, y, CHAR_WIDTH, LINE_HEIGHT, code - 31, COL_PUNCT);
        }
        c++;
      }

      // Cursor quad
      if (i === row) {
        const cx = textStartX + col * CHAR_WIDTH;
        if (mode === "INSERT") {
          pushQuad(cx, y + 2, 2, LINE_HEIGHT - 4, 0, COL_CURSOR_INS);
        } else {
          pushQuad(cx, y + 2, CHAR_WIDTH, LINE_HEIGHT - 4, 0, COL_CURSOR_NORM);
        }
      }
    }

    // Gutter background, divider & right-aligned line numbers
    pushQuad(0, 0, GUTTER_WIDTH, viewH, 0, COL_GUTTER_BG);
    pushQuad(GUTTER_WIDTH - 1, 0, 1, viewH, 0, COL_GUTTER_LINE);

    for (let i = firstLine; i <= lastLine; i++) {
      const y = offsetY + (i - firstLine) * LINE_HEIGHT;
      const numStr = String(i + 1);
      const color = i === row ? COL_LINE_ACTIVE : COL_LINE_NUM;
      const startX = GUTTER_WIDTH - 10 - numStr.length * CHAR_WIDTH;
      for (let k = 0; k < numStr.length; k++) {
        pushQuad(startX + k * CHAR_WIDTH, y, CHAR_WIDTH, LINE_HEIGHT, numStr.charCodeAt(k) - 31, color);
      }
    }
  }

  let frameCount = 0;
  let lastFpsTime = performance.now();

  function render() {
    const t0 = performance.now();
    buildFrameInstances();

    if (instanceCount > 0) {
      device.queue.writeBuffer(
        instanceBuffer,
        0,
        instanceStaging,
        0,
        instanceCount * INSTANCE_FLOATS * 4
      );
    }

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0.051, g: 0.067, b: 0.090, a: 1.0 },
          loadOp: "clear",
          storeOp: "store",
        },
      ],
    });

    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.setVertexBuffer(0, instanceBuffer);
    pass.draw(6, instanceCount, 0, 0);
    pass.end();

    device.queue.submit([encoder.finish()]);

    const cpuMs = performance.now() - t0;
    frameCount++;
    const now = performance.now();
    if (now - lastFpsTime >= 500) {
      const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
      fpsStat.textContent = `${fps} FPS (${cpuMs.toFixed(2)} ms)`;
      quadStat.textContent = `${instanceCount.toLocaleString()} quads`;
      frameCount = 0;
      lastFpsTime = now;
    }

    requestAnimationFrame(render);
  }

  // --- 5. INPUT, SCROLLBAR, DRAG-AND-DROP & JUMP COMMANDS ---
  window.addEventListener("wheel", (e) => {
    e.preventDefault();
    scrollTop += e.deltaY;
    scrollLeft += e.deltaX;
    clampScroll();
  }, { passive: false, capture: true });

  canvas.addEventListener("mousedown", (e) => {
    wrap.focus();
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    row = Math.floor((scrollTop + y) / LINE_HEIGHT);
    col = Math.max(0, Math.round((x - GUTTER_WIDTH - PADDING_LEFT + scrollLeft) / CHAR_WIDTH));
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
    scrollTop = dragStartScroll + (deltaY / maxTop) * maxScrollTop();
    clampScroll();
  });

  window.addEventListener("mouseup", () => {
    if (draggingThumb) {
      draggingThumb = false;
      thumb.classList.remove("dragging");
    }
  });

  function executeExCommand(cmd) {
    const trimmed = cmd.trim();
    if (/^\d+$/.test(trimmed)) {
      row = Math.max(0, Math.min(lines.length - 1, parseInt(trimmed, 10) - 1));
      col = 0;
      ensureCursorVisible();
    } else if (trimmed === "$") {
      row = lines.length - 1;
      col = 0;
      ensureCursorVisible();
    }
  }

  window.addEventListener("keydown", (e) => {
    if (e.target === fileInput) return;

    if (
      ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab", "PageUp", "PageDown", "Home", "End"].includes(e.code) ||
      (e.ctrlKey && ["d", "u", "f", "g", "s", "p", "w"].includes(e.key.toLowerCase()))
    ) {
      e.preventDefault();
      e.stopPropagation();
    }

    // COMMAND mode (:42000 jump to line)
    if (mode === "COMMAND") {
      e.preventDefault();
      if (e.key === "Escape") {
        setMode("NORMAL");
        return;
      }
      if (e.key === "Enter") {
        executeExCommand(cmdBuffer);
        setMode("NORMAL");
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
        const line = lines[row];
        lines[row] = line.slice(0, col) + "  " + line.slice(col);
        col += 2;
        clampCursor();
        ensureCursorVisible();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const line = lines[row];
        lines[row] = line.slice(0, col);
        lines.splice(row + 1, 0, line.slice(col));
        row++;
        col = 0;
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
    if (e.key === ":") {
      e.preventDefault();
      countPrefix = "";
      pendingKey = "";
      cmdBuffer = "";
      setMode("COMMAND");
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

    if (e.ctrlKey && (e.key.toLowerCase() === "d" || e.key.toLowerCase() === "u")) {
      const halfPage = Math.max(1, Math.floor(viewH / LINE_HEIGHT / 2));
      row += (e.key.toLowerCase() === "d" ? halfPage : -halfPage) * repeat;
      countPrefix = "";
      pendingKey = "";
      clampCursor();
      ensureCursorVisible();
      return;
    }

    if (e.key === "g") {
      e.preventDefault();
      if (pendingKey === "g") {
        row = countPrefix ? Math.max(0, Math.min(lines.length - 1, repeat - 1)) : 0;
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

    if (e.key === "d") {
      e.preventDefault();
      if (pendingKey === "d") {
        const delCount = Math.min(repeat, lines.length);
        lines.splice(row, delCount);
        if (lines.length === 0) lines = [""];
        countPrefix = "";
        pendingKey = "";
        clampCursor();
        ensureCursorVisible();
      } else {
        pendingKey = "d";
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
      case "G":
        row = repeat > 1 ? Math.min(lines.length - 1, repeat - 1) : lines.length - 1;
        break;
      case "i":
        setMode("INSERT");
        return;
      case "a":
        col = Math.min(lines[row].length, col + 1);
        setMode("INSERT");
        return;
      case "o":
        lines.splice(row + 1, 0, "");
        row++;
        col = 0;
        setMode("INSERT");
        return;
      case "O":
        lines.splice(row, 0, "");
        col = 0;
        setMode("INSERT");
        return;
      default:
        updateHud();
        return;
    }

    clampCursor();
    ensureCursorVisible();
  }, { capture: true });

  // Local file loading & drag-and-drop
  function loadText(text) {
    lines = text.split(/\r?\n/);
    if (lines.length === 0) lines = [""];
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
    reader.onload = () => loadText(String(reader.result || ""));
    reader.readAsText(file);
  });

  wrap.addEventListener("dragover", (e) => e.preventDefault());
  wrap.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadText(String(reader.result || ""));
    reader.readAsText(file);
  });

  regenBtn.addEventListener("click", () => {
    lines = generateSyntheticLines(50000);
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
  wrap.focus();
  requestAnimationFrame(render);
})();
