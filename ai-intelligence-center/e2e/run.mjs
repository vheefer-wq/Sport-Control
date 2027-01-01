/** Hoofdflows tegen de productiebuild, met een echte Postgres (E2E_DATABASE_URL, een lege database) en een nagebootste inlogserver. */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
const { chromium, devices } = createRequire(import.meta.url)('playwright')

const DB = process.env.E2E_DATABASE_URL
if (!DB || !/localhost|127\.0\.0\.1/.test(DB)) { console.error('Zet E2E_DATABASE_URL op een lege, lokale testdatabase.'); process.exit(1) }
const PORT = 3210, AUTH = 3211, BASE = `http://localhost:${PORT}`, ID = '11111111-1111-4111-8111-111111111111', MAIL = 'test@example.com', SHOTS = process.env.E2E_SHOTS
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), token = (email) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ID, email, exp: Math.floor(Date.now() / 1000) + 3600 })}.${Buffer.from('test').toString('base64url')}`
const person = (email) => ({ id: ID, aud: 'authenticated', role: 'authenticated', email, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() })
const auth = createServer(async (req, res) => {
  let body = ''; for await (const c of req) body += c
  const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)) }
  if (req.url.startsWith('/auth/v1/token')) { const { email, password } = JSON.parse(body); return password === 'goed-wachtwoord' ? send(200, { access_token: token(email), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: person(email) }) : send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) }
  if (req.url.startsWith('/auth/v1/user')) { try { return send(200, person(JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url')).email)) } catch { return send(401, { msg: 'nee' }) } }
  send(200, {})
}).listen(AUTH)
const env = { ...process.env, NODE_ENV: 'production', DATABASE_URL: DB, SUPABASE_URL: `http://localhost:${AUTH}`, SUPABASE_ANON_KEY: 'anon', ALLOWED_EMAILS: MAIL, CRON_SECRET: 'test-geheim-van-minstens-32-tekens!', E2E_USER: ID, AI_API_KEY: '', PORT: String(PORT) }
const seed = spawnSync('npx', ['tsx', '--conditions=react-server', 'e2e/seed.ts'], { env, stdio: 'inherit' }); assert.equal(seed.status, 0, 'testdata klaarzetten')
const app = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env, stdio: ['ignore', 'inherit', 'inherit'] })
let browser, failed = 0
const test = async (name, fn) => { try { await fn(); console.log(`  ok   ${name}`) } catch (e) { failed++; console.log(`  FOUT ${name}\n       ${String(e.message).split('\n').slice(0, 6).join('\n       ')}`) } }
try {
  for (let i = 0; i < 60; i++) { try { await fetch(`${BASE}/login`); break } catch { await new Promise((r) => setTimeout(r, 250)) } }
  const api = (path, method = 'GET', o = {}) => fetch(BASE + path, { method, redirect: 'manual', headers: { 'Content-Type': 'application/json', Origin: BASE, ...o.headers }, body: o.body })
  await test('zonder inloggen is alles dicht', async () => {
    for (const p of ['/', '/modellen', '/nieuws', '/academy', '/instellingen']) { const r = await api(p); assert.equal(r.status, 307, p); assert.match(r.headers.get('location'), /\/login$/) }
    for (const [p, m] of [['/api/sync', 'GET'], ['/api/sync', 'POST'], ['/api/quiz', 'POST'], ['/api/prefs', 'PUT'], ['/api/models/prefs', 'PUT'], ['/api/settings', 'PUT'], ['/api/topics', 'POST'], ['/api/topics', 'DELETE'], ['/api/sources', 'POST'], ['/api/sources', 'DELETE'], ['/api/reports', 'POST'], ['/api/reports', 'PUT'], ['/api/advice', 'POST'], ['/api/assignments', 'POST'], [`/api/events/${ID}`, 'PUT'], [`/api/events/${ID}`, 'POST']]) assert.equal((await api(p, m, { body: m === 'GET' ? undefined : '{}' })).status, 401, `${m} ${p}`)
  })
  await test('de dagelijkse taak vraagt het geheim', async () => { assert.equal((await api('/api/cron/sync')).status, 401); assert.equal((await api('/api/cron/sync', 'GET', { headers: { authorization: 'Bearer fout' } })).status, 401) })
  browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['iPhone 13'], locale: 'nl-NL', timezoneId: 'Europe/Amsterdam' }), page = await ctx.newPage(), errors = []
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of (4|5)\d\d/.test(m.text())) errors.push(m.text()) })
  const login = async (mail, pw) => { await page.goto(`${BASE}/login`); await page.getByLabel('E-mailadres').fill(mail); await page.getByLabel('Wachtwoord').fill(pw); await page.getByRole('button', { name: 'Inloggen' }).click() }
  await test('fout wachtwoord en onbekend adres geven dezelfde melding', async () => { for (const [m, p] of [[MAIL, 'fout'], ['ander@example.com', 'goed-wachtwoord']]) { await login(m, p); await page.getByText('E-mailadres of wachtwoord klopt niet').waitFor() } })
  await test('inloggen opent het dashboard met briefing', async () => { await login(MAIL, 'goed-wachtwoord'); await page.getByRole('heading', { name: 'Mijn AI-overzicht' }).waitFor(); await page.getByRole('heading', { name: 'Daily AI Briefing' }).waitFor(); assert.ok(await page.getByText('Testbericht').count() >= 3); await page.getByRole('heading', { name: 'Mijn dagelijkse leerdoel' }).waitFor() })
  await test('verzoek van een andere website wordt geweigerd', async () => { const r = await ctx.request.put(`${BASE}/api/settings`, { headers: { Origin: 'https://kwaad.example' }, data: {} }); assert.equal(r.status(), 403) })
  await test('bericht openen markeert het als gelezen', async () => { await page.goto(`${BASE}/nieuws`); await page.getByRole('heading', { level: 3 }).first().getByRole('link').click(); await page.getByRole('button', { name: 'Markeer als ongelezen' }).waitFor(); await page.getByText('Wat zijn de beperkingen of risico’s?').waitFor() })
  await test('hetzelfde nieuws uit twee bronnen staat er één keer', async () => { await page.goto(`${BASE}/nieuws?zoek=GPT-91`); await page.getByText('2 berichten').waitFor() })
  await test('zelf een filter: ChatGPT Voice uit, rest blijft', async () => {
    await page.goto(`${BASE}/nieuws/openai`); const s = page.getByRole('switch', { name: /Voice/ }); await s.waitFor({ state: 'attached' }); const n = await page.locator('main h3').count()
    const put = page.waitForResponse((r) => r.url().endsWith('/api/prefs')); await page.locator('label', { has: s }).click(); assert.equal((await put).status(), 200); await page.reload(); assert.equal(await s.isChecked(), false); assert.ok(await page.locator('main h3').count() < n); assert.ok(await page.getByRole('switch', { checked: true }).count() >= 9)
    await page.locator('label', { has: s }).click(); await page.waitForResponse((r) => r.url().endsWith('/api/prefs'))
  })
  await test('model niet volgen en favoriet', async () => {
    await page.goto(`${BASE}/modellen/google/gemini-91`); await page.getByLabel('Gemini 91 volgen').selectOption('niet_volgen'); await page.waitForResponse((r) => r.url().includes('/api/models/prefs')); await page.goto(`${BASE}/modellen?toon=uit`); await page.getByRole('link', { name: 'Gemini 91' }).waitFor()
    await page.goto(`${BASE}/nieuws?zoek=Gemini`); await page.getByText('0 berichten').waitFor()
    await page.goto(`${BASE}/modellen`); await page.getByRole('button', { name: 'Favoriet: GPT-91', exact: true }).click(); await page.waitForResponse((r) => r.url().includes('/api/models/prefs')); await page.goto(`${BASE}/modellen?toon=favoriet`); await page.getByText('1 model', { exact: true }).waitFor()
  })
  await test('modellen vergelijken', async () => { await page.goto(`${BASE}/modellen/vergelijken`); for (const n of ['GPT-91 mini', 'Claude Test 91']) { await page.getByRole('searchbox').fill(n); await page.getByRole('button', { name: new RegExp(`^(★ )?${n}`) }).first().click(); await page.getByRole('button', { name: `Verwijder ${n}` }).waitFor() } await page.getByText('Het sterkst voor').waitFor(); await page.getByRole('cell', { name: '$0,20' }).waitFor() })
  await test('advies voor een probleem', async () => { await page.goto(`${BASE}/modellen/advies`); await page.getByLabel('Wat wil je oplossen?').fill('Ik wil elke dag 200 facturen uit de mail automatisch uitlezen en in ons systeem zetten'); await page.getByRole('button', { name: 'Geef advies' }).click(); await page.getByText('Herkend als:').waitFor(); assert.ok(await page.getByText('/100').count() > 0) })
  await test('vijf vragen beantwoorden', async () => {
    await page.goto(`${BASE}/academy`)
    for (let i = 1; i <= 5; i++) {
      await page.getByRole('button', { name: new RegExp(`^Vraag ${i}`) }).click(); const open = page.getByLabel('Jouw antwoord')
      if (await open.count()) { await open.fill('Dit is mijn antwoord op deze open vraag, lang genoeg.'); await page.getByRole('button', { name: 'Vergelijk met het voorbeeld' }).click(); await page.getByRole('button', { name: 'Goed', exact: true }).click() } else await page.locator('main li button.min-h-12').first().click()
      await page.getByText('Waarom', { exact: true }).waitFor()
    }
    await page.getByText('Klaar voor vandaag.').waitFor(); await page.goto(`${BASE}/academy/kennis`); await page.getByText('/5').first().waitFor()
  })
  await test('praktijkcase inleveren met zelfbeoordeling', async () => { await page.goto(`${BASE}/academy/praktijk`); await page.getByRole('link', { name: 'Ga de uitdaging aan' }).click(); await page.getByLabel('Jouw aanpak').fill('Mijn aanpak is om eerst het proces in kaart te brengen en daarna met een kleine proef te beginnen. '.repeat(2)); await page.getByRole('button', { name: 'Lever in' }).click(); await page.getByRole('group').getByRole('checkbox').first().check(); await page.getByRole('button', { name: 'Bewaar beoordeling' }).click(); await page.getByRole('button', { name: 'Verbeter je aanpak' }).waitFor() })
  await test('eigen onderwerp toevoegen en verwijderen', async () => { await page.goto(`${BASE}/instellingen/onderwerpen`); await page.getByLabel('Nieuw onderwerp').fill('Live vertaling'); await page.getByLabel(/Zoektermen/).fill('live translation'); await page.getByRole('button', { name: 'Onderwerp toevoegen' }).click(); await page.getByText('1 bestaande berichten').or(page.getByText('1 bestaand bericht')).waitFor(); await page.getByRole('button', { name: 'Verwijder onderwerp' }).click(); await page.getByRole('button', { name: 'Tik nogmaals' }).click(); await page.getByText('Zoekt op: live translation').waitFor({ state: 'detached' }) })
  await test('instellingen bewaren', async () => { await page.goto(`${BASE}/instellingen`); await page.getByLabel('Berichten in de dagelijkse briefing').selectOption('5'); await page.getByRole('button', { name: 'Bewaren' }).click(); await page.getByText('Bewaard', { exact: true }).waitFor(); await page.reload(); assert.equal(await page.getByLabel('Berichten in de dagelijkse briefing').inputValue(), '5') })
  await test('fout melden en oplossen', async () => { await page.goto(`${BASE}/modellen/openai/gpt-91`); await page.getByText('Onjuiste informatie melden').click(); await page.getByLabel('Wat klopt er niet?').fill('De prijs klopt niet'); await page.getByRole('button', { name: 'Melding bewaren' }).click(); await page.getByText('Melding bewaard').waitFor(); await page.goto(`${BASE}/instellingen/meldingen`); await page.getByRole('button', { name: 'Markeer als opgelost' }).click(); await page.getByText(/· opgelost/).waitFor() })
  const PAGES = ['/', '/modellen', '/modellen/openai/gpt-91', '/modellen/vergelijken?m=openai/gpt-91&m=anthropic/claude-test-91&m=google/gemini-91', '/modellen/advies', '/modellen/platformen', '/nieuws', '/nieuws/openai', '/nieuws/radar', '/nieuws/kansen', '/nieuws/kennisgraaf', '/academy', '/academy/praktijk', '/academy/kennis', '/instellingen', '/instellingen/onderwerpen', '/instellingen/bronnen', '/instellingen/synchronisatie', '/instellingen/meldingen']
  await test('elke pagina past op telefoon en computer, zonder fouten', async () => {
    if (SHOTS) mkdirSync(SHOTS, { recursive: true })
    const desk = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1, storageState: await ctx.storageState(), timezoneId: 'America/New_York' }), d = await desk.newPage(); d.on('pageerror', (e) => errors.push(`desktop ${e.message}`))
    await Promise.all([[page, 'tel'], [d, 'pc']].map(async ([p, n]) => { for (const path of PAGES) { const r = await p.goto(BASE + path); assert.equal(r.status(), 200, path); await p.waitForLoadState('networkidle'); const wide = await p.evaluate(() => globalThis.document.documentElement.scrollWidth - globalThis.innerWidth); assert.ok(wide <= 0, `${n} ${path} is ${wide}px te breed`); if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}${path.split('?')[0].replaceAll('/', '_')}.png`, fullPage: true }) } }))
    await d.goto(BASE); await d.getByRole('button', { name: 'Lichte weergave' }).click(); await d.reload(); assert.equal(await d.locator('html').getAttribute('data-theme'), 'light'); if (SHOTS) { await d.screenshot({ path: `${SHOTS}/licht_dash.png` }); await d.goto(`${BASE}/nieuws/kennisgraaf`); await d.screenshot({ path: `${SHOTS}/licht_graaf.png` }) }
    assert.deepEqual(errors, [])
  })
  await test('uitloggen sluit de app', async () => { await page.goto(BASE); await page.getByRole('button', { name: 'Uitloggen' }).click(); await page.waitForURL(/login/); await page.goto(`${BASE}/modellen`); assert.match(page.url(), /login/) })
} finally { await browser?.close(); app.kill(); auth.close() }
console.log(failed ? `${failed} mislukt` : 'Alles geslaagd'); process.exit(failed ? 1 : 0)
