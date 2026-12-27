/// <reference types="vitest/config" />
import tailwind from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createReadStream, existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const MEDIA_DIR = join(import.meta.dirname, 'private-media')

/** Externe foto's, uitsluitend voor de privéversie. Zonder vlag bestaat deze plugin niet en komen ze nergens terecht. */
function privateMedia(): Plugin {
  return {
    name: 'private-media',
    configureServer(server) {
      server.middlewares.use('/media', (req, res, next) => {
        const file = join(MEDIA_DIR, basename((req.url ?? '').split('?')[0] ?? ''))
        if (!file.endsWith('.webp') || !existsSync(file)) return next()
        res.setHeader('Content-Type', 'image/webp')
        createReadStream(file).pipe(res)
      })
    },
    generateBundle() {
      if (!existsSync(MEDIA_DIR)) this.error('private-media ontbreekt. Draai eerst: npm run media')
      for (const file of readdirSync(MEDIA_DIR).filter((f) => f.endsWith('.webp'))) {
        this.emitFile({ type: 'asset', fileName: `media/${file}`, source: readFileSync(join(MEDIA_DIR, file)) })
      }
    },
  }
}

const privateBuild = process.env.VITE_PRIVATE_MEDIA === 'true'

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0') },
  plugins: [
    react(),
    tailwind(),
    ...(privateBuild ? [privateMedia()] : []),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/*', 'favicon.svg'],
      manifest: {
        id: './', name: 'Sport Control', short_name: 'Sport Control', description: 'Weet precies wat je traint. Eén tik per set.',
        lang: 'nl', dir: 'ltr', start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#000000', theme_color: '#000000', categories: ['fitness', 'health'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2,webp,bin}', 'icons/*.png'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 4_000_000,
      },
    }),
  ],
  test: { include: ['tests/**/*.test.{ts,tsx}'], environment: 'node' },
})
