import { groupByMuscle } from './session.ts'
import { groupOf, MUSCLES } from './types.ts'
import type { BodyPart, DayKind, Exercise, ExercisePrefs, Experience, Equipment, ISODate, Muscle, Pattern, PlannedExercise, Profile, Program, ProgramDay, Weekday } from './types.ts'

type DaySpec = { kind: DayKind; variant: string | null; index: number; muscles: Muscle[]; weekday?: Weekday }

const UPPER: Muscle[] = ['borst', 'rug', 'schouders', 'biceps', 'triceps']
const LOWER: Muscle[] = ['benen', 'billen', 'buik']
const PUSH: Muscle[] = ['borst', 'schouders', 'triceps']
const PULL: Muscle[] = ['rug', 'biceps']

/** Welke trainingen horen bij dit aantal sportdagen, en welke spiergroepen komen erin voor. */
export function splitFor(daysPerWeek: number): DaySpec[] {
  if (daysPerWeek <= 3) {
    return [
      { kind: 'fullbody', variant: 'A', index: 0, muscles: ['benen', 'borst', 'rug', 'schouders', 'triceps', 'buik'] },
      { kind: 'fullbody', variant: 'B', index: 1, muscles: ['benen', 'billen', 'borst', 'rug', 'schouders', 'biceps'] },
      { kind: 'fullbody', variant: 'C', index: 2, muscles: ['benen', 'borst', 'rug', 'biceps', 'triceps', 'buik'] },
    ]
  }
  if (daysPerWeek === 4) {
    return [
      { kind: 'boven', variant: '1', index: 0, muscles: UPPER }, { kind: 'onder', variant: '1', index: 0, muscles: LOWER },
      { kind: 'boven', variant: '2', index: 1, muscles: UPPER }, { kind: 'onder', variant: '2', index: 1, muscles: LOWER },
    ]
  }
  if (daysPerWeek === 5) {
    return [
      { kind: 'boven', variant: null, index: 0, muscles: UPPER }, { kind: 'onder', variant: null, index: 0, muscles: LOWER },
      { kind: 'push', variant: null, index: 1, muscles: PUSH }, { kind: 'pull', variant: null, index: 1, muscles: PULL },
      { kind: 'benen', variant: null, index: 1, muscles: LOWER },
    ]
  }
  return [0, 1].flatMap((index): DaySpec[] => [
    { kind: 'push', variant: String(index + 1), index, muscles: PUSH }, { kind: 'pull', variant: String(index + 1), index, muscles: PULL },
    { kind: 'benen', variant: String(index + 1), index, muscles: LOWER },
  ])
}

export const fixedId = (weekday: Weekday): string => `eigen-${weekday}`

/** Grote spiergroepen kiezen eerst een beweging. */
const PICK_ORDER: Muscle[] = ['benen', 'billen', 'borst', 'rug', 'schouders', 'triceps', 'biceps', 'buik']

/** Voorstel voor zelf in te delen dagen, gelijk aan wat de app zelf zou kiezen. */
export function proposeDayMuscles(trainingDays: Weekday[]): Partial<Record<Weekday, Muscle[]>> {
  const split = splitFor(trainingDays.length)
  return Object.fromEntries(trainingDays.map((d, i) => [d, MUSCLES.filter((m) => split[i % split.length]!.muscles.includes(m))]))
}

const ownSplit = (trainingDays: Weekday[], chosen: Partial<Record<Weekday, Muscle[]>>): DaySpec[] =>
  trainingDays.flatMap((weekday): DaySpec[] => {
    const muscles = PICK_ORDER.filter((m) => chosen[weekday]?.includes(m))
    return muscles.length === 0 ? [] : [{ kind: 'eigen', variant: null, index: 0, muscles, weekday }]
  })

