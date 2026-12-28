/** Domeintypes. Geen afhankelijkheden, zodat de engine los te testen en later te synchroniseren is. */

/** De spiergroepen waaruit de gebruiker kiest, in deze volgorde. */
export const MUSCLES = ['borst', 'schouders', 'biceps', 'triceps', 'rug', 'benen', 'billen', 'buik'] as const
export type Muscle = (typeof MUSCLES)[number]

/** Fijnere verdeling, alleen voor het lichaamsbeeld en de keuze van oefeningen. */
export const LEG_PARTS = ['quadriceps', 'hamstrings', 'kuiten'] as const
export type BodyPart = Exclude<Muscle, 'benen'> | (typeof LEG_PARTS)[number]
export const groupOf = (part: BodyPart | Muscle): Muscle => ((LEG_PARTS as readonly string[]).includes(part) ? 'benen' : (part as Muscle))

export const EQUIPMENT = [
  'halterstang', 'ez-stang', 'squatrek', 'vlakke-bank', 'verstelbare-bank', 'dumbbells', 'kettlebells', 'kabelstation',
  'lat-pulldown', 'seated-row', 'chest-press', 'shoulder-press', 'pec-deck', 'leg-press', 'leg-extension', 'leg-curl',
  'calf-raise', 'smith', 'optrekstang', 'dipstang', 'banden',
] as const
export type Equipment = (typeof EQUIPMENT)[number]

/** Bewegingspatroon. Bewust fijn verdeeld: binnen één training komt elk patroon hooguit één keer voor. */
export type Pattern =
  | 'horizontale-druk' | 'schuine-druk' | 'fly' | 'dip'
  | 'horizontale-trek' | 'verticale-trek' | 'lat-strek' | 'rugstrekking' | 'shrug'
  | 'verticale-druk' | 'zijwaarts' | 'achterste-schouder' | 'voorste-schouder'
  | 'curl' | 'hamercurl' | 'gestrekte-curl' | 'gesteunde-curl'
  | 'pushdown' | 'overhead-extensie' | 'smalle-druk' | 'liggende-extensie'
  | 'squat' | 'beenpers' | 'lunge' | 'kniestrekking'
  | 'heupscharnier' | 'eenbenig-scharnier' | 'beencurl' | 'zwaai'
  | 'heupstoot' | 'opstap' | 'kickback' | 'abductie'
  | 'kuit-gestrekt' | 'kuit-gebogen' | 'kuit-pers'
  | 'crunch' | 'beenheffen' | 'plank' | 'rotatie'

/** Bepaalt welke gewichtsstappen gelden. */
export const LOADS = ['halterstang', 'ez-stang', 'smith', 'dumbbells', 'kettlebells', 'kabel', 'machine', 'lichaam', 'banden'] as const
export type Load = (typeof LOADS)[number]
export type WeightMode = 'totaal' | 'per-hand' | 'lichaam' | 'band'
export type Metric = 'herhalingen' | 'seconden'
export type Experience = 'beginner' | 'gemiddeld' | 'gevorderd'

export interface Exercise {
  id: string
  name: string
  primary: BodyPart
  secondary: BodyPart[]
  /** Alles moet aanwezig zijn; binnen een groep volstaat één apparaat. */
  requires: Equipment[][]
  pattern: Pattern
  type: 'samengesteld' | 'isolatie'
  repMin: number
  repMax: number
  metric: Metric
  weightMode: WeightMode
  load: Load
  /** Herhalingen gelden per kant. */
  perSide: boolean
  /** 1 beginner, 2 gemiddeld, 3 gevorderd. */
  level: 1 | 2 | 3
  /** Voorkeur bij het samenstellen, 1 is een basisoefening. */
  tier: 1 | 2 | 3
  cues: string[]
  safety?: string
  /** Map in free-exercise-db, alleen voor de privéversie. */
  photo?: string
}

export interface LoadStep { step: number; min: number; max?: number }
export type LoadSteps = Record<Load, LoadStep>

/** 0 = maandag. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6
export type ISODate = string
export type Duration = 45 | 60 | 75 | 90

/** Zonder herhalingen geldt per oefening het passende bereik. */
export interface MuscleGoal { sets: number; repMin?: number; repMax?: number }

export interface Profile {
  id: 'profiel'
  createdAt: number
  trainingDays: Weekday[]
  experience: Experience
  equipment: Equipment[]
  perMuscle: Record<Muscle, number>
  /** Zelf gekozen spiergroepen per sportdag. null: de app deelt in. */
  dayMuscles: Partial<Record<Weekday, Muscle[]>> | null
  /** Zelf gekozen sets en herhalingen per spiergroep. Zonder keuze geldt de standaard. */
  goals: Partial<Record<Muscle, MuscleGoal>>
  maxMinutes: Duration
  loadSteps: LoadSteps
  sets: number
  restCompound: number
  restIsolation: number
  sound: boolean
  vibration: boolean
  keepAwake: boolean
}

