import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { importBackup, mainButton, onboard, startWorkout } from './helpers.ts'
import { eightWeeks, ownDays } from './seed.ts'

const SHOTS = process.env.SHOTS
const shot = async (page: Page, name: string, fullPage = false) => {
  if (!SHOTS) return
  mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(450)
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage })
}

/** Geen horizontale scroll, geen afgekapte tekst, geen te kleine tikvlakken. */
async function checkLayout(page: Page, where: string) {
  await page.waitForTimeout(350)
  const problems = await page.evaluate(() => {
    const out: string[] = []
    const width = document.documentElement.clientWidth
    if (document.documentElement.scrollWidth > width) out.push(`horizontale scroll: ${document.documentElement.scrollWidth} > ${width}`)
    const root = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body
    for (const el of root.querySelectorAll<HTMLElement>('h1,h2,h3,p,span,button,li,dd,dt,output')) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0 || el.closest('.sr-only,[aria-hidden=true]')) continue
      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim() !== '')
      const scroller = el.closest('.overflow-x-auto')
      if (direct && !scroller && (r.right > width + 1 || r.left < -1)) out.push(`buiten beeld: "${el.textContent!.trim().slice(0, 40)}" ${Math.round(r.left)}..${Math.round(r.right)}`)
      if (direct && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`afgekapt: "${el.textContent!.trim().slice(0, 40)}"`)
      if (el.tagName === 'BUTTON' && (r.height < 47.5 || r.width < 43.5) && !el.closest('figure')) out.push(`klein tikvlak: "${el.getAttribute('aria-label') ?? el.textContent}" ${Math.round(r.width)}x${Math.round(r.height)}`)
    }
    return out
  })
  expect(problems, where).toEqual([])
}

