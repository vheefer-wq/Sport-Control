import type { Equipment, LoadSteps } from '../engine/types.ts'
import { EQUIPMENT } from '../engine/types.ts'

export type PresetId = 'sportschool' | 'dumbbells' | 'lichaam'

export const PRESETS: Record<PresetId, Equipment[]> = {
  sportschool: [...EQUIPMENT],
  dumbbells: ['dumbbells', 'verstelbare-bank'],
  lichaam: [],
}

/** min is het lichtste dat bestaat; bij een stang is dat de lege stang. */
export const DEFAULT_STEPS: LoadSteps = {
  halterstang: { step: 2.5, min: 20 },
  'ez-stang': { step: 2.5, min: 10 },
  smith: { step: 2.5, min: 20 },
  dumbbells: { step: 2, min: 2 },
  kettlebells: { step: 4, min: 4 },
  kabel: { step: 5, min: 5 },
  machine: { step: 5, min: 5 },
  lichaam: { step: 2.5, min: 0 },
  banden: { step: 1, min: 1, max: 5 },
}
