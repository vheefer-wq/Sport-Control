import { expect, type Page } from '@playwright/test'
import type { Backup } from '../src/data/repo.ts'

/** Eén training per week, op maandag, met drie spiergroepen, verder de standaardkeuzes; geeft het aantal tikken terug. */
export async function onboard(page: Page): Promise<number> {
  await page.goto('/')
  let taps = 0
  const tap = async (name: string) => { await page.getByRole('button', { name, exact: true }).click(); taps++ }
  await tap('Begrepen, begin')
  await expect(page.getByRole('heading', { name: 'Hoe ziet je week eruit?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Volgende', exact: true })).toBeDisabled()
  await page.getByRole('radio', { name: '1', exact: true }).click(); taps++
  for (const muscle of ['Borst', 'Rug', 'Benen']) await tap(muscle)
  await tap('Volgende')
  for (const title of ['Hoeveel doe je?', 'Waar train je?']) {
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
    await tap('Volgende')
  }
  await expect(page.getByRole('heading', { name: 'Hoeveel gewicht?' })).toBeVisible()
  await tap('Naar vandaag')
  await expect(page.getByRole('navigation')).toBeVisible()
  return taps
}

/** Zet de klok op een maandag, zodat de eerste training vandaag is. */
export async function onMonday(page: Page): Promise<void> {
  await page.clock.install({ time: new Date(2026, 5, 15, 10) })
}

export async function startWorkout(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^(Start|Toch nu trainen)$/ }).click()
  await expect(page).toHaveURL(/#\/training/)
}

export const mainButton = (page: Page) => page.getByRole('button', { name: /^(Set klaar|Kies gewicht|Kies band)$/ })

/** Eerste keer: gewicht kiezen via de toetsen. */
export async function chooseWeight(page: Page, digits: string): Promise<void> {
  await page.getByRole('button', { name: 'Kies gewicht' }).click()
  const pad = page.getByRole('dialog')
  for (const d of digits) await pad.getByRole('button', { name: d === ',' ? 'Komma' : d, exact: true }).click()
  await pad.getByRole('button', { name: 'Opslaan' }).click()
  await expect(pad).toBeHidden()
}

export async function importBackup(page: Page, backup: Backup): Promise<void> {
  await page.goto('/#/profiel')
  await page.locator('input[type=file]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
  await page.getByRole('button', { name: 'Vervang alles' }).click()
  await expect(page.getByText('Back-up teruggezet.')).toBeVisible()
}
