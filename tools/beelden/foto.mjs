/* global window */
// Stilstaande beelden: <id>-0 (begin), <id>-1 (eind) en <id>-t (lijst). Gebruik: node foto.mjs [id ...]
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { EXERCISES } from '../../src/data/exercises.ts'
const root = new URL('../../', import.meta.url).pathname
const server = await createServer({ root, server: { port: 5198 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const only = process.argv.slice(2)
const todo = EXERCISES.map((e) => e.id).filter((id) => only.length === 0 || only.includes(id))
await Promise.all([0, 1].map(async () => {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1 })
  await page.goto('http://localhost:5198/tools/beelden/foto.html')
  await page.waitForFunction(() => 'foto' in window, null, { polling: 200 })
  for (let id = todo.shift(); id; id = todo.shift()) {
    for (const [name, end, w, h, out, zoom] of [['0', false, 1200, 900, 800, 1], ['1', true, 1200, 900, 800, 1], ['t', true, 672, 504, 336, 1.12]]) {
      const data = await page.evaluate((a) => window.foto(...a), [id, end, w, h, out, zoom])
      writeFileSync(`${root}public/oefeningen/${id}-${name}.webp`, Buffer.from(data.split(',')[1], 'base64'))
    }
  }
}))
await browser.close(); await server.close()
