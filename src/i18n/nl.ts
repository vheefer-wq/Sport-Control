/** Alle interfaceteksten. Een tweede taal is een tweede bestand met dezelfde vorm. */
import { fromISO, weekdayOf } from '../engine/dates.ts'
import type { FitSuggestion } from '../engine/duration.ts'
import type { Growth, Insight, RecordKind } from '../engine/stats.ts'
import { groupOf, MUSCLES } from '../engine/types.ts'
import type { Advice, BodyPart, DayKind, Equipment, Exercise, Experience, ISODate, Load, Muscle, Reason, Weekday } from '../engine/types.ts'

const decimal = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 })
export const num = (n: number): string => decimal.format(n)
const whole = (n: number): string => new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 }).format(n)
const plural = (n: number, one: string, many: string) => `${num(n)} ${n === 1 ? one : many}`

export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const muscles: Record<Muscle, string> = { borst: 'Borst', schouders: 'Schouders', biceps: 'Biceps', triceps: 'Triceps', rug: 'Rug', benen: 'Benen', billen: 'Billen', buik: 'Buik' }
const kinds: Record<DayKind, string> = { fullbody: 'Full body', boven: 'Boven', onder: 'Onder', push: 'Push', pull: 'Pull', benen: 'Benen', eigen: 'Training' }
const weekdays = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag'] as const
const weekdaysShort = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'] as const
const months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'] as const

const equipment: Record<Equipment, string> = {
  halterstang: 'Halterstang', 'ez-stang': 'EZ-stang', squatrek: 'Squatrek', 'vlakke-bank': 'Vlakke bank', 'verstelbare-bank': 'Verstelbare bank',
  dumbbells: 'Dumbbells', kettlebells: 'Kettlebells', kabelstation: 'Kabelstation', 'lat-pulldown': 'Lat pulldown', 'seated-row': 'Seated row',
  'chest-press': 'Chest press', 'shoulder-press': 'Shoulder press', 'pec-deck': 'Pec deck', 'leg-press': 'Leg press', 'leg-extension': 'Leg extension',
  'leg-curl': 'Leg curl', 'calf-raise': 'Calf raise', smith: 'Smith machine', optrekstang: 'Optrekstang', dipstang: 'Dipstang', banden: 'Weerstands\u00ADbanden',
}
const loads: Record<Load, string> = {
  halterstang: 'Halterstang', 'ez-stang': 'EZ-stang', smith: 'Smith machine', dumbbells: 'Dumbbells', kettlebells: 'Kettlebells', kabel: 'Kabel',
  machine: 'Machines', lichaam: 'Extra gewicht', banden: 'Weerstandsbanden',
}

const isTime = (e: Exercise) => e.metric === 'seconden'
const isBar = (e: Exercise) => e.load === 'halterstang' || e.load === 'ez-stang' || e.load === 'smith'

/** Gewicht in tekst, altijd met eenheid. */
function weight(e: Exercise, w: number): string {
  if (e.weightMode === 'band') return `band ${num(w)}`
  if (e.weightMode === 'lichaam') return w > 0 ? `+${num(w)} kg` : 'lichaamsgewicht'
  return `${num(w)} kg`
}
/** Korte notatie van één set: 60 x 8. */
function setShort(e: Exercise, w: number, reps: number): string {
  const r = isTime(e) ? `${reps} s` : String(reps)
  if (e.weightMode === 'band') return `B${num(w)} x ${r}`
  if (e.weightMode === 'lichaam') return w > 0 ? `+${num(w)} x ${r}` : r
  return `${num(w)} x ${r}`
}

/** Vorige sets samengevat: "60 kg x 10, 9, 8" of per set als het gewicht verschilt. */
function setsSummary(e: Exercise, sets: { weight: number; reps: number }[]): string {
  const first = sets[0]
  if (!first) return ''
  if (sets.every((s) => s.weight === first.weight)) {
    const reps = sets.map((s) => s.reps).join(', ')
    if (e.weightMode === 'lichaam' && first.weight === 0) return isTime(e) ? `${reps} s` : reps
    return `${weight(e, first.weight)} x ${reps}${isTime(e) ? ' s' : ''}`
  }
  return sets.map((s) => setShort(e, s.weight, s.reps)).join(', ')
}

