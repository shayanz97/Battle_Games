// Browser-Client von Battle Games. Entwicklung: npm run dev (Server + Client), Bauen: npm run build → client/dist
import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

// Version aus package.json (jede PR zählt sie hoch), im Client als __APP_VERSION__
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export default defineConfig({
  root: import.meta.dirname,
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { outDir: 'dist',
    // three.js (3D-Kampfanzeige) ist ein eigener, nachgeladener Teil von ca. 550 kB (140 kB gzip)
    chunkSizeWarningLimit: 600, emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
