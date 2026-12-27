import type { Exercise } from '../engine/types.ts'

export type MediaSource = { type: 'frames'; start: string; end: string } | { type: 'video'; src: string; poster?: string }

/** Eigen video's of illustraties per oefening. Deze gaan altijd voor en zijn ook toegestaan in de openbare build. */
const OWN_MEDIA: Partial<Record<string, MediaSource>> = {}

/** Externe foto's, alleen in de privéversie. */
const PRIVATE_MEDIA = import.meta.env.VITE_PRIVATE_MEDIA === 'true'

export function mediaFor(exercise: Exercise): MediaSource | null {
  const own = OWN_MEDIA[exercise.id]
  if (own) return own
  if (!PRIVATE_MEDIA || !exercise.photo) return null
  const base = `${import.meta.env.BASE_URL}media/${exercise.photo}`
  return { type: 'frames', start: `${base}-0.webp`, end: `${base}-1.webp` }
}
