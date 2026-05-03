import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      // 👇 MODO DIOS OFFLINE ACTIVADO 👇
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,ttf}'], 
        navigateFallback: '/index.html', // 👈 LA MAGIA: Si falla la red, carga el index.html de la memoria
        cleanupOutdatedCaches: true 
      },
      manifest: {
        name: 'Panadería PDV',
        short_name: 'PanaderíaPDV',
        description: 'Punto de Venta con Sincronización Offline',
        theme_color: '#0f6cbd',
        background_color: '#ffffff',
        display: 'standalone', // Esto hace que se abra como app propia
        start_url: '/',
        icons: [
          {
            src: 'vite.svg', 
            sizes: '192x192',
            type: 'image/svg+xml'
          }
        ]
      }
    })
  ],
  define: {
    global: 'window', // <-- MANTENEMOS ESTO PARA QUE POUCHDB FUNCIONE
  },
  server: {
    host: true, // Permite que la red local lo vea durante el desarrollo
    port: 5173
  },
  preview: {
    host: true,
    port: 4173
  }
})