function reason(e: Exercise, r: Reason): string {
  const unit = isTime(e) ? 'seconden' : 'herhalingen'
  switch (r.code) {
    case 'eerste-keer': return e.weightMode === 'band'
      ? `Eerste keer: kies een band waarbij je nog ongeveer 2 ${unit} over hebt.`
      : `Eerste keer: kies een gewicht waarbij je nog ongeveer 2 ${unit} over hebt.`
    case 'eerste-keer-lichaam': return `Eerste keer: stop als je nog ongeveer ${isTime(e) ? '5 seconden' : '2 herhalingen'} over hebt.`
    case 'eigen-gewicht': return 'Dit gewicht heb je zelf ingevuld.'
    case 'omhoog': return e.weightMode === 'band'
      ? `Vorige keer ${r.sets} x ${r.reps} gehaald, dus een zwaardere band.`
      : `Vorige keer ${r.sets} x ${r.reps} gehaald, dus ${num(Math.round((r.to - r.from) * 100) / 100)} kg erbij${e.weightMode === 'per-hand' ? ' per hand' : ''}.`
    case 'omhoog-herhalingen': return `Vorige keer ${r.sets} x ${r.reps} gehaald, dus ${isTime(e) ? '5 seconden' : '1 herhaling'} per set erbij.`
    case 'maximum': return `Zwaarder kan hier niet, dus ${isTime(e) ? '5 seconden' : '1 herhaling'} per set erbij.`
    case 'gelijk': return `Toen ${r.total} ${unit} in totaal. Mik nu op ${r.target}.`
    case 'omlaag': return `Twee keer minder dan ${r.repMin} ${unit}, dus ongeveer 10% lager.`
    case 'omlaag-minimum': return `Twee keer minder dan ${r.repMin} ${unit}. Dit is het lichtste gewicht, dus bouw op in ${unit}.`
    case 'pauze': return `${r.days} dagen niet gedaan, dus ongeveer 10% lager.`
    case 'pauze-herhalingen': return `${r.days} dagen niet gedaan, dus iets minder ${unit}.`
    case 'stilstand': return `${r.sessions} trainingen zonder verbetering.`
    case 'licht': return 'Lichtere week: ongeveer 10% lager.'
  }
}

/** "Bankdrukken" midden in een zin blijft een naam, dus geen hoofdletterwijziging. */
function fit(s: FitSuggestion): string {
  switch (s.type) {
    case 'spiergroep': return `Zet ${muscles[s.muscle].toLowerCase()} op ${s.to}. Dan duurt je langste training ongeveer ${s.minutes} minuten.`
    case 'alles': return `Zet alles op ${s.to}. Dan duurt je langste training ongeveer ${s.minutes} minuten.`
    case 'duur': return `Kies ${s.to} minuten. Je langste training duurt ongeveer ${s.minutes} minuten.`
    case 'alles-en-duur': return `Zet alles op ${s.to} en kies ${s.duration} minuten.`
  }
}

