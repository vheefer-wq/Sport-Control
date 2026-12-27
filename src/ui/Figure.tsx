import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n/nl.ts'
import { IconButton } from './controls.tsx'
import type { Figure as Handle } from './figure3d.ts'

/** De oefening in 3D: beweegt vanzelf en draait mee met je vinger. Tot het geladen is, en als het niet kan, blijft het stilstaande beeld staan. */
export function Figure({ id, name, still, underBar }: { id: string; name: string; still: string; /** Ruimte vrijlaten voor de balk van de training. */ underBar: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const handle = useRef<Handle | null>(null)
  const [state, setState] = useState<'laden' | 'klaar' | 'mislukt'>('laden')
  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      try {
        const { showFigure } = await import('./figure3d.ts')
        const area = () => (underBar ? { top: (probe.current?.offsetHeight ?? 0) + 14, bottom: 30 } : { top: 0, bottom: 0 })
        const figure = await showFigure(canvas.current!, `${import.meta.env.BASE_URL}oefeningen/`, id, area, stop.signal)
        if (stop.signal.aborted) return figure.destroy()
        handle.current = figure
        setState('klaar')
      } catch { if (!stop.signal.aborted) setState('mislukt') }
    })()
    return () => { stop.abort(); handle.current?.destroy(); handle.current = null }
  }, [id, underBar])
  return (
    <>
      <span ref={probe} className="absolute w-0 pt-safe" aria-hidden="true" />
      {state !== 'klaar' && <img src={still} alt="" className={underBar ? 'media-under-bar' : 'absolute inset-0 size-full object-cover'} />}
      {state !== 'mislukt' && <canvas ref={canvas} role="img" aria-label={t.exercise.figure(name)} className={`absolute inset-0 size-full touch-pan-y cursor-grab transition-opacity duration-300 active:cursor-grabbing ${state === 'klaar' ? '' : 'opacity-0'}`} />}
      {state === 'klaar' && <IconButton icon="draai" label={t.exercise.turn} onClick={() => handle.current?.turn(90)} className={`absolute right-2 text-muted ${underBar ? 'bottom-9' : 'bottom-1'}`} />}
    </>
  )
}