export type DayKind = 'fullbody' | 'boven' | 'onder' | 'push' | 'pull' | 'benen' | 'eigen'

export interface PlannedExercise {
  uid: string
  exerciseId: string
  muscle: Muscle
  role: 'hoofd' | 'aanvullend'
  /** Alleen voor de eerstvolgende keer dat deze training wordt gedaan. */
  onceId?: string
}

export interface ProgramDay {
  id: string
  kind: DayKind
  /** Letter of nummer als dezelfde soort vaker voorkomt. */
  variant: string | null
  muscles: Muscle[]
  /** Vaste dag, alleen bij zelf gekozen spiergroepen. */
  weekday?: Weekday
  /** Vanaf wanneer deze vaste dag geldt. */
  since?: ISODate
  exercises: PlannedExercise[]
  shortages: { muscle: Muscle; wanted: number; found: number }[]
}

export interface Program {
  id: 'huidig'
  blockStart: ISODate
  block: number
  days: ProgramDay[]
  /** Doorlopende rij van trainingen, eerstvolgende vooraan. */
  queue: string[]
  /** Verschoven dagen: true = wel trainen, false = rust. Bij vaste dagen staat er welke training hierheen is verplaatst. */
  dayOverrides: Record<ISODate, boolean | string>
  /** Door de gebruiker aangepast, dus vraag bevestiging voor opnieuw opbouwen. */
  edited: boolean
}

export interface ExercisePrefs {
  exerciseId: string
  sets?: number
  repMin?: number
  repMax?: number
  restSec?: number
  excluded?: boolean
  replacedBy?: string
  /** Stilstand telt pas vanaf dit moment. */
  stallResetAt?: number
  /** Tot dit moment geldt de lichtere week. */
  lightUntil?: number
  /** Zelf ingevuld werkgewicht. Geldt voor trainingen na `startAt`, tot er een resultaat is. */
  startWeight?: number
  startAt?: number
  /** Hoeveel kg één tik op plus of min is bij het invullen. Zonder keuze de stap uit Profiel; het advies blijft daarop rekenen. */
  entryStep?: number
}

export interface ExerciseConfig { sets: number; repMin: number; repMax: number; restSec: number }

export type Reason =
  | { code: 'eerste-keer' }
  | { code: 'eerste-keer-lichaam' }
  | { code: 'eigen-gewicht' }
  | { code: 'omhoog'; sets: number; reps: number; from: number; to: number }
  | { code: 'omhoog-herhalingen'; sets: number; reps: number }
  | { code: 'maximum' }
  | { code: 'gelijk'; total: number; target: number }
  | { code: 'omlaag'; repMin: number; to: number }
  | { code: 'omlaag-minimum'; repMin: number }
  | { code: 'pauze'; days: number; to: number }
  | { code: 'pauze-herhalingen'; days: number }
  | { code: 'stilstand'; sessions: number }
  | { code: 'licht'; to: number }

export interface Advice {
  kind: 'start' | 'omhoog' | 'gelijk' | 'omlaag' | 'pauze' | 'stilstand' | 'licht'
  /** null: de gebruiker kiest zelf een startgewicht. */
  weight: number | null
  /** Doel per werkset. */
  reps: number[]
  reason: Reason
}

export interface SetLog {
  id: string
  sessionId: string
  entryUid: string
  exerciseId: string
  kind: 'werk' | 'opwarm'
  weight: number
  reps: number
  doneAt: number
}

export interface SessionEntry {
  uid: string
  plannedUid: string | null
  exerciseId: string
  muscle: Muscle
  config: ExerciseConfig
  advice: Advice
  status: 'open' | 'klaar' | 'overgeslagen'
  /** Lichtere week: telt niet mee als basis voor het volgende advies. */
  light: boolean
  /** Aangepaste maar nog niet opgeslagen invoer voor de huidige set. */
  draft: { weight?: number; reps?: number } | null
  recordShown: boolean
}

export interface Session {
  id: string
  dayId: string
  dayKind: DayKind
  dayVariant: string | null
  /** Alleen bij zelf gekozen spiergroepen. */
  dayMuscles?: Muscle[]
  startedAt: number
  finishedAt: number | null
  entries: SessionEntry[]
  currentUid: string | null
  restEndsAt: number | null
  restTotal: number
}

/** Alle werksets van één oefening binnen één training. */
export interface ExerciseSession {
  sessionId: string
  date: number
  plannedSets: number
  light: boolean
  sets: { weight: number; reps: number }[]
}
