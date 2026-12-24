import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  envDir: '../..',
  plugins: [react()],
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) return 'firebase-firestore'
          if (id.includes('firebase')) return 'firebase-core'
          if (id.includes('react-dom') || id.includes('react-router')) return 'react-vendor'
          if (id.includes('@react-google-maps')) return 'maps'
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