/** Volgorde van bewegingen per spiergroep, per variant. De eerste krijgt voorrang. */
const PATTERNS: Record<Muscle, Pattern[][]> = {
  borst: [['horizontale-druk', 'schuine-druk', 'fly', 'dip'], ['schuine-druk', 'fly', 'horizontale-druk', 'dip'], ['horizontale-druk', 'fly', 'schuine-druk', 'dip']],
  rug: [['horizontale-trek', 'verticale-trek', 'lat-strek', 'shrug', 'rugstrekking'], ['verticale-trek', 'horizontale-trek', 'lat-strek', 'shrug', 'rugstrekking'], ['horizontale-trek', 'lat-strek', 'verticale-trek', 'shrug', 'rugstrekking']],
  schouders: [['verticale-druk', 'zijwaarts', 'achterste-schouder', 'voorste-schouder'], ['zijwaarts', 'achterste-schouder', 'verticale-druk', 'voorste-schouder']],
  biceps: [['curl', 'hamercurl', 'gestrekte-curl', 'gesteunde-curl'], ['gestrekte-curl', 'hamercurl', 'curl', 'gesteunde-curl'], ['hamercurl', 'curl', 'gesteunde-curl', 'gestrekte-curl']],
  triceps: [['pushdown', 'overhead-extensie', 'liggende-extensie', 'dip', 'smalle-druk'], ['overhead-extensie', 'liggende-extensie', 'pushdown', 'dip', 'smalle-druk']],
  // Voorkant, achterkant en kuiten om en om, zodat elk aantal in balans is.
  benen: [
    ['squat', 'heupscharnier', 'kniestrekking', 'beencurl', 'kuit-gestrekt', 'beenpers', 'lunge', 'kuit-gebogen', 'eenbenig-scharnier', 'zwaai', 'kuit-pers'],
    ['beenpers', 'beencurl', 'lunge', 'heupscharnier', 'kuit-pers', 'kniestrekking', 'squat', 'kuit-gestrekt', 'zwaai', 'eenbenig-scharnier', 'kuit-gebogen'],
    ['squat', 'beencurl', 'lunge', 'heupscharnier', 'kuit-gestrekt', 'kniestrekking', 'beenpers', 'kuit-gebogen', 'eenbenig-scharnier', 'zwaai', 'kuit-pers'],
  ],
  billen: [['heupstoot', 'kickback', 'abductie', 'opstap'], ['heupstoot', 'abductie', 'opstap', 'kickback'], ['opstap', 'heupstoot', 'kickback', 'abductie']],
  buik: [['crunch', 'plank', 'beenheffen', 'rotatie'], ['beenheffen', 'rotatie', 'crunch', 'plank'], ['plank', 'beenheffen', 'rotatie', 'crunch']],
}

/** Zwaarste samengestelde bewegingen eerst, met duwen, trekken en benen om en om. */
const COMPOUND_ORDER: Pattern[] = [
  'squat', 'horizontale-druk', 'horizontale-trek', 'heupscharnier', 'beenpers', 'schuine-druk', 'verticale-trek', 'verticale-druk',
  'heupstoot', 'lunge', 'zwaai', 'eenbenig-scharnier', 'opstap', 'dip', 'smalle-druk',
]

/** Bewegingen die te veel op elkaar lijken om samen in één training te zetten. */
const NEAR_EQUAL: [Pattern, Pattern][] = [['horizontale-druk', 'smalle-druk']]

const LEVEL: Record<Experience, number> = { beginner: 1, gemiddeld: 2, gevorderd: 3 }
const ISOLATION_ORDER: BodyPart[] = ['borst', 'rug', 'schouders', 'quadriceps', 'hamstrings', 'billen', 'triceps', 'biceps', 'kuiten', 'buik']

export const canDo = (exercise: Exercise, equipment: readonly Equipment[]): boolean =>
  exercise.requires.every((group) => group.some((item) => equipment.includes(item)))

export function clashes(a: Pattern, b: Pattern): boolean {
  return a === b || NEAR_EQUAL.some(([x, y]) => (a === x && b === y) || (a === y && b === x))
}

/** Per spiergroep bij elkaar. De groep met de zwaarste oefening eerst, buik achteraan; binnen een groep samengesteld eerst. */
export function sortWorkout<T extends { exerciseId: string; muscle: Muscle }>(items: T[], find: (id: string) => Exercise): T[] {
  const rank = (item: T): number => {
    const e = find(item.exerciseId)
    if (e.primary === 'buik') return 400
    if (e.primary === 'kuiten') return 300
    if (e.type === 'samengesteld') return COMPOUND_ORDER.indexOf(e.pattern)
    return 100 + ISOLATION_ORDER.indexOf(e.primary)
  }
  return groupByMuscle([...items].sort((a, b) => rank(a) - rank(b)))
}

export interface GeneratorInput {
  library: Exercise[]
  profile: Pick<Profile, 'trainingDays' | 'equipment' | 'experience' | 'perMuscle' | 'dayMuscles'>
  prefs?: ExercisePrefs[]
  block?: number
  blockStart: ISODate
  /** Een gewijzigde vaste dag geldt vanaf vandaag. */
  today?: ISODate
  /** Vorig schema: hoofdoefeningen die nog kunnen blijven staan. */
  previous?: Program | null
}

