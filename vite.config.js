import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['./public/CrisisMesh.png'],
      manifest: {
        name: 'CrisisMesh',
        short_name: 'CrisisMesh',
        description: 'Offline-first Emergency Coordination System',
        theme_color: '#242424',
        background_color: '#242424',
        display: 'standalone',
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png}"],
        },
        icons: [
          {
            src: 'CrisisMesh.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'CrisisMesh.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  server: {
    // Headers removed to allow Google Sign-In redirects
  },
  preview: {
    // Headers removed to allow Google Sign-In redirects
  },
})
