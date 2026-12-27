import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2023',
    chunkSizeWarningLimit: 3500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/monaco-editor/')) return 'monaco'
        }
      }
    }
  },
  test: { include: ['src/**/*.test.ts'], maxWorkers: 2, testTimeout: 12000 }
})
