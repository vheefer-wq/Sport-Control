import { useEffect, useState } from 'react'
import { toISO } from '../engine/dates.ts'

/** Klok die meeloopt en meteen bijwerkt als het scherm weer aangaat. */
export function useNow(active: boolean, interval = 250): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    const first = setTimeout(tick)
    const id = setInterval(tick, interval)
    document.addEventListener('visibilitychange', tick)
    return () => { clearTimeout(first); clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [active, interval])
  return now
}

export const supportsWakeLock = 'wakeLock' in navigator
export const supportsVibration = 'vibrate' in navigator

export function useWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !supportsWakeLock) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (stopped) void lock.release()
      } catch { /* Batterijbesparing kan dit weigeren; de timer blijft kloppen. */ }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => { stopped = true; document.removeEventListener('visibilitychange', request); void lock?.release() }
  }, [enabled])
}

let audio: AudioContext | null = null
/** Browsers staan geluid pas toe na een tik; roep dit aan bij elke hoofdactie. */
export function unlockAudio(): void {
  try {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') void audio.resume()
  } catch { audio = null }
}

export function beep(): void {
  if (!audio || audio.state !== 'running') return
  const start = audio.currentTime
  ;[0, 0.18, 0.36].forEach((offset, i) => {
    const osc = audio!.createOscillator()
    const gain = audio!.createGain()
    osc.frequency.value = i === 2 ? 1175 : 880
    gain.gain.setValueAtTime(0.0001, start + offset)
    gain.gain.exponentialRampToValueAtTime(0.35, start + offset + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + (i === 2 ? 0.3 : 0.13))
    osc.connect(gain).connect(audio!.destination)
    osc.start(start + offset)
    osc.stop(start + offset + 0.32)
  })
}

export function vibrate(pattern: number | number[]): void {
  if (supportsVibration) navigator.vibrate(pattern)
}

/** Vraag de browser om gegevens niet op te ruimen. */
export const requestPersistence = async (): Promise<void> => { try { await navigator.storage?.persist?.() } catch { /* niet ondersteund */ } }

export function download(name: string, type: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** De datum van vandaag, ook als de app over middernacht open blijft staan. */
export function useToday(): string {
  return toISO(useNow(true, 60_000))
}
