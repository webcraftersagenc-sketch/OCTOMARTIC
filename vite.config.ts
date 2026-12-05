import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '@convex': fileURLToPath(new URL('./convex', import.meta.url)),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        // Split large, rarely-changing libraries into their own cacheable chunks.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[/\\](react|react-dom|react-router|scheduler)[/\\]/ },
            { name: 'convex', test: /node_modules[/\\](convex|@convex-dev)[/\\]/ },
            { name: 'i18n', test: /node_modules[/\\](i18next|react-i18next)[/\\]/ },
          ],
        },
      },
    },
  },
})
