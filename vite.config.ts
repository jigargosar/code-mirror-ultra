import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import devtoolsJson from 'vite-plugin-devtools-json'

export default defineConfig({
    // Relative asset paths, so the build also loads from local files in NW.js
    base: './',
    // nw-dev/package.json opens this port
    server: { port: 5199, strictPort: true },
    // Only the worker imports it, so Vite would find it late and reload the page.
    optimizeDeps: { include: ['typescript-6'] },
    worker: { format: 'es' },
    plugins: [
        tailwindcss(),
        // https://github.com/ChromeDevTools/vite-plugin-devtools-json
        // Enables Chrome DevTools to auto-connect to the local project folder as a Workspace
        devtoolsJson(),
    ],
})
