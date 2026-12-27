import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { mediaFor } from '../data/media.ts'
import type { Exercise } from '../engine/types.ts'
import { bestCrop, bestView, BodyMap } from './BodyMap.tsx'
import { Figure, SmallFigure } from './Figure.tsx'
import { canShowFigure } from './canShowFigure.ts'

/**
 * Op lage schermen (compactWhenShort) blijven de techniekpunten een tik weg achter Techniek.
 * Het enige punt waar beeld van een oefening vandaan komt.
 * Volgorde: eigen video, privéfoto's, de 3D-figuur (zonder WebGL: begin- en eindbeeld), en anders het lichaam met actieve spieren en techniekpunten.
 */
export function ExerciseMedia({ exercise, variant, className = '', compactWhenShort = false }: { exercise: Exercise; variant: 'hero' | 'thumb'; className?: string; compactWhenShort?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null)
  const still = useReducedMotion()
  const source = failed === exercise.id ? null : mediaFor(exercise)
  const onError = () => setFailed(exercise.id)
  const thumb = variant === 'thumb'

  if (source?.type === 'video') {
    return <video src={source.src} poster={source.poster} onError={onError} className={`object-cover ${className}`} autoPlay={!thumb && !still} loop muted playsInline aria-label={exercise.name} />
  }

  if (source) {
    const img = compactWhenShort ? 'media-under-bar' : 'absolute inset-0 size-full object-cover'
    if (thumb) return <div className={`relative overflow-hidden bg-surface ${className}`}><img src={source.thumb} alt="" loading="lazy" onError={onError} className={img} />{source.figure && !still && canShowFigure() && <SmallFigure key={exercise.id} id={exercise.id} />}</div>
    // Met minder beweging staat de 3D-figuur eerst stil; de afspeelknop laat hem bewegen.
    if (source.figure && canShowFigure()) return <div className={`relative overflow-hidden bg-surface ${className}`}><Figure key={exercise.id} id={exercise.id} name={exercise.name} still={source.start} underBar={compactWhenShort} /></div>
    // Zonder beweging: begin en eind naast elkaar, zodat de oefening leesbaar blijft.
    if (still) {
      return (
        <div role="img" aria-label={exercise.name} className={`grid grid-cols-2 gap-px overflow-hidden bg-bg ${className}`}>
          {[source.start, source.end].map((src) => <img key={src} src={src} alt="" onError={onError} className="size-full min-h-0 object-cover" />)}
        </div>
      )
    }
    return (
      <div role="img" aria-label={exercise.name} className={`relative overflow-hidden bg-surface ${className}`}>
        <img key={source.start} src={source.start} alt="" onError={onError} className={img} />
        <img key={source.end} src={source.end} alt="" onError={onError} className={`frame-end ${img}`} />
      </div>
    )
  }

  if (thumb) {
    return (
      <div className={`flex items-center justify-center overflow-hidden bg-surface ${className}`}>
        <BodyMap primary={[exercise.primary]} secondary={exercise.secondary} view={bestView([exercise.primary])} crop={bestCrop(exercise.primary)} className="size-full" />
      </div>
    )
  }
  return (
    <div className={`flex items-center gap-4 overflow-hidden bg-bg px-5 ${className}`}>
      <BodyMap primary={[exercise.primary]} secondary={exercise.secondary} className={`h-full max-h-[320px] min-w-0 shrink-0 basis-[56%] ${compactWhenShort ? 'short:basis-full' : ''}`} />
      <ul className={`flex min-w-0 flex-1 flex-col gap-2.5 text-[14px] leading-snug text-ink ${compactWhenShort ? 'short:hidden' : ''}`}>
        {exercise.cues.map((cue) => <li key={cue}>{cue}</li>)}
      </ul>
    </div>
  )
}
