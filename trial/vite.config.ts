import { defineConfig } from 'vite';

// The training ground shares the game's battle engine and pictures. Run: npx vite build --config trial/vite.config.ts
export default defineConfig({ root: __dirname, base: './', publicDir: '../next/public', build: { outDir: '../dist-trial', emptyOutDir: true, target: 'es2022' } });
