'use client'
import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
export function ComparePicker({ selected, models }: { selected: string[]; models: { id: string; name: string; provider: string; star: boolean }[] }) {
  const router = useRouter(), [find, setFind] = useState(''), go = (ids: string[]) => router.push(`/modellen/vergelijken?${ids.map((i) => `m=${encodeURIComponent(i)}`).join('&')}`, { scroll: false })
  const hits = models.filter((m) => !selected.includes(m.id) && `${m.name} ${m.provider}`.toLowerCase().includes(find.toLowerCase().trim())).sort((a, b) => Number(b.star) - Number(a.star)).slice(0, 8)
  return <div className="mb-8"><ul className="mb-3 flex flex-wrap gap-2">{selected.map((id) => { const m = models.find((x) => x.id === id); return <li key={id}><button type="button" className="btn" aria-label={`Verwijder ${m?.name}`} onClick={() => go(selected.filter((x) => x !== id))}>{m?.name}<X className="size-4" aria-hidden /></button></li> })}</ul>
    {selected.length < 4 && <div className="max-w-lg"><label className="text-sm">Model toevoegen<input type="search" className="field mt-1" placeholder="Zoek op naam of aanbieder" value={find} onChange={(e) => setFind(e.target.value)} /></label><ul className="mt-2 divide-y divide-line rounded-md border border-line bg-panel">{hits.map((m) => <li key={m.id}><button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-sm hover:bg-raised" onClick={() => { setFind(''); go([...selected, m.id]) }}><span>{m.star && '★ '}{m.name}</span><span className="text-xs text-soft">{m.provider}</span></button></li>)}{!hits.length && <li className="p-3 text-sm text-soft">Geen modellen gevonden</li>}</ul></div>}</div>
}