export function generateProgram({ library, profile, prefs = [], block = 0, blockStart, today = blockStart, previous }: GeneratorInput): Program {
  const byId = new Map(library.map((e) => [e.id, e]))
  const pref = new Map(prefs.map((p) => [p.exerciseId, p]))
  const allowed = library.filter((e) => canDo(e, profile.equipment) && !pref.get(e.id)?.excluded)
  const allowedIds = new Set(allowed.map((e) => e.id))
  const used = new Set<string>()
  const maxLevel = LEVEL[profile.experience]

  /** Volg "altijd vervangen", met bescherming tegen kringverwijzingen. */
  const resolve = (exercise: Exercise): Exercise => {
    const seen = new Set<string>()
    let current = exercise
    for (;;) {
      seen.add(current.id)
      const next = pref.get(current.id)?.replacedBy
      const target = next && allowedIds.has(next) ? byId.get(next) : undefined
      if (!target || seen.has(target.id)) return current
      current = target
    }
  }

  /** Bij eigen dagen krijgt een spiergroep die vaker terugkomt telkens andere bewegingen voorop. */
  const turns = new Map<Muscle, number>()
  const own = profile.dayMuscles ? ownSplit(profile.trainingDays, profile.dayMuscles) : []
  const fixed = own.length > 0
  const days = (fixed ? own : splitFor(profile.trainingDays.length)).map((spec): ProgramDay => {
    const id = fixed ? fixedId(spec.weekday!) : `${spec.kind}${spec.variant ? `-${spec.variant.toLowerCase()}` : ''}`
    const before = previous?.days.find((d) => d.id === id)
    const picked: Exercise[] = []
    const exercises: PlannedExercise[] = []
    const shortages: ProgramDay['shortages'] = []

    for (const muscle of spec.muscles) {
      const wanted = profile.perMuscle[muscle]
      const orders = PATTERNS[muscle]
      const turn = fixed ? (turns.get(muscle) ?? 0) : spec.index
      turns.set(muscle, turn + 1)
      const order = orders[turn % orders.length]!
      let found = 0
      // Eerst op niveau; alleen als er te weinig is, ook moeilijkere oefeningen.
      for (const level of [maxLevel, 3]) {
        for (const pattern of order) {
          if (found >= wanted) break
          if (picked.some((p) => clashes(p.pattern, pattern))) continue
          const candidates = allowed.filter((e) => groupOf(e.primary) === muscle && e.pattern === pattern && e.level <= level)
          if (candidates.length === 0) continue
          // Benen krijgen twee hoofdoefeningen: voor- en achterkant.
          const main = found < (muscle === 'benen' ? 2 : 1) && candidates.some((e) => e.type === 'samengesteld')
          const choice = main
            ? pickMain(candidates, block, before?.exercises.find((p) => p.role === 'hoofd' && p.muscle === muscle && candidates.some((e) => e.id === p.exerciseId))?.exerciseId)
            : pickAccessory(candidates, used)
          let final = resolve(choice)
          if (final !== choice && picked.some((p) => p.id === final.id || clashes(p.pattern, final.pattern))) final = choice
          picked.push(final)
          exercises.push({ uid: `${id}:${muscle}:${found}`, exerciseId: final.id, muscle, role: main ? 'hoofd' : 'aanvullend' })
          found++
        }
      }
      // Vraagt de gebruiker om meer dan er verschillende bewegingen zijn, dan ook een tweede variant van een beweging.
      while (found < wanted) {
        const before = found
        for (const pattern of order) {
          if (found >= wanted) break
          const rest = allowed.filter((e) => groupOf(e.primary) === muscle && e.pattern === pattern && !picked.some((p) => p.id === e.id))
          const easy = rest.filter((e) => e.level <= maxLevel)
          if (rest.length === 0) continue
          const choice = pickAccessory(easy.length > 0 ? easy : rest, used)
          const wish = resolve(choice)
          const final = picked.some((p) => p.id === wish.id) ? choice : wish
          picked.push(final)
          exercises.push({ uid: `${id}:${muscle}:${found}`, exerciseId: final.id, muscle, role: 'aanvullend' })
          found++
        }
        if (found === before) break
      }
      if (found < wanted) shortages.push({ muscle, wanted, found })
    }
    for (const p of picked) used.add(p.id)
    const day: ProgramDay = { id, kind: spec.kind, variant: spec.variant, muscles: spec.muscles, shortages, exercises: sortWorkout(exercises, (x) => byId.get(x)!) }
    if (spec.weekday === undefined) return day
    return { ...day, weekday: spec.weekday, since: before?.since && before.muscles.join() === spec.muscles.join() ? before.since : today }
  })

  const ids = days.map((d) => d.id)
  const sameSplit = previous && previous.queue.length === ids.length && previous.queue.every((q) => ids.includes(q))
  const sameMode = previous?.days.some((d) => d.weekday !== undefined) === fixed
  return {
    id: 'huidig', block, blockStart, days,
    queue: sameSplit ? [...previous.queue] : ids,
    dayOverrides: sameMode ? previous!.dayOverrides : {},
    edited: false,
  }
}

