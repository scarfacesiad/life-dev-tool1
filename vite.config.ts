/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // chiavi pubbliche di Supabase: VITE_… in locale, NEXT_PUBLIC_SUPABASE_… create da Vercel
  // collegando Supabase dal Marketplace (vedi src/sync/config.ts)
  envPrefix: ['VITE_', 'NEXT_PUBLIC_SUPABASE_'],
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // service worker scritto a mano (src/sw/sw.ts) per notifiche e Web Push
      strategies: 'injectManifest',
      srcDir: 'src/sw',
      filename: 'sw.ts',
      // "Aggiorna" nella pagina invece di ricaricare da solo (es. durante un allenamento)
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      manifest: {
        id: '/',
        name: 'UrLife',
        short_name: 'UrLife',
        description:
          'Il tuo life tracker personale: abitudini, soldi, sonno, fitness, obiettivi e calendario.',
        lang: 'it',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#EBEBEB',
        theme_color: '#EBEBEB',
        categories: ['lifestyle', 'health', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Check-in',
            url: '/checkin',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'To-do di oggi',
            url: '/personale?tab=todo',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
          },
          {
            name: 'Calendario',
            url: '/calendario',
            icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
          },
        ],
      },
      devOptions: { enabled: false, type: 'module' },
    }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rolldownOptions: {
      output: {
        // librerie grandi e stabili in file separati (restano in cache tra un aggiornamento e l'altro).
        // La priorità conta: un gruppo si porta dietro anche le dipendenze non prese da gruppi più
        // importanti, quindi React va catturato prima dei grafici (che lo importano).
        codeSplitting: {
          groups: [
            {
              name: 'react',
              priority: 30,
              test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
            },
            {
              name: 'data',
              priority: 20,
              test: /node_modules[\\/](dexie|dexie-react-hooks|date-fns)[\\/]/,
            },
            {
              // scaricato solo se il database online è configurato (src/sync/client.ts)
              name: 'supabase',
              priority: 25,
              test: /node_modules[\\/](@supabase|tslib|iceberg-js)[\\/]/,
            },
            {
              name: 'charts',
              priority: 10,
              test: /node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|es-toolkit|@reduxjs|react-redux|reselect|immer|decimal\.js-light)[\\/]/,
            },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