const dayMonth = (iso: ISODate) => `${fromISO(iso).getDate()} ${months[fromISO(iso).getMonth()]!.slice(0, 3)}`
type AnyMuscle = Muscle | BodyPart
type DayLike = { kind: DayKind; variant: string | null; muscles?: Muscle[] }
const list = (items: string[]): string => (items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} en ${items.at(-1)}`)
/** Zelf gekozen spiergroepen: tot drie bij naam, daarboven een korte naam die klopt. */
function ownName(chosen: Muscle[]): string {
  const names = MUSCLES.filter((m) => chosen.includes(m)).map((m, i) => (i === 0 ? muscles[m] : muscles[m].toLowerCase()))
  if (names.length <= 3) return list(names)
  return chosen.includes('benen') || chosen.includes('billen') ? kinds.fullbody : kinds.boven
}
const dayName = (d: DayLike): string => (d.kind === 'eigen' && d.muscles?.length ? ownName(d.muscles) : d.variant ? `${kinds[d.kind]} ${d.variant}` : kinds[d.kind])
const groups = (m: AnyMuscle[]): Muscle[] => [...new Set(m.map(groupOf))]
const muscleList = (m: AnyMuscle[]): string => groups(m).map((x) => muscles[x]).join(', ')

export const t = {
  app: 'Sport Control',
  muscle: (m: AnyMuscle) => muscles[groupOf(m)],
  muscleList,
  /** Meehelpende spiergroepen, zonder de hoofdgroep. */
  helping: (e: Exercise) => muscleList(e.secondary.filter((m) => groupOf(m) !== groupOf(e.primary))),
  equipment: (e: Equipment) => equipment[e],
  load: (l: Load) => loads[l],
  dayName,
  /** Voor grote titels: letter of nummer breekt nooit los af. */
  dayTitle: (d: DayLike) => (d.variant ? dayName(d).replace(/ (\S+)$/, '\u00A0$1') : dayName(d)),
  weekday: (d: Weekday) => weekdays[d],
  weekdayShort: (d: Weekday) => weekdaysShort[d],
  date: (iso: ISODate) => `${weekdays[weekdayOf(iso)]} ${fromISO(iso).getDate()} ${months[fromISO(iso).getMonth()]}`,
  dateShort: (iso: ISODate) => `${fromISO(iso).getDate()} ${months[fromISO(iso).getMonth()]!.slice(0, 3)}`,
  dateYear: (iso: ISODate) => `${fromISO(iso).getDate()} ${months[fromISO(iso).getMonth()]!.slice(0, 3)} ${fromISO(iso).getFullYear()}`,
  minutes: (n: number) => `${n} min`,
  about: (n: number) => `ongeveer ${n} min`,
  exercises: (n: number) => plural(n, 'oefening', 'oefeningen'),
  sets: (n: number) => plural(n, 'set', 'sets'),
  bodyLabel: (primary: AnyMuscle[], secondary: AnyMuscle[]) => {
    const p = groups(primary)
    const s = groups(secondary).filter((m) => !p.includes(m))
    const names = (m: Muscle[]) => list(m.map((x) => muscles[x].toLowerCase()))
    return p.length === 0 && s.length === 0 ? 'Lichaam' : `Lichaam. ${p.length ? `Vol: ${names(p)}.` : ''}${s.length ? ` Gedempt: ${names(s)}.` : ''}`
  },
  weight, setShort, setsSummary, reason, fit, clock,
  close: 'Sluiten', back: 'Terug', cancel: 'Annuleren', save: 'Opslaan', next: 'Volgende', done: 'Klaar', remove: 'Verwijderen', yes: 'Ja',
  loading: 'Laden', comma: 'Komma',
  tabs: { vandaag: 'Vandaag', schema: 'Schema', gewichten: 'Gewichten', voortgang: 'Voortgang', profiel: 'Profiel', label: 'Hoofdmenu' },

  experience: {
    beginner: ['Beginner', 'Minder dan een jaar training'],
    gemiddeld: ['Gemiddeld', 'Een tot drie jaar regelmatig'],
    gevorderd: ['Gevorderd', 'Meer dan drie jaar regelmatig'],
  } satisfies Record<Experience, [string, string]>,
  presets: {
    sportschool: ['Volledige sportschool', 'Vrije gewichten, kabels en machines'],
    dumbbells: ['Thuis met dumbbells', 'Dumbbells en een verstelbare bank'],
    lichaam: ['Alleen lichaamsgewicht', 'Geen apparaten nodig'],
  },

  onboarding: {
    progress: (n: number, total: number) => `Stap ${n} van ${total}`,
    welcome: 'Weet wat je traint.',
    welcomeText: 'Kies je spiergroepen per dag. Dan je oefeningen, sets, herhalingen en gewicht. Alles blijft op dit toestel.',
    safetyTitle: 'Eerst dit',
    safety: 'Stop bij pijn. Heb je een blessure of medische klacht, overleg dan eerst met een arts of fysiotherapeut. Deze app geeft geen medisch advies.',
    begin: 'Begrepen, begin',
    days: 'Wanneer train je?', daysCount: (n: number) => `${plural(n, 'dag', 'dagen')} per week`,
    daysNone: 'Kies minstens 1 dag.',
    muscles: 'Hoe ziet je week eruit?', musclesHint: 'Kies hoe vaak je sport. Kies daarna per dag je spiergroepen.', timesPerWeek: 'Keer per week', trainingNumber: (n: number) => `Training ${n}`, musclesEmpty: 'Kies spiergroepen', otherDay: 'Andere dag', makeRest: 'Maak rustdag', musclesMode: 'Wie deelt in?', musclesOwn: 'Ik kies zelf', musclesAuto: 'App kiest',
    musclesOwnHint: 'Elke training hoort bij zijn eigen dag. Verschuiven kan altijd, en wat je mist blijft klaarstaan.', musclesAutoHint: 'De app verdeelt alle spiergroepen over je sportdagen. Mis je een dag, dan schuift de training door.',
    musclesUnused: (m: Muscle[]) => `Deze week niet aan bod: ${list(m.map((x) => muscles[x].toLowerCase()))}.`,
    equipment: 'Waar train je?', equipmentHint: 'Kies een basis. Tik daaronder weg wat er niet is.', equipmentCount: (n: number) => (n === 0 ? 'Alleen lichaamsgewicht' : `${plural(n, 'apparaat', 'apparaten')} gekozen`),
    counts: 'Hoeveel doe je?', countsHint: 'Per spiergroep, per training.', exercisesLabel: 'Oefeningen', perMuscle: 'Oefeningen per spiergroep', setsLabel: 'Sets', repsLabel: 'Herhalingen', repsMixed: 'Mix',
    countsLine: (exercises: number, sets: number, reps: string | null) => `${plural(exercises, 'oefening', 'oefeningen')}, ${reps === null ? plural(sets, 'set', 'sets') : `${sets} x ${reps}`}`,
    repsRange: (min: number, max: number) => (min === max ? String(min) : `${min}-${max}`),
    forAll: 'Gebruik voor alle spiergroepen', timeHint: 'Oefeningen op tijd, zoals plank, gaan in seconden.',
    weights: 'Hoeveel gewicht?', weightsHint: 'Dit is je plan. Vul in wat je nu tilt. Weet je het niet? Laat het leeg, dan vraagt de app het bij je eerste set.', weightEmpty: 'Vul in', weightLabel: (name: string, value: string | null) => `Gewicht voor ${name}: ${value ?? 'nog leeg'}`, noWeight: 'zonder gewicht',
    longest: 'Langste training', fits: 'Past binnen je tijd.', tooLong: (min: number) => `Dit duurt ${min} minuten langer dan je wilt.`, apply: 'Pas aan', keepAnyway: 'Ga je zo door, dan blijven alle oefeningen staan.',
    finish: 'Naar vandaag',
    shortage: (m: Muscle, found: number) => `${muscles[m]}: met jouw apparaten ${found === 0 ? 'geen passende oefening' : `${plural(found, 'oefening', 'oefeningen')} mogelijk`}.`,
    fewer: (m: string) => `Minder ${m.toLowerCase()}`, more: (m: string) => `Meer ${m.toLowerCase()}`,
  },

  today: {
    start: 'Start', resume: 'Ga verder', rest: 'Rust', restNext: (day: string, name: string) => `${day}: ${name}`, trainAnyway: 'Toch nu trainen',
    done: 'Klaar', doneText: (name: string) => `${name} zit erop.`, viewResult: 'Bekijk resultaat', next: 'Volgende training', tomorrow: 'Morgen',
    busy: (done: number, total: number) => `${done} van ${total} oefeningen klaar`, once: 'Alleen vandaag',
    noDay: 'Geen sportdag gepland', openTitle: 'Nog open', openStart: 'Start', openLabel: (name: string) => `Start ${name}`,
  },

  log: { title: 'Wat heb je gedaan?', done: 'Gedaan', doneTitle: 'Gedaan', edit: 'Tik op een set om hem te verbeteren.', setsLeft: 'Sets die nog open staan', set: (n: number) => `Set ${n}`, choose: 'Kies een set', copied: 'De volgende sets nemen dit over tot je ze zelf aanpast.', step: 'Stap per tik', stepOption: (kg: number) => `${num(kg)} kg` },

  workout: {
    done: 'Set klaar', warmupDone: 'Opwarmset klaar', chooseWeight: 'Kies gewicht', chooseBand: 'Kies band', saved: 'Opgeslagen',
    setOf: (n: number, total: number) => `Set ${n} van ${total}`, warmup: 'Opwarmset', warmupOff: 'Terug naar werkset', warmupHint: 'Telt niet mee in volume, records of adviezen.',
    lastTime: 'Vorige keer', firstTime: 'Nog geen resultaat', perSide: 'per kant', reps: 'herhalingen', seconds: 'seconden',
    rest: 'Rust', restOver: 'Rust voorbij', skipRest: 'Overslaan', plus15: '+15 s', minus15: '-15 s', plus15Label: '15 seconden langer rusten', minus15Label: '15 seconden korter rusten',
    pause: 'Terug naar Vandaag, training blijft bewaard', overview: 'Oefeningen', overviewOf: (n: number, total: number) => `${n} van ${total}`, more: 'Meer',
    technique: 'Techniek', safety: 'Veilig', replace: 'Vervang', skip: 'Sla over', skipped: 'Overgeslagen', later: 'Later doen', addSet: 'Set erbij', removeSet: 'Set minder',
    undo: 'Maak laatste set ongedaan', editSet: (n: number) => `Set ${n} aanpassen`, editWarmup: 'Opwarmset aanpassen', deleteSet: 'Verwijder set', warmupShort: 'W',
    finish: 'Training afronden', finishEarly: 'Nu afronden', finishEarlyText: 'Wat je hebt gedaan blijft bewaard. Open oefeningen tellen niet mee.', discard: 'Training weggooien', discardText: 'Alle sets van deze training verdwijnen.',
    allDone: 'Alles gedaan', allDoneText: 'Controleer je sets of rond af.', record: 'Nieuw record', current: 'Nu', open: 'Open', complete: 'Klaar', moveUp: (n: string) => `${n} naar voren`, moveDown: (n: string) => `${n} naar achteren`, goTo: (n: string) => `Ga naar ${n}`, showSets: (n: string) => `Sets van ${n}`,
    stallTitle: 'Tijd voor iets anders?', stallOptions: 'Opties', lighter: 'Lichtere week', other: 'Andere oefening', keepGoing: 'Ga zo door',
    startClock: 'Start klok', stopClock: 'Stop', lower: (what: string) => `${what} omlaag`, raise: (what: string) => `${what} omhoog`, edit: (what: string, value: string) => `${what}: ${value}. Tik om in te voeren.`, weight: 'Gewicht', band: 'Band', extra: 'Extra gewicht',
    recordValue: (e: Exercise, kind: RecordKind, w: number, reps: number, e1rm: number | null) =>
      kind === 'gewicht' ? weight(e, w) : kind === '1rm' ? `${whole(e1rm ?? 0)} kg` : `${reps} ${isTime(e) ? 's' : 'x'}`,
    recordKind: (kind: RecordKind, e: Exercise) => (kind === 'gewicht' ? (e.weightMode === 'band' ? 'Zwaarste band' : 'Zwaarste gewicht') : kind === '1rm' ? 'Geschat 1RM' : isTime(e) ? 'Langste tijd' : 'Meeste herhalingen'),
    weightUnit: (e: Exercise): string => {
      if (e.weightMode === 'band') return 'sterkte 1 tot 5'
      if (e.weightMode === 'lichaam') return 'kg extra'
      if (e.weightMode === 'per-hand') return 'kg per hand'
      if (e.load === 'dumbbells') return 'kg, 1 gewicht'
      if (e.load === 'kettlebells') return 'kg, 1 kettlebell'
      return isBar(e) ? 'kg totaal, met stang' : 'kg totaal'
    },
    repsUnit: (e: Exercise) => `${isTime(e) ? 'seconden' : 'herhalingen'}${e.perSide ? ' per kant' : ''}`,
    outOfRange: (min: string, max: string) => `Kies ${min} tot ${max}.`,
  },

  replace: {
    swapped: (from: string, to: string) => `${from} is nu ${to}`, undo: 'Terug',
    title: (name: string) => `Vervang ${name}`, pick: 'Zelfde spiergroep en beweging waar dat kan.', none: 'Met jouw apparaten is er geen alternatief dat nog niet in deze training zit.',
    fewer: 'Meer alternatieven zijn er niet met jouw apparaten.',
    scope: 'Hoe lang?', today: 'Alleen vandaag', always: 'Altijd', never: (name: string) => 'Nooit meer tonen: ' + name,
    todayHint: 'Volgende keer staat de oude oefening er weer.', alwaysHint: 'In elke training van je schema.', neverHint: 'Terugzetten kan in Profiel.',
  },

  summary: {
    title: 'Klaar', duration: 'Minuten', sets: 'Sets', volume: 'Volume in kg', records: 'Nieuwe records', noRecords: 'Geen nieuwe records.', up: 'Volgende keer omhoog', noUp: 'Volgende keer zelfde gewichten, 1 herhaling meer.', firstDone: 'Je startgewichten staan vast. Vanaf nu rekent de app met je echte cijfers.',
    all: 'Alle sets', close: 'Naar vandaag', previousBest: (v: string) => `was ${v}`,
  },

  move: {
    button: 'Verschuif', title: (name: string) => `Verschuif ${name.toLowerCase()}`, how: 'Hoe lang?', once: 'Alleen deze keer', weekly: 'Elke week',
    free: 'Vrij', pushes: (name: string) => `${name} schuift door`, swaps: (name: string) => `Wisselt met ${name.toLowerCase()}`,
    skip: 'Sla deze keer over', rest: 'Rust op deze dag', reset: 'Terug naar vast rooster', drag: 'Sleep een training aan de streepjes naar een andere dag.', undo: 'Terug',
    moved: (name: string, day: Weekday) => `${name}: ${weekdays[day].toLowerCase()}`, movedWeekly: (name: string, day: Weekday) => `${name}: voortaan op ${weekdays[day].toLowerCase()}`,
  },

  schema: {
    title: 'Schema', view: 'Weergave', week: 'Week', day: 'Dag', thisWeek: 'Deze week', nextWeek: 'Volgende week', open: 'Nog open', range: (from: ISODate, to: ISODate) => `${dayMonth(from)} tot en met ${dayMonth(to)}`, previous: 'Vorige week', following: 'Volgende week', rest: 'Rust', done: 'Gedaan', today: 'Vandaag',
    volume: 'Sets per week', volumeHint: 'Volgens je schema. Doel: 10 tot 20 per spiergroep.', volumeLow: (names: string) => `Weinig sets voor ${names}. Een extra oefening of sportdag helpt.`, volumeHigh: (names: string) => `Veel sets voor ${names}. Minder is hier waarschijnlijk genoeg.`,
    status: { 'veel-te-laag': 'weinig', laag: 'iets laag', goed: 'goed', hoog: 'iets hoog', 'veel-te-hoog': 'veel' },
    first: 'Doe deze eerst', trainNow: 'Start deze training', add: 'Oefening toevoegen', addTitle: 'Kies een oefening', shortage: 'Minder dan gekozen', edit: 'Aanpassen', editDone: 'Klaar met aanpassen',
    restDay: 'Rustdag', restText: 'Geen training gepland.', planHere: 'Verplaats een training hierheen', past: 'Geen training gedaan.',
    blockTitle: '6 weken met deze hoofdoefeningen', blockText: 'Kies nieuwe hoofdoefeningen of houd deze nog 6 weken.', blockRenew: 'Vernieuw', blockKeep: 'Houd deze',
    lastExercise: 'Een training heeft minstens 1 oefening nodig.', noneLeft: 'Alles wat kan zit al in deze training.', tooLong: (min: number, max: number) => `Ongeveer ${min} minuten. Dat is langer dan je maximum van ${max}.`,
  },

  exercise: {
    sets: 'Sets', repMin: 'Herhalingen vanaf', repMax: 'Herhalingen tot', secMin: 'Seconden vanaf', secMax: 'Seconden tot', rest: 'Rust', reset: 'Terug naar standaard', history: 'Bekijk voortgang', needs: 'Nodig', none: 'Geen apparaten',
    figure: (name: string) => `${name} in 3D. Veeg opzij om te draaien.`, turn: 'Draai de figuur', play: 'Speel de beweging af', pause: 'Zet de beweging stil',
    main: 'Hoofdoefening', primary: 'Vooral', secondary: 'Ook', settings: 'Instellingen voor deze oefening',
    plan: (e: Exercise, sets: number, min: number, max: number) => `${sets} x ${min === max ? min : `${min} tot ${max}`}${isTime(e) ? ' s' : ''}`,
  },

  weights: {
    title: 'Gewichten',
    headline: (up: number, total: number) => (total === 0 ? 'Nog geen groei te zien' : up === 0 ? 'Nog niets zwaarder' : `${up} van ${plural(total, 'oefening', 'oefeningen')} omhoog`),
    hint: (total: number) => (total === 0 ? 'Na 2 trainingen met dezelfde oefening zie je hier hoeveel je groeit.' : 'Eerste training in deze periode vergeleken met je laatste.'),
    start: 'Start', now: 'Nu', growth: 'Groei', next: 'Volgende keer', steady: 'Gelijk', notYet: 'Nog niet gedaan',
    delta: (e: Exercise, g: Growth) => {
      if (g.delta === 0) return 'Gelijk'
      const n = `${g.delta > 0 ? '+' : '-'}${num(Math.abs(g.delta))}`
      return g.unit === 'aantal' ? `${n}${isTime(e) ? ' s' : ' x'}` : e.weightMode === 'band' ? `${n} band` : `${n} kg`
    },
    percent: (p: number) => `${p > 0 ? '+' : p < 0 ? '-' : ''}${Math.abs(p)}%`,
    value: (e: Exercise, unit: Growth['unit'], v: number) => (unit === 'aantal' ? `${v}${isTime(e) ? ' s' : ' x'}` : weight(e, v)),
    fromTo: (e: Exercise, g: Growth) => (g.unit === 'gewicht' && e.weightMode !== 'band' ? `${num(g.from)} naar ${num(g.to)} kg` : `${num(g.from)} naar ${num(g.to)}${isTime(e) ? ' s' : ''}`),
    perExercise: 'Gewicht per oefening',
  },

  progress: {
    title: 'Voortgang', periods: { '4w': '4 weken', '3m': '3 maanden', '1j': '1 jaar', alles: 'Alles' }, periodLabel: 'Periode',
    insight: (i: Insight, name: (id: string) => string): string => {
      if (i.type === 'gewicht') return `${name(i.exerciseId)}: +${num(i.delta)} kg in ${plural(i.weeks, 'week', 'weken')}`
      if (i.type === 'herhalingen') return `${name(i.exerciseId)}: +${plural(i.delta, 'herhaling', 'herhalingen')} per set in ${plural(i.weeks, 'week', 'weken')}`
      if (i.type === 'gelijk') return `${name(i.exerciseId)}: gelijk${i.weight > 0 ? ` op ${num(i.weight)} kg` : ''} in ${plural(i.weeks, 'week', 'weken')}`
      return i.sessions === 0 ? 'Nog geen trainingen' : `${plural(i.sessions, 'training', 'trainingen')} gedaan`
    },
    insightHint: (i: Insight) => (i.type === 'te-weinig' ? (i.sessions === 0 ? 'Na je eerste training zie je hier je cijfers.' : 'Een trend verschijnt na 3 keer dezelfde oefening, over minstens 2 weken.') : 'Je sterkste resultaat in deze periode.'),
    muscles: 'Sets deze week', musclesHint: 'Gedaan sinds maandag. Doel: 10 tot 20. Meehelpende spieren tellen half.', legendFull: '10 of meer', legendDim: '1 tot 10', perWeek: 'Trainingen per week', planned: (n: number) => `Planning: ${n}`,
    weekBar: (iso: ISODate, n: number) => `Week van ${fromISO(iso).getDate()} ${months[fromISO(iso).getMonth()]!.slice(0, 3)}: ${n}`,
    chartWeight: 'Werkgewicht', chartE1rm: 'Geschat 1RM', chartReps: 'Herhalingen per training', chartSeconds: 'Seconden per training', chartBand: 'Band', chartFew: 'De grafiek verschijnt na 2 trainingen met deze oefening.',
    records: 'Records', maxWeight: 'Zwaarste gewicht', maxBand: 'Zwaarste band', maxE1rm: 'Geschat 1RM', maxReps: 'Meeste herhalingen', maxTime: 'Langste tijd', history: 'Eerdere sets', times: (n: number) => plural(n, 'training', 'trainingen'), light: 'Lichtere week', noSets: 'Nog geen sets gedaan.',
    chartLabel: (name: string, from: string, to: string) => `${name}, van ${from} naar ${to}`, chartHint: 'Tik op de grafiek voor een losse training.',
  },

  profile: {
    title: 'Profiel', training: 'Training', newPlan: 'Maak een nieuw plan', muscles: 'Spiergroepen per dag', experience: 'Ervaring', equipment: 'Apparaten', counts: 'Oefeningen, sets en herhalingen', duration: 'Maximale duur', steps: 'Gewichtsstappen', restTimes: 'Rust', hidden: 'Verborgen en vervangen',
    during: 'Tijdens de training', sound: 'Geluid bij einde rust', vibration: 'Trillen', keepAwake: 'Scherm aan houden', notSupported: 'Werkt niet op dit toestel',
    data: 'Gegevens', exportJson: 'Exporteer back-up', exportCsv: 'Exporteer als CSV', import: 'Importeer back-up', wipe: 'Alles wissen', install: 'Installeer app',
    installIos: 'Tik in Safari op Deel en daarna op Zet op beginscherm.', dataHint: 'Alles staat alleen op dit toestel. Maak af en toe een back-up.',
    persisted: 'Opslag is blijvend.', notPersisted: 'De browser kan gegevens opruimen bij ruimtegebrek. Installeer de app en maak een back-up.',
    wipeTitle: 'Alles wissen?', wipeText: 'Je schema, sets en records verdwijnen van dit toestel. Dit kan niet ongedaan worden gemaakt.', wipeConfirm: 'Wis alles',
    importTitle: 'Back-up importeren?', importText: (sessions: number, sets: number) => `${plural(sessions, 'training', 'trainingen')} en ${plural(sets, 'set', 'sets')}. Dit vervangt alles op dit toestel.`, importConfirm: 'Vervang alles', importDone: 'Back-up teruggezet.', importBad: 'Dit is geen geldige back-up van Sport Control.', importNewer: 'Deze back-up komt uit een nieuwere versie. Werk de app eerst bij.',
    exported: 'Bestand gemaakt.', rebuildTitle: 'Schema opnieuw opbouwen?', rebuildText: 'Je hebt oefeningen in je schema zelf aangepast. Die aanpassingen vervallen. Je resultaten blijven.', rebuildConfirm: 'Bouw opnieuw', savedRebuilt: 'Opgeslagen. Je schema is bijgewerkt.', saved: 'Opgeslagen.',
    stepSize: 'Stap', stepMin: 'Lichtste', stepBar: 'Lege stang', stepsHint: 'Adviezen worden altijd afgerond op een gewicht dat bestaat.', perHand: 'per hand',
    stepsFixed: 'Banden hebben vijf sterktes, van 1 licht tot 5 zwaar.',
    restCompound: 'Rust samengesteld', restIsolation: 'Rust isolatie', restHint: 'Per oefening afwijken kan via Schema.',
    hiddenEmpty: 'Je hebt niets verborgen of vervangen.', hiddenNever: 'Nooit tonen', hiddenBy: (name: string) => `Vervangen door ${name}`, restore: 'Zet terug',
    version: (v: string) => `Versie ${v}`, safety: 'Stop bij pijn. Overleg bij een blessure of medische klacht eerst met een arts of fysiotherapeut. Sport Control geeft geen medisch advies.',
    credit: 'Een deel van de oefendata is gebaseerd op Free Exercise DB, publiek domein.',
  },

  update: { ready: 'Nieuwe versie klaar', reload: 'Werk bij' },
  error: { title: 'Er ging iets mis', text: 'Je gegevens zijn bewaard. Herlaad om verder te gaan.', reload: 'Herlaad', storage: 'Opslaan lukt niet. Maak ruimte vrij op je toestel en probeer opnieuw.' },
  csv: { header: ['datum', 'training', 'oefening', 'spiergroep', 'soort', 'set', 'gewicht', 'gewichtstype', 'aantal', 'eenheid'], work: 'werkset', warmup: 'opwarmset', modes: { totaal: 'kg totaal', 'per-hand': 'kg per hand', lichaam: 'kg extra', band: 'bandsterkte' } },
  whole,
} as const

export const adviceText = (e: Exercise, a: Advice): string => reason(e, a.reason)