/** Basisoefeningen eerst. Een nieuw blok kiest de volgende geschikte. */
function pickMain(candidates: Exercise[], block: number, keep: string | undefined): Exercise {
  const kept = candidates.find((e) => e.id === keep)
  if (kept) return kept
  const sorted = [...candidates].sort((a, b) => a.tier - b.tier)
  const strong = sorted.filter((e) => e.tier <= Math.max(2, sorted[0]!.tier))
  return strong[block % strong.length]!
}

function pickAccessory(candidates: Exercise[], used: Set<string>): Exercise {
  const score = (e: Exercise) => e.tier + (used.has(e.id) ? 10 : 0)
  return [...candidates].sort((a, b) => score(a) - score(b))[0]!
}

/** Drie alternatieven: eerst dezelfde beweging, daarna dezelfde spiergroep. */
export function alternatives(
  exerciseId: string, inWorkout: string[], library: Exercise[], equipment: readonly Equipment[], prefs: ExercisePrefs[], experience: Experience, limit = 3,
): Exercise[] {
  const current = library.find((e) => e.id === exerciseId)
  if (!current) return []
  const excluded = new Set(prefs.filter((p) => p.excluded).map((p) => p.exerciseId))
  const others = inWorkout.filter((id) => id !== exerciseId).map((id) => library.find((e) => e.id === id)).filter((e) => e !== undefined)
  const score = (e: Exercise) =>
    (e.pattern === current.pattern ? 0 : 100) + (e.type === current.type ? 0 : 20) + (e.level > LEVEL[experience] ? 50 : 0) + e.tier
  return library
    .filter((e) => e.primary === current.primary && e.id !== exerciseId && !excluded.has(e.id) && canDo(e, equipment))
    .filter((e) => !others.some((o) => o.id === e.id || clashes(o.pattern, e.pattern)))
    .sort((a, b) => score(a) - score(b))
    .slice(0, limit)
}

/**
 * De volgende oefening bij een tik op vervangen. Alle mogelijkheden staan in een vaste kring, dus doortikken laat ze allemaal zien.
 * Liefst dezelfde spier, een beweging die nog niet in de training zit en niet te moeilijk; anders wat er wel kan.
 */
export function nextExercise(exerciseId: string, inWorkout: string[], library: Exercise[], equipment: readonly Equipment[], prefs: ExercisePrefs[], experience: Experience): Exercise | null {
  const current = library.find((e) => e.id === exerciseId)
  if (!current) return null
  const excluded = new Set(prefs.filter((p) => p.excluded).map((p) => p.exerciseId))
  const others = library.filter((e) => e.id !== exerciseId && inWorkout.includes(e.id))
  const possible = library.filter((e) => e.id !== exerciseId && groupOf(e.primary) === groupOf(current.primary) && !excluded.has(e.id) && canDo(e, equipment) && !others.includes(e))
  const same = (e: Exercise) => e.primary === current.primary
  const fresh = (e: Exercise) => !others.some((o) => clashes(o.pattern, e.pattern))
  const easy = (e: Exercise) => e.level <= LEVEL[experience]
  const pool = [
    possible.filter((e) => same(e) && fresh(e) && easy(e)), possible.filter((e) => same(e) && fresh(e)),
    possible.filter((e) => same(e) && easy(e)), possible.filter(easy), possible,
  ].find((list) => list.length > 0)
  if (!pool) return null
  const patterns = [...new Set(library.map((e) => e.pattern))]
  const rank = (e: Exercise) => (e.type === 'samengesteld' ? 0 : 1e6) + patterns.indexOf(e.pattern) * 1e4 + e.tier * 1e3 + library.indexOf(e)
  const ring = pool.sort((a, b) => rank(a) - rank(b))
  return ring.find((e) => rank(e) > rank(current)) ?? ring[0]!
}

export const BLOCK_WEEKS = 6
