import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'

interface Drag { from: number; over: number; dy: number; tops: number[]; heights: number[]; settled: boolean; version: unknown }

interface Start { pageY: number; clientY: number; moved: boolean; /** Ligging van de rijen bij het oppakken. */ grid: Drag | null }

const THRESHOLD = 6
/** Zo dicht bij de rand schuift de pagina mee. */
const EDGE = 90

/**
 * Een rij oppakken aan de greep en op een andere rij neerzetten; de twee wisselen van plek.
 * De datums blijven staan, alleen de training beweegt. Zonder beweging telt het als een tik.
 */
export function useDayDrag({ canDrop, version, onDrop }: { canDrop: boolean[]; /** Verandert zodra het nieuwe rooster er is. */ version: unknown; onDrop: (from: number, to: number) => Promise<void> }) {
  const start = useRef<Start | null>(null)
  const suppressClick = useRef(false)
  const frame = useRef(0)
  const [drag, setDrag] = useState<Drag | null>(null)
  // Na het loslaten blijft alles staan tot het nieuwe rooster binnen is, zodat er niets terugspringt.
  const live = drag && !(drag.settled && drag.version !== version) ? drag : null

  const stop = useCallback(() => { cancelAnimationFrame(frame.current); start.current = null }, [])
  useEffect(() => stop, [stop])

  /** Rekent met de laatste vingerpositie, niet met het laatst getekende beeld: snel loslaten telt ook. */
  const place = (s: Start, d: Drag): Drag => {
    const dy = s.clientY + window.scrollY - s.pageY
    const centre = (i: number) => d.tops[i]! + d.heights[i]! / 2
    const middle = centre(d.from) + dy
    const hit = d.tops.reduce((best, _, i) => (Math.abs(centre(i) - middle) < Math.abs(centre(best) - middle) ? i : best), 0)
    return { ...d, dy, over: hit === d.from || canDrop[hit] ? hit : d.from }
  }
  const update = () => {
    const s = start.current
    if (s?.grid) setDrag(place(s, s.grid))
  }
  const scroll = () => {
    const s = start.current
    if (!s?.moved) return
    const low = window.innerHeight - EDGE - 60
    const speed = s.clientY < EDGE ? -7 : s.clientY > low ? 7 : 0
    if (speed) { window.scrollBy(0, speed); update() }
    frame.current = requestAnimationFrame(scroll)
  }

  const handle = (index: number, onTap: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || start.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      suppressClick.current = false
      start.current = { pageY: e.clientY + window.scrollY, clientY: e.clientY, moved: false, grid: null }
    },
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      const s = start.current
      if (!s) return
      s.clientY = e.clientY
      if (!s.moved) {
        if (Math.abs(e.clientY + window.scrollY - s.pageY) < THRESHOLD) return
        s.moved = true
        suppressClick.current = true
        const rows = [...(e.currentTarget.closest('ul')?.children ?? [])].map((row) => row.getBoundingClientRect())
        s.grid = { from: index, over: index, dy: 0, tops: rows.map((r) => r.top + window.scrollY), heights: rows.map((r) => r.height), settled: false, version }
        frame.current = requestAnimationFrame(scroll)
      }
      update()
    },
    onPointerUp: () => {
      const s = start.current
      stop()
      if (!s?.grid) return
      const end = place(s, s.grid)
      if (end.over === end.from) return setDrag(null)
      setDrag({ ...end, dy: end.tops[end.over]! - end.tops[end.from]!, settled: true })
      // Verandert er niets of mislukt het, dan valt alles terug op zijn plek.
      void onDrop(end.from, end.over).finally(() => setTimeout(() => setDrag((d) => (d?.settled ? null : d)), 400))
    },
    onPointerCancel: () => { stop(); setDrag(null) },
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClick: () => { if (!suppressClick.current) onTap(); suppressClick.current = false },
  })

  const style = (i: number): CSSProperties | undefined => {
    if (!live) return undefined
    if (i === live.from) return { transform: `translateY(${live.dy}px)`, transition: live.settled ? 'transform 150ms' : undefined }
    const away = i === live.over && live.over !== live.from
    return { transform: away ? `translateY(${live.tops[live.from]! - live.tops[i]!}px)` : 'none', transition: 'transform 180ms' }
  }

  return { handle, style, active: live !== null, from: live?.from ?? -1, over: live?.over ?? -1 }
}
