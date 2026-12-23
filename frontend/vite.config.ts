import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Le build est copié dans le backend Spring Boot : tout est servi par http://127.0.0.1:8080
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../backend/src/main/resources/static',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://127.0.0.1:8080' },
  },
})
