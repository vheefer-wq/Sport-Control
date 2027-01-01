import { requireUser } from '@/server/auth'
import { eventsFor } from '@/server/queries'
import { Empty, NEWS_TABS, Page } from '@/ui/base'
import { layout, type GraphEdge, type GraphNode } from '@/core/graph'
import { Graph } from '@/ui/graph'

export const metadata = { title: 'Kennisgraaf' }
export default async function Knowledge() {
  const user = await requireUser(), events = (await eventsFor(user.id, 30)).filter((e) => !e.baseline), nodes = new Map<string, GraphNode>(), edges = new Map<string, GraphEdge>()
  for (const e of events) {
    const here: GraphNode[] = [...(e.provider_id ? [{ id: `p:${e.provider_id}`, name: e.provider_name!, kind: 'bedrijf' as const, href: `/modellen?aanbieder=${e.provider_id}`, count: 0 }] : []), ...e.models.slice(0, 4).map((m) => ({ id: `m:${m.id}`, name: m.name, kind: 'model' as const, href: `/modellen/${m.id}`, count: 0 })), ...e.topics.filter((t) => t.scope === 'algemeen').slice(0, 5).map((t) => ({ id: `t:${t.slug}`, name: t.name, kind: 'onderwerp' as const, href: `/nieuws?onderwerp=${t.slug}`, count: 0 }))]
    for (const n of here) { if (!nodes.has(n.id)) nodes.set(n.id, n); nodes.get(n.id)!.count++ }
    for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) { const [a, b] = [here[i]!.id, here[j]!.id].sort() as [string, string], k = `${a}|${b}`; if (!edges.has(k)) edges.set(k, { a, b, count: 0, events: [] }); const x = edges.get(k)!; x.count++; if (x.events.length < 5) x.events.push({ id: e.id, title: e.title_nl ?? e.title }) }
  }
  const top = (k: string, n: number) => [...nodes.values()].filter((x) => x.kind === k).sort((a, b) => b.count - a.count).slice(0, n), list = [...top('bedrijf', 8), ...top('onderwerp', 11), ...top('model', 11)], ids = new Set(list.map((n) => n.id)), links = [...edges.values()].filter((e) => ids.has(e.a) && ids.has(e.b)).sort((a, b) => b.count - a.count).slice(0, 140)
  return <Page title="Kennisgraaf" intro="Welke bedrijven, modellen en onderwerpen samen in het nieuws komen, in de laatste dertig dagen. Een lijn betekent samen genoemd, niet dat het een het ander veroorzaakt." tabs={NEWS_TABS}>{list.length > 2 ? <Graph nodes={layout(list, links)} edges={links} /> : <Empty title="Nog te weinig verbanden">Na enkele synchronisaties ontstaat hier een beeld.</Empty>}</Page>
}
