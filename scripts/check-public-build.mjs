// Faalt als een openbare build iets uit de externe fotobron bevat.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

const DIST = join(import.meta.dirname, '..', process.argv[2] ?? 'dist')
if (!existsSync(DIST)) { console.error('Geen build gevonden. Draai eerst: npm run build'); process.exit(1) }
const files = readdirSync(DIST, { recursive: true }).map(String).filter((f) => statSync(join(DIST, f)).isFile())
/** Eigen beelden staan in public/oefeningen en mogen openbaar. */
const allowed = /^((icons|splash)[\\/].+\.png|oefeningen[\\/][a-z0-9-]+-([01t]|vorm|kleur)\.webp)$/
const problems = files.filter((f) => /\.(jpe?g|webp|png|avif|gif)$/i.test(f) && !allowed.test(f))
for (const f of files.filter((x) => /\.(js|html|css|webmanifest)$/.test(x))) {
  const text = readFileSync(join(DIST, f), 'utf8')
  if (/data:image\/(jpe?g|webp|avif)/.test(text) || /media\/[\w%-]+-[01]\.webp/.test(text) || text.includes('raw.githubusercontent.com')) problems.push(`${relative('.', f)} verwijst naar externe foto's`)
}
if (problems.length > 0) { console.error(`Openbare build bevat verboden beeld:\n${problems.join('\n')}`); process.exit(1) }
console.log(`Openbare build is schoon (${files.length} bestanden, geen externe foto's).`)
