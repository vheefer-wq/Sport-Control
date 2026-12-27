// Haalt oefenfoto's op voor de PRIVEVERSIE en geeft ze één donkere zwart-witbehandeling.
// De bron meldt dat de foto's niet als rechtenvrij gelden: private-media/ staat in .gitignore en hoort nooit in een openbare build.
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'private-media')
const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises'

const source = await readFile(join(ROOT, 'src/data/exercises.ts'), 'utf8')
const photos = [...new Set([...source.matchAll(/photo: '([^']+)'/g)].map((m) => m[1]))]
const jobs = photos.flatMap((id) => [0, 1].map((frame) => ({ id, frame, file: join(OUT, `${id}-${frame}.webp`) }))).filter((j) => !existsSync(j.file))

await mkdir(OUT, { recursive: true })
let done = 0
const failed = []

async function fetchPhoto(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url)
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      if (res.status === 404 || attempt >= 3) throw new Error(`HTTP ${res.status}`)
    } catch (error) {
      if (attempt >= 3 || String(error).includes('404')) throw error
    }
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt))
  }
}

async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      const input = await fetchPhoto(`${BASE}/${job.id}/${job.frame}.jpg`)
      const image = await sharp(input)
        .resize({ width: 900, height: 675, fit: 'cover' })
        .grayscale()
        .normalise({ lower: 2, upper: 98 })
        .gamma(1.6, 1)
        .linear(0.92, -14)
        .webp({ quality: 72 })
        .toBuffer()
      await writeFile(job.file, image)
      done++
    } catch (error) {
      failed.push(`${job.id}-${job.frame}: ${error.message}`)
    }
  }
}

await Promise.all(Array.from({ length: 12 }, worker))
console.log(`${done} foto's opgehaald, ${photos.length * 2 - done - failed.length} stonden er al.`)
if (failed.length > 0) {
  console.error(`Niet gelukt:\n${failed.join('\n')}`)
  process.exit(1)
}
