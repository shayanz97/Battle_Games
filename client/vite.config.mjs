// Browser-Client von Battle Games. Entwicklung: npm run dev (Server + Client), Bauen: npm run build → client/dist
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  build: { outDir: 'dist',
    // three.js (3D-Kampfanzeige) ist ein eigener, nachgeladener Teil von ca. 550 kB (140 kB gzip)
    chunkSizeWarningLimit: 600, emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
