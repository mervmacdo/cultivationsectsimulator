import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site at /<repo-name>/.
export default defineConfig({
  base: '/cultivationsectsimulator/',
  plugins: [react()],
});
