import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const API = 'http://localhost:3001';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'PG23 Jersey Collection',
        short_name: 'PG23 Jerseys',
        description: 'My personal football jersey collection.',
        theme_color: '#0b0f17',
        background_color: '#0b0f17',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // The iPhone photo (HEIC) converter is big and only needed by some people, so it isn't
        // downloaded up front; it's cached below the first time it's used.
        globIgnores: ['**/heic-to-*.js'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/heic-to-[\w-]+\.js$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'heic-converter', expiration: { maxEntries: 2 } },
          },
          {
            // Your collection data: always try fresh first, fall back to the saved copy offline.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/jerseys'),
            handler: 'NetworkFirst',
            method: 'GET',
            options: {
              cacheName: 'jersey-data',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 500 },
            },
          },
          {
            // Photos never change once uploaded, so keep them for offline viewing.
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'jersey-photos',
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: { '/api': API, '/uploads': API },
  },
});
