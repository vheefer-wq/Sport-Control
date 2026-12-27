import { useReducedMotion } from 'motion/react'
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
  const calm = useReducedMotion() ?? false
  const [playing, setPlaying] = useState(!calm)
  const first = useRef(playing)
  const [round, setRound] = useState(0)
  useEffect(() => {
    const stop = new AbortController()
    void (async () => {
      try {
        const { showFigure } = await import('./figure3d.ts')
        const area = () => (underBar ? { top: (probe.current?.offsetHeight ?? 0) + 14, bottom: 30 } : { top: 0, bottom: 0 })
        const figure = await showFigure(canvas.current!, `${import.meta.env.BASE_URL}oefeningen/`, id, { playing: first.current, area, signal: stop.signal, onLost: () => { setState('laden'); setRound((n) => n + 1) } })
        if (stop.signal.aborted) return figure.destroy()
        handle.current = figure
        setState('klaar')
      } catch { if (!stop.signal.aborted) setState('mislukt') }
    })()
    return () => { stop.abort(); handle.current?.destroy(); handle.current = null }
  }, [id, underBar, round])
  const toggle = () => { first.current = !playing; handle.current?.play(!playing); setPlaying(!playing) }
  return (
    <>
      <span ref={probe} className="absolute w-0 pt-safe" aria-hidden="true" />
      {state !== 'klaar' && <img src={still} alt="" className={underBar ? 'media-under-bar' : 'absolute inset-0 size-full object-cover'} />}
      {state !== 'mislukt' && <canvas key={round} ref={canvas} role="img" aria-label={t.exercise.figure(name)} className={`absolute inset-0 size-full touch-pan-y cursor-grab transition-opacity duration-300 active:cursor-grabbing ${state === 'klaar' ? '' : 'opacity-0'}`} />}
      {state === 'klaar' && <div className={`absolute right-2 flex flex-col text-muted ${underBar ? 'bottom-9' : 'bottom-1'}`}>
        <IconButton icon={playing ? 'pauze' : 'speel'} label={playing ? t.exercise.pause : t.exercise.play} onClick={toggle} />
        <IconButton icon="draai" label={t.exercise.turn} onClick={() => handle.current?.turn(90)} />
      </div>}
    </>
  )
}

/** Klein bewegend beeld in een lijst, over het stilstaande beeld heen zodra het er is. */
export function SmallFigure({ id }: { id: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let stopped = false
    let remove: (() => void) | undefined
    void import('./figure3d.ts').then(({ addSmallFigure }) => { if (!stopped) remove = addSmallFigure(canvas.current!, `${import.meta.env.BASE_URL}oefeningen/`, id, () => setReady(true)) }).catch(() => undefined)
    return () => { stopped = true; remove?.() }
  }, [id])
  return <canvas ref={canvas} aria-hidden="true" className={`absolute inset-0 size-full transition-opacity duration-300 ${ready ? '' : 'opacity-0'}`} />
}
