import type { ReactNode } from 'react'
import type { Equipment } from '../engine/types.ts'

const PATHS = {
  vandaag: <><path d="M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8" /></>,
  schema: <><path d="M4 6h16M4 12h16M4 18h10" /></>,
  voortgang: <><path d="M4 18l5-6 4 3 7-9M15 6h5v5" /></>,
  gewichten: <><path d="M8.500 10C7 5.500 8.500 3.500 12 3.500s5 2 3.500 6.500" /><path d="M8.300 10h7.400c2 1.300 3.300 3.200 3.300 5.500 0 2-.8 3.700-2 5H7c-1.200-1.300-2-3-2-5 0-2.300 1.300-4.200 3.300-5.500z" /></>,
  greep: <path d="M5 9h14M5 15h14" />,
  profiel: <><circle cx="12" cy="8" r="4" /><path d="M4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6" /></>,
  check: <path d="M4.500 12.500l5 5 10-11" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  back: <path d="M14.500 5l-7 7 7 7" />,
  forward: <path d="M9.500 5l7 7-7 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  up: <path d="M5 14.500l7-7 7 7" />,
  down: <path d="M5 9.500l7 7 7-7" />,
  more: <><circle cx="5" cy="12" r="1.200" fill="currentColor" /><circle cx="12" cy="12" r="1.200" fill="currentColor" /><circle cx="19" cy="12" r="1.200" fill="currentColor" /></>,
  undo: <path d="M9 5L4 10l5 5M4.500 10H14a5.500 5.500 0 010 11h-3" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
  kalender: <path d="M5 6.500h14V20H5zM5 11h14M9 3.500v5M15 3.500v5" />,
  swap: <path d="M4 8h14l-4-4M20 16H6l4 4" />,
  speel: <path d="M8 5.500v13l10.500-6.500z" />,
  pauze: <path d="M9 6v12M15 6v12" />,
  draai: <path d="M4 12c0-2.200 3.600-4 8-4s8 1.800 8 4-3.600 4-8 4h-2M12.500 13L9.500 16l3 3" />,
  skip: <path d="M5 5l9 7-9 7zM19 5v14" />,
  later: <><circle cx="12" cy="12" r="8" /><path d="M12 7.500V12l3 2.500" /></>,
  trash: <path d="M4.500 7h15M9 7V4.500h6V7M7 7l1 13h8l1-13" />,
  shield: <path d="M12 3.500l7.500 3v5c0 4.500-3 7.500-7.500 9-4.500-1.500-7.500-4.500-7.500-9v-5z" />,
  backspace: <path d="M8.500 5.500H20v13H8.500L3 12zM12 9.500l5 5M17 9.500l-5 5" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  )
}

/** Eigen pictogrammen per apparaat, allemaal op hetzelfde raster van 48. */
const GEAR: Record<Equipment, ReactNode> = {
  halterstang: <path d="M3 24h42M10 13v22M15 16v16M38 13v22M33 16v16" />,
  'ez-stang': <path d="M3 24h13l4-5 4 10 4-10 4 5h13M9 16v16M39 16v16" />,
  squatrek: <path d="M12 6v36M36 6v36M12 8h24M7 42h10M31 42h10M4 20h40M7 15v10M41 15v10" />,
  'vlakke-bank': <path d="M6 22h36M6 27h36M6 22v5M42 22v5M13 27v13M35 27v13M9 40h8M31 40h8" />,
  'verstelbare-bank': <path d="M24 31L38 9M20 31h-13M20 31h6M24 31v10M15 41h20M31 20l5 21" />,
  dumbbells: <path d="M17 24h14M12 14v20M17 17v14M31 17v14M36 14v20M7 20v8M41 20v8" />,
  kettlebells: <><path d="M17 20c-3-10 1-13 7-13s10 3 7 13" /><path d="M24 18c8 0 13 5 13 12 0 5-2 9-5 11H16c-3-2-5-6-5-11 0-7 5-12 13-12z" /></>,
  kabelstation: <path d="M10 6v36M5 42h14M10 8h14l12 16M33 22l6 5M29 30l12-9M16 18v18M16 22h6v14h-6" />,
  'lat-pulldown': <path d="M24 5v10M8 20l5-5h22l5 5M16 33h16M24 33v9M17 42h14M18 27h12" />,
  'seated-row': <path d="M6 38h26M12 38v-6h12M40 8v34M40 26H26M26 21v10M35 42h10" />,
  'chest-press': <path d="M12 8v26M12 34h16M20 34v8M12 42h18M20 20h16M36 13v14M12 14h-4" />,
  'shoulder-press': <path d="M24 20v16M16 36h16M24 36v6M14 42h20M10 14h8M30 14h8M14 14v12h20V14M14 8v6M34 8v6" />,
  'pec-deck': <path d="M24 10v24M16 34h16M24 34v8M15 42h18M24 12h-14v6M24 12h14v6M8 18h5v12H8zM35 18h5v12h-5z" />,
  'leg-press': <path d="M6 40h36M8 34l6-14M14 34H8M14 34l18-18M27 9l13 13M36 27l4 13" />,
  'leg-extension': <path d="M10 8l3 20h16M20 28v14M12 42h18M29 28l9 8M35 39l6-6" />,
  'leg-curl': <path d="M5 22h26M12 22v18M26 22v18M8 40h22M31 22l9-9M36 10l7 7" />,
  'calf-raise': <path d="M12 6v36M12 10h22v6M34 16h-8M7 42h34M26 36h15v6M26 42v-6" />,
  smith: <path d="M10 5v38M38 5v38M10 6h28M5 43h38M3 23h42M15 17v12M33 17v12" />,
  optrekstang: <path d="M8 42V10M40 42V10M4 10h40M17 10v5M31 10v5M4 42h8M36 42h8" />,
  dipstang: <path d="M10 42V18h14M38 42V22H26M6 42h8M34 42h8M24 18v5M26 22v5" />,
  banden: <path d="M14 8c-8 0-8 12 0 14s12 4 12 9-3 9 6 9c8 0 8-12 0-14S20 22 20 17s3-9-6-9z" />,
}

export function GearIcon({ gear, size = 44 }: { gear: Equipment; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.800" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {GEAR[gear]}
    </svg>
  )
}

/** Merkteken: twee schuine schijven op een stang. */
export function Mark({ size = 48 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <g fill="var(--color-ink)"><path d="M6 57l3.500-14h82L88 57z" opacity=".32" /><path d="M18 73l11.500-46h13L31 73z" /></g>
      <path d="M48 84l17-68h17L65 84z" fill="var(--color-accent)" />
    </svg>
  )
}
