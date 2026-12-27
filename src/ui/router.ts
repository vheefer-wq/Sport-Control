import { useSyncExternalStore } from 'react'

/** Kleine hash-router: werkt op elke statische host en offline. */
const subscribe = (cb: () => void) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb) }
const read = () => window.location.hash.replace(/^#\/?/, '')

export function useRoute(): string[] {
  const path = useSyncExternalStore(subscribe, read)
  return path.split('/').filter(Boolean).map(decodeURIComponent)
}

export function go(path: string, replace = false): void {
  const hash = `#/${path}`
  if (window.location.hash === hash) return
  if (replace) window.location.replace(hash)
  else window.location.hash = hash
}

/** Terug, met een vaste plek voor wie rechtstreeks op dit scherm opende. */
export function back(fallback: string): void {
  if (window.history.length > 1) window.history.back()
  else go(fallback, true)
}
