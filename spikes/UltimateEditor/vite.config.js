import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 8123, strictPort: true, open: true },
  preview: { port: 8123, strictPort: true },
});
