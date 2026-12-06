// Browser-Client von Battle Games. Entwicklung: npm run dev (Server + Client), Bauen: npm run build → client/dist
import { defineConfig } from 'vite';

export default defineConfig({
  root: import.meta.dirname,
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
});
