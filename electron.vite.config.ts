import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: { build: { rollupOptions: { input: 'desktop/main.ts' } } },
  preload: { build: { rollupOptions: { input: 'desktop/preload.ts' } } },
  renderer: { root: 'desktop/ui', build: { rollupOptions: { input: 'desktop/ui/index.html' } } }
})