for (const [width, height] of [[360, 640], [390, 844], [430, 932]] as const) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height } })

    test('onboarding', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('button', { name: 'Begrepen, begin' })).toBeVisible()
      await checkLayout(page, 'welkom')
      await shot(page, `${width}-01-welkom`)
      await page.getByRole('button', { name: 'Begrepen, begin' }).click()
      for (const [i, name] of ['spiergroepen', 'aantallen', 'apparaten', 'gewicht'].entries()) {
        await page.waitForTimeout(350)
        await checkLayout(page, name)
        await shot(page, `${width}-0${i + 2}-${name}`)
        if (i === 0) {
          await page.getByRole('radio', { name: '4', exact: true }).click()
          await checkLayout(page, 'vier trainingen')
          await shot(page, `${width}-02-vier-trainingen`)
          for (const m of ['Borst', 'Schouders', 'Triceps']) await page.getByRole('button', { name: m, exact: true }).click()
          await page.getByRole('radio', { name: '2', exact: true }).click()
          await page.getByRole('button', { name: /Kies spiergroepen$/ }).click()
          for (const m of ['Benen', 'Buik']) await page.getByRole('button', { name: m, exact: true }).click()
          await checkLayout(page, 'spiergroepen gekozen')
          await shot(page, `${width}-02-spiergroepen-gekozen`)
        }
        if (name === 'gewicht') {
          await page.getByRole('button', { name: /^Gewicht voor/ }).first().click()
          await checkLayout(page, 'gewicht invoeren')
          for (const d of '102,5') await page.getByRole('dialog').getByRole('button', { name: d === ',' ? 'Komma' : d, exact: true }).click()
          await page.getByRole('dialog').getByRole('button', { name: 'Opslaan' }).click()
          await checkLayout(page, 'gewicht ingevuld')
          await shot(page, `${width}-05-gewicht-ingevuld`, true)
        } else await page.getByRole('button', { name: 'Volgende', exact: true }).click()
      }
    })

    test('eigen dagen', async ({ page }) => {
      await onboard(page)
      await importBackup(page, await ownDays())
      for (const [path, name] of [['vandaag', '50-eigen-vandaag'], ['schema', '51-eigen-schema'], ['profiel/spiergroepen', '52-eigen-spiergroepen'], ['plan', '53-nieuw-plan']] as const) {
        await page.goto(`/#/${path}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await checkLayout(page, name)
        await shot(page, `${width}-${name}`)
        await shot(page, `${width}-${name}-vol`, true)
      }
      await page.goto('/#/schema')
      await page.getByRole('button', { name: 'Volgende week' }).click()
      await page.getByRole('button', { name: /^Verschuif/ }).first().click()
      await checkLayout(page, 'verschuiven')
      await shot(page, `${width}-55-verschuif`)
      await page.getByRole('radio', { name: 'Elke week' }).click()
      await checkLayout(page, 'elke week')
      await shot(page, `${width}-56-verschuif-week`)
      await page.getByRole('button', { name: 'Sluiten' }).click()
      await page.getByRole('button', { name: /^Woensdag/ }).first().click()
      await checkLayout(page, 'eigen dag')
      await shot(page, `${width}-54-eigen-dag`)
    })

    test('lege app en eerste set', async ({ page }) => {
      await onboard(page)
      await page.goto('/#/voortgang')
      await checkLayout(page, 'voortgang leeg')
      await shot(page, `${width}-10-voortgang-leeg`)
      await page.goto('/#/gewichten')
      await checkLayout(page, 'gewichten leeg')
      await shot(page, `${width}-10-gewichten-leeg`)
      await page.goto('/#/vandaag')
      await startWorkout(page)
      await checkLayout(page, 'eerste set')
      await shot(page, `${width}-11-eerste-set`)
      await page.getByRole('button', { name: 'Kies gewicht' }).click()
      await checkLayout(page, 'toetsen')
      await shot(page, `${width}-12-toetsen`)
    })

    test('alle schermen met 8 weken data', async ({ page }) => {
      test.setTimeout(90_000)
      const backup = await eightWeeks()
      await onboard(page)
      await importBackup(page, backup)
      for (const [path, name] of [['vandaag', '20-vandaag'], ['schema', '21-schema'], ['voortgang', '22-voortgang'], ['gewichten', '22-gewichten'], ['gewichten/bankdrukken', '23-oefening'], ['gewichten/plank', '23-plank'], ['profiel', '24-profiel'], ['profiel/spiergroepen', '25-spiergroepen'], ['profiel/oefeningen', '25-oefeningen'], ['profiel/gewichten', '25-gewichten'], ['profiel/rust', '25-rust'], ['profiel/duur', '25-duur'], [`resultaat/${backup.data.sessions.sort((a, b) => a.startedAt - b.startedAt).at(-1)!.id}`, '30-resultaat']] as const) {
        await page.goto(`/#/${path}`)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        await checkLayout(page, name)
        await shot(page, `${width}-${name}`)
        await shot(page, `${width}-${name}-vol`, true)
      }
      await page.goto('/#/schema')
      await page.getByRole('button', { name: 'Volgende week' }).click()
      await page.getByRole('button', { name: /^Maandag/ }).click()
      await checkLayout(page, 'dag')
      await shot(page, `${width}-26-dag`, true)
      await page.getByRole('button', { name: 'Aanpassen' }).click()
      await checkLayout(page, 'dag aanpassen')
      await shot(page, `${width}-27-dag-aanpassen`)
      await page.getByRole('region').first().getByRole('listitem').first().getByRole('button').first().click()
      await checkLayout(page, 'oefening')
      await shot(page, `${width}-28-oefening-detail`)

      await page.goto('/#/vandaag')
      await startWorkout(page)
      await checkLayout(page, 'training')
      await shot(page, `${width}-40-training`)
      await mainButton(page).click()
      // Per oefening is er hooguit één recordmoment; soms valt dat al bij deze set.
      const record = page.getByText('Nieuw record')
      const early = await record.waitFor({ timeout: 1000 }).then(() => true, () => false)
      if (early) await shot(page, `${width}-45-record`)
      await page.waitForTimeout(2600)
      await checkLayout(page, 'rust')
      await shot(page, `${width}-41-rust`)
      await page.getByRole('button', { name: 'Meer' }).click()
      await checkLayout(page, 'meer')
      await shot(page, `${width}-42-meer`)
      await page.getByRole('button', { name: 'Vervang', exact: true }).click()
      await checkLayout(page, 'vervang')
      await shot(page, `${width}-43-vervang`)
      await page.getByRole('button', { name: 'Sluiten' }).click()
      await page.getByRole('button', { name: 'Oefeningen' }).click()
      await checkLayout(page, 'overzicht')
      await shot(page, `${width}-44-overzicht`)
      await page.getByRole('button', { name: 'Sluiten' }).click()
      // Een extra zware set geeft het recordmoment.
      for (let i = 0; i < 12; i++) await page.getByRole('button', { name: /^(Gewicht|herhalingen) omhoog$/ }).first().click()
      await mainButton(page).click()
      if (!early) { await expect(record).toBeVisible(); await shot(page, `${width}-45-record`) }
    })
  })
}
