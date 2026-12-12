import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  build: {
    outDir: '.panel-build',
    lib: {
      entry: 'src/panel/main.ts',
      name: 'ProgressPanel',
      formats: ['iife'],
      fileName: () => 'panel.js',
      cssFileName: 'panel',
    },
    target: 'es2022',
    cssCodeSplit: false,
    minify: 'esbuild',
  },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
})
