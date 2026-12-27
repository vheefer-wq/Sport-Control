// Maakt het app-icoon en de iOS-opstartschermen uit één merkteken.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const ROOT = join(import.meta.dirname, '..')
const mark = '<g fill="#F5F5F2"><path d="M6 57l3.500-14h82L88 57z" opacity=".32"/><path d="M18 73l11.500-46h13L31 73z"/></g><path d="M48 84l17-68h17L65 84z" fill="#FF4B1F"/>'
/** scale is het aandeel van de kortste zijde dat het merkteken vult. */
const svg = (w, h, scale, round = 0) => {
  const size = Math.min(w, h) * scale
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" rx="${round}" fill="#000"/><g transform="translate(${(w - size) / 2} ${(h - size) / 2}) scale(${size / 100})">${mark}</g></svg>`
}
const png = (w, h, scale, file) => sharp(Buffer.from(svg(w, h, scale))).flatten({ background: '#000' }).png({ compressionLevel: 9, palette: true }).toFile(join(ROOT, 'public', file))

await mkdir(join(ROOT, 'public/icons'), { recursive: true })
await mkdir(join(ROOT, 'public/splash'), { recursive: true })
await writeFile(join(ROOT, 'public/favicon.svg'), svg(100, 100, 0.86, 22))
await Promise.all([png(192, 192, 0.8, 'icons/icon-192.png'), png(512, 512, 0.8, 'icons/icon-512.png'), png(512, 512, 0.58, 'icons/maskable-512.png'), png(180, 180, 0.78, 'icons/apple-touch-icon.png')])

// Logische schermmaten van iPhones in staande stand.
const screens = [[375, 667, 2], [414, 896, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]]
const links = await Promise.all(screens.map(async ([w, h, r]) => {
  const file = `splash/${w * r}x${h * r}.png`
  await png(w * r, h * r, 0.34, file)
  return `    <link rel="apple-touch-startup-image" href="/${file}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" />`
}))
const html = await readFile(join(ROOT, 'index.html'), 'utf8')
await writeFile(join(ROOT, 'index.html'), html.replace(/<!-- splash:start -->[\s\S]*<!-- splash:end -->/, `<!-- splash:start -->\n${links.join('\n')}\n    <!-- splash:end -->`))
console.log(`Iconen en ${links.length} opstartschermen gemaakt.`)
