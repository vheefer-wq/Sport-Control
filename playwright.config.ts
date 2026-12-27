import { defineConfig } from '@playwright/test'

/** Test tegen de echte productiebuilds: openbaar op 4173, privé (met foto's, als die er zijn) op 4174. */
// Minder beweging: de testbrowser heeft geen videokaart en tekent 3D traag. De 3D-tests zetten beweging zelf aan.
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: process.env.E2E_URL ?? 'http://localhost:4173', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: 'nl-NL', timezoneId: 'Europe/Amsterdam', deviceScaleFactor: 1, contextOptions: { reducedMotion: 'reduce' } },
  webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: true, timeout: 120_000 },
})
