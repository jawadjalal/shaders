import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The site lives in site/; every site/*.html is a page (index, docs, perf, test, film).
const root = fileURLToPath(new URL('./site/', import.meta.url));
const pages = Object.fromEntries(readdirSync(root).filter((f) => f.endsWith('.html')).map((f) => [f.slice(0, -5), root + f]));

export default defineConfig({
  root,
  plugins: [react()],
  build: { outDir: fileURLToPath(new URL('./site-dist/', import.meta.url)), emptyOutDir: true, rollupOptions: { input: pages } },
  preview: { port: 4173, strictPort: true, host: '127.0.0.1' },
});
