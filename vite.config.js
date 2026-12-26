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
      includeAssets: ['favicon.ico', 'favicon.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'logo.png'],
      manifest: {
        name: 'Claimora',
        short_name: 'Claimora',
        description: 'Premium GPS Reimbursement & Expense Tracker',
        theme_color: '#f8fafc',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'apple-touch-icon.png',
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any'
          }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router')) {
              return 'vendor_react';
            }
            if (id.includes('firebase')) return 'vendor_firebase';
            if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor_pdf';
            if (id.includes('recharts')) return 'vendor_charts';
            if (id.includes('leaflet')) return 'vendor_map';
            if (id.includes('tesseract')) return 'vendor_ocr';
            if (id.includes('lucide-react')) return 'vendor_ui';
            return 'vendor';
          }
        }
      }
    }
  }
})
