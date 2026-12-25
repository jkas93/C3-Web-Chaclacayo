import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  envDir: '../..',
  plugins: [react(), tailwindcss()],
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('firebase/app-check')) return 'firebase-app-check'
          if (id.includes('firebase/app')) return 'firebase-app'
          if (id.includes('@firebase/firestore') || id.includes('firebase/firestore')) return 'firebase-firestore'
          if (id.includes('firebase/auth')) return 'firebase-auth'
          if (id.includes('firebase/functions')) return 'firebase-functions'
          if (id.includes('firebase/database')) return 'firebase-database'
          if (id.includes('firebase/messaging')) return 'firebase-messaging'
          if (id.includes('firebase')) return 'firebase-core'
          if (id.includes('react-dom') || id.includes('react-router')) return 'react-vendor'
          if (id.includes('@react-google-maps') || id.includes('@googlemaps/markerclusterer')) return 'maps'
          if (id.includes('recharts') || id.includes('victory-vendor') || id.includes('d3-')) return 'charts'
          if (id.includes('motion')) return 'motion-vendor'
          if (id.includes('@radix-ui')) return 'radix-ui'
          if (id.includes('@tanstack')) return 'tanstack-table'
          if (id.includes('cmdk') || id.includes('sonner')) return 'ui-kit'
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
})
