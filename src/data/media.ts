import type { Exercise } from '../engine/types.ts'

export type MediaSource = { type: 'frames'; /** Er is een 3D-figuur met deze oefening. */ figure?: boolean; start: string; end: string; /** Dichter op de eindhouding, voor lijsten. */ thumb: string } | { type: 'video'; src: string; poster?: string }

/** Eigen video per oefening. Gaat altijd voor en is ook toegestaan in de openbare build. */
const OWN_MEDIA: Partial<Record<string, MediaSource>> = {}

/** Externe foto's, alleen in de privéversie. */
const PRIVATE_MEDIA = import.meta.env.VITE_PRIVATE_MEDIA === 'true'

export function mediaFor(exercise: Exercise): MediaSource | null {
  const video = OWN_MEDIA[exercise.id]
  if (video) return video
  // Eigen 3D-beelden (tools/beelden), begin- en eindhouding. In de privéversie gaan foto's voor.
  if (PRIVATE_MEDIA && exercise.photo) {
    const photo = `${import.meta.env.BASE_URL}media/${exercise.photo}`
    return { type: 'frames', start: `${photo}-0.webp`, end: `${photo}-1.webp`, thumb: `${photo}-1.webp` }
  }
  const own = `${import.meta.env.BASE_URL}oefeningen/${exercise.id}`
  return { type: 'frames', start: `${own}-0.webp`, end: `${own}-1.webp`, thumb: `${own}-t.webp`, figure: true }
}
