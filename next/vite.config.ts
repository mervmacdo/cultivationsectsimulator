import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The fresh game builds from next/. Run: npx vite build --config next/vite.config.ts
export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [react()],
  build: { outDir: '../dist-next', emptyOutDir: true },
});
