import { z } from 'zod'
import { advise, detectTasks, PRIORITIES, TASKS, type Priority } from '@/core/advice'
import { getAi, source } from '@/server/ai'
import { route } from '@/server/api'
import { eventsFor, listModels, loadPreferences } from '@/server/queries'
import { toAdvice } from '@/server/view'

export const maxDuration = 90
const answer = z.object({ advies: z.string(), architectuur: z.string(), stappen: z.array(z.string()), aandachtspunten: z.array(z.string()) })

export const POST = route(z.object({ problem: z.string().trim().min(10).max(2000), priority: z.enum(Object.keys(PRIORITIES) as [Priority, ...Priority[]]), openOnly: z.boolean() }), async ({ user, body }) => {
  const tasks = detectTasks(body.problem), prefs = await loadPreferences(user.id)
  const models = (await listModels(user.id)).filter((m) => m.follow !== 'niet_volgen' && prefs.providers[m.provider_id] !== false)
  const top = advise(models.map(toAdvice), { tasks, priority: body.priority, openOnly: body.openOnly }).slice(0, 5)
  const ids = new Set(top.map((t) => t.model.id))
  const news = (await eventsFor(user.id, 30)).filter((e) => e.models.some((m) => ids.has(m.id))).slice(0, 5)
  const ai = getAi()
  let text: z.infer<typeof answer> | null = null, error: string | null = null
  if (ai && top.length) try {
    text = await ai.generate({ schema: answer, name: 'advies', effort: 'medium', system: 'Je adviseert als AI-architect welk model en welke opzet past. Gebruik voor modellen alleen de gegevens uit de lijst en noem wat onbekend is. Wijs geen algemene winnaar aan: zeg wanneer welk model past.',
      prompt: `Probleem van de gebruiker:\n${source(body.problem)}\n\nPrioriteit: ${PRIORITIES[body.priority]}\n\nKandidaten uit de catalogus:\n${source(JSON.stringify(top))}\n\nRecent nieuws:\n${source(JSON.stringify(news.map((n) => ({ titel: n.title_nl ?? n.title, samenvatting: n.summary_nl }))))}` })
  } catch (e) { console.error('advies', e); error = 'De uitleg van de AI lukte niet. De lijst hieronder klopt wel.' }
  return { tasks: tasks.map((t) => TASKS[t].label), top, text, error, aiReady: !!ai, news: news.map((n) => ({ id: n.id, title: n.title_nl ?? n.title })) }
}, ['advies', 30, 3600])
