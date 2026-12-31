import { defineConfig } from "vite";

// compileStreaming requires exactly Content-Type: application/wasm.
// On Jigar's desktop (2026-12-31) streaming failed with "Incorrect
// response MIME type" even though Vite served application/wasm on the
// VM — so set it explicitly, before Vite's static middleware, for both
// dev and preview. The setHeader wrapper stops later static-file
// middleware from overwriting it with a guessed MIME type.
const wasmMime = {
  name: "wasm-mime",
  configureServer(server) {
    server.middlewares.use(wasmMimeMiddleware);
  },
  configurePreviewServer(server) {
    server.middlewares.use(wasmMimeMiddleware);
  },
};

function wasmMimeMiddleware(req, res, next) {
  const path = (req.url || "").split("?")[0];
  if (path.endsWith(".wasm")) {
    res.setHeader("Content-Type", "application/wasm");
    const setHeader = res.setHeader.bind(res);
    res.setHeader = (name, value) => {
      if (String(name).toLowerCase() === "content-type") {
        return setHeader(name, "application/wasm");
      }
      return setHeader(name, value);
    };
  }
  next();
}

export default defineConfig({
  plugins: [wasmMime],
  server: { port: 8123, strictPort: true, open: true },
  preview: { port: 8123, strictPort: true },
});
