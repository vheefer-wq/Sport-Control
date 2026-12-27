import type { Equipment, Exercise, Load, Metric, BodyPart, Pattern, WeightMode } from '../engine/types.ts'

const BANK: Equipment[] = ['vlakke-bank', 'verstelbare-bank']

/** Gewichtsvormen: welke stap geldt en hoe het gewicht wordt opgegeven. */
const FORM = {
  stang: ['halterstang', 'totaal'],
  ez: ['ez-stang', 'totaal'],
  smith: ['smith', 'totaal'],
  hand: ['dumbbells', 'per-hand'],
  dumbbell: ['dumbbells', 'totaal'],
  kettlebell: ['kettlebells', 'totaal'],
  kabel: ['kabel', 'totaal'],
  kabelHand: ['kabel', 'per-hand'],
  machine: ['machine', 'totaal'],
  lichaam: ['lichaam', 'lichaam'],
  band: ['banden', 'band'],
} as const satisfies Record<string, readonly [Load, WeightMode]>

interface Options {
  range?: [number, number]
  metric?: Metric
  perSide?: boolean
  level?: 1 | 2 | 3
  tier?: 1 | 2 | 3
  safety?: string
  photo?: string
}

const S = 'samengesteld'
const I = 'isolatie'

function ex(
  id: string, name: string, primary: BodyPart, secondary: BodyPart[], requires: (Equipment | Equipment[])[], pattern: Pattern,
  type: Exercise['type'], form: keyof typeof FORM, options: Options, ...cues: string[]
): Exercise {
  const [load, weightMode] = FORM[form]
  const bodyLike = weightMode === 'lichaam' || weightMode === 'band'
  const [repMin, repMax] = options.range ?? (type === S && !bodyLike ? [6, 10] : [10, 15])
  return {
    id, name, primary, secondary, requires: requires.map((r) => (Array.isArray(r) ? r : [r])), pattern, type, repMin, repMax,
    metric: options.metric ?? 'herhalingen', weightMode, load, perSide: options.perSide ?? false,
    level: options.level ?? 1, tier: options.tier ?? 2, cues, safety: options.safety, photo: options.photo,
  }
}

const RACK_SQUAT = 'Zet de veiligheidspinnen net onder je laagste punt en gebruik sluitingen.'
const RACK_BENCH = 'Zet de veiligheidspinnen op borsthoogte of vraag iemand om mee te kijken.'
const HINGE = 'Stop de set zodra je onderrug bol trekt.'
const SMITH = 'Stel de stoppers in op net onder je laagste punt.'

export const EXERCISES: Exercise[] = [
  // Borst
  ex('bankdrukken', 'Bankdrukken', 'borst', ['triceps', 'schouders'], ['halterstang', 'squatrek', BANK], 'horizontale-druk', S, 'stang', { tier: 1, safety: RACK_BENCH, photo: 'Barbell_Bench_Press_-_Medium_Grip' }, 'Schouderbladen naar achteren en omlaag.', 'Stang naar het midden van je borst.', 'Voeten stevig op de grond.'),
  ex('bankdrukken-dumbbell', 'Bankdrukken dumbbells', 'borst', ['triceps', 'schouders'], ['dumbbells', BANK], 'horizontale-druk', S, 'hand', { tier: 1, photo: 'Dumbbell_Bench_Press' }, 'Ellebogen schuin langs je lichaam.', 'Zak tot borsthoogte.', 'Druk omhoog zonder te tikken.'),
  ex('chest-press', 'Chest press', 'borst', ['triceps', 'schouders'], ['chest-press'], 'horizontale-druk', S, 'machine', { tier: 1, photo: 'Machine_Bench_Press' }, 'Handgrepen op borsthoogte.', 'Rug tegen de steun.', 'Kom rustig terug.'),
  ex('bankdrukken-smith', 'Bankdrukken Smith', 'borst', ['triceps', 'schouders'], ['smith', BANK], 'horizontale-druk', S, 'smith', { safety: SMITH, photo: 'Smith_Machine_Bench_Press' }, 'Bank zo dat de stang boven je borst zakt.', 'Schouderbladen bij elkaar.', 'Polsen recht.'),
  ex('kabel-borstdruk', 'Borstdruk kabel', 'borst', ['triceps', 'schouders'], ['kabelstation'], 'horizontale-druk', S, 'kabelHand', { tier: 3, photo: 'Standing_Cable_Chest_Press' }, 'Eén voet voor, romp stil.', 'Druk recht naar voren.', 'Gewicht geldt per hand.'),
  ex('band-borstdruk', 'Borstdruk band', 'borst', ['triceps', 'schouders'], ['banden'], 'horizontale-druk', S, 'band', { tier: 3 }, 'Band achter je bovenrug langs.', 'Druk recht naar voren.', 'Houd spanning op de terugweg.'),
  ex('opdrukken', 'Opdrukken', 'borst', ['triceps', 'schouders', 'buik'], [], 'horizontale-druk', S, 'lichaam', { range: [8, 20], tier: 2, photo: 'Pushups' }, 'Lichaam in één rechte lijn.', 'Borst tot vlak boven de grond.', 'Ellebogen schuin naar achteren.'),
  ex('floor-press', 'Vloerdrukken dumbbells', 'borst', ['triceps'], ['dumbbells'], 'horizontale-druk', S, 'hand', { tier: 3, photo: 'Dumbbell_Floor_Press' }, 'Bovenarmen kort op de vloer laten rusten.', 'Polsen boven ellebogen.', 'Knieën gebogen.'),
  ex('schuin-bankdrukken', 'Schuin bankdrukken', 'borst', ['schouders', 'triceps'], ['halterstang', 'squatrek', 'verstelbare-bank'], 'schuine-druk', S, 'stang', { tier: 1, safety: RACK_BENCH, photo: 'Barbell_Incline_Bench_Press_-_Medium_Grip' }, 'Bank op ongeveer 30 graden.', 'Stang naar bovenkant borst.', 'Billen op de bank.'),
  ex('schuin-dumbbell', 'Schuin drukken dumbbells', 'borst', ['schouders', 'triceps'], ['dumbbells', 'verstelbare-bank'], 'schuine-druk', S, 'hand', { tier: 1, photo: 'Incline_Dumbbell_Press' }, 'Bank op ongeveer 30 graden.', 'Zak tot naast je borst.', 'Druk licht naar binnen.'),
  ex('schuin-smith', 'Schuin drukken Smith', 'borst', ['schouders', 'triceps'], ['smith', 'verstelbare-bank'], 'schuine-druk', S, 'smith', { safety: SMITH, photo: 'Smith_Machine_Incline_Bench_Press' }, 'Stang boven je sleutelbeen.', 'Schouderbladen bij elkaar.', 'Rustig laten zakken.'),
  ex('opdrukken-voeten-hoog', 'Opdrukken voeten hoog', 'borst', ['schouders', 'triceps', 'buik'], [], 'schuine-druk', S, 'lichaam', { range: [8, 20], level: 2, photo: 'Push-Ups_With_Feet_Elevated' }, 'Voeten op een stevige stoel of bank.', 'Heupen niet laten zakken.', 'Neus voor je handen uit.'),
  ex('opdrukken-handen-hoog', 'Opdrukken handen hoog', 'borst', ['triceps', 'schouders'], [], 'schuine-druk', S, 'lichaam', { range: [8, 20], tier: 3, photo: 'Incline_Push-Up' }, 'Handen op een stevige rand.', 'Lichaam in één rechte lijn.', 'Borst naar de rand.'),
  ex('pec-deck', 'Pec deck', 'borst', [], ['pec-deck'], 'fly', I, 'machine', { tier: 1, photo: 'Butterfly' }, 'Ellebogen licht gebogen.', 'Borst omhoog houden.', 'Even samenknijpen.'),
  ex('kabel-crossover', 'Cable crossover', 'borst', ['schouders'], ['kabelstation'], 'fly', I, 'kabelHand', { tier: 1, photo: 'Cable_Crossover' }, 'Kleine stap naar voren.', 'Armen licht gebogen.', 'Handen voor je heupen samen.'),
  ex('dumbbell-fly', 'Fly dumbbells', 'borst', ['schouders'], ['dumbbells', BANK], 'fly', I, 'hand', { photo: 'Dumbbell_Flyes' }, 'Ellebogen licht gebogen houden.', 'Zak tot je rek voelt.', 'Beweeg in een wijde boog.'),
  ex('band-fly', 'Fly band', 'borst', ['schouders'], ['banden'], 'fly', I, 'band', { tier: 3, photo: 'Cross_Over_-_With_Bands' }, 'Band achter je vast op borsthoogte.', 'Armen licht gebogen.', 'Rustig terug.'),
  ex('dips-borst', 'Dips borst', 'borst', ['triceps', 'schouders'], ['dipstang'], 'dip', S, 'lichaam', { range: [6, 12], level: 2, tier: 1, photo: 'Dips_-_Chest_Version' }, 'Leun licht naar voren.', 'Zak tot bovenarmen horizontaal.', 'Schouders laag houden.'),

  // Rug
  ex('barbell-row', 'Roeien halterstang', 'rug', ['biceps', 'schouders'], ['halterstang'], 'horizontale-trek', S, 'stang', { tier: 1, level: 2, safety: HINGE, photo: 'Bent_Over_Barbell_Row' }, 'Romp ver voorover, rug recht.', 'Trek naar je navel.', 'Romp blijft stil.'),
  ex('seated-row', 'Seated row', 'rug', ['biceps', 'schouders'], [['seated-row', 'kabelstation']], 'horizontale-trek', S, 'machine', { tier: 1, photo: 'Seated_Cable_Rows' }, 'Borst omhoog.', 'Trek ellebogen langs je lichaam.', 'Laat je schouders rustig naar voren.'),
  ex('dumbbell-row', 'Roeien één dumbbell', 'rug', ['biceps', 'schouders'], ['dumbbells', BANK], 'horizontale-trek', S, 'dumbbell', { tier: 1, perSide: true, photo: 'One-Arm_Dumbbell_Row' }, 'Steun met hand en knie op de bank.', 'Trek naar je heup.', 'Rug recht en stil.'),
  ex('dumbbell-row-dubbel', 'Roeien twee dumbbells', 'rug', ['biceps', 'schouders'], ['dumbbells'], 'horizontale-trek', S, 'hand', { tier: 2, safety: HINGE, photo: 'Bent_Over_Two-Dumbbell_Row' }, 'Heupen naar achteren.', 'Trek naar je heupen.', 'Nek in lijn met je rug.'),
  ex('borststeun-row', 'Roeien met borststeun', 'rug', ['biceps', 'schouders'], ['dumbbells', 'verstelbare-bank'], 'horizontale-trek', S, 'hand', { photo: 'Dumbbell_Incline_Row' }, 'Borst blijft op de schuine bank.', 'Trek ellebogen naar achteren.', 'Schouderbladen samen.'),
  ex('smith-row', 'Roeien Smith', 'rug', ['biceps', 'schouders'], ['smith'], 'horizontale-trek', S, 'smith', { tier: 3, safety: HINGE, photo: 'Smith_Machine_Bent_Over_Row' }, 'Rug recht, heupen naar achteren.', 'Trek naar je navel.', 'Gecontroleerd terug.'),
  ex('kettlebell-row', 'Roeien kettlebell', 'rug', ['biceps', 'schouders'], ['kettlebells'], 'horizontale-trek', S, 'kettlebell', { perSide: true, tier: 3, photo: 'One-Arm_Kettlebell_Row' }, 'Steun met je vrije hand op je dij.', 'Trek naar je heup.', 'Schouders recht houden.'),
  ex('band-row', 'Roeien band', 'rug', ['biceps', 'schouders'], ['banden'], 'horizontale-trek', S, 'band', { tier: 3 }, 'Zit met de band om je voeten.', 'Trek naar je navel.', 'Borst omhoog.'),
  ex('inverted-row', 'Omgekeerd roeien', 'rug', ['biceps', 'schouders'], [['squatrek', 'smith'], ['halterstang', 'smith']], 'horizontale-trek', S, 'lichaam', { range: [8, 15], photo: 'Inverted_Row' }, 'Stang op heuphoogte.', 'Lichaam in één rechte lijn.', 'Borst naar de stang.'),
  ex('handdoek-row', 'Roeien handdoek', 'rug', ['biceps', 'schouders'], [], 'horizontale-trek', S, 'lichaam', { range: [8, 20], tier: 3, safety: 'Controleer eerst of de deur dicht is en jouw gewicht houdt.' }, 'Handdoek om beide deurklinken.', 'Leun achterover, voeten bij de deur.', 'Trek je borst naar de deur.'),
  ex('optrekken', 'Optrekken', 'rug', ['biceps', 'schouders'], ['optrekstang'], 'verticale-trek', S, 'lichaam', { range: [5, 10], tier: 1, level: 2, photo: 'Pullups' }, 'Begin met schouders laag.', 'Trek je borst naar de stang.', 'Zak tot je armen gestrekt zijn.'),
  ex('chin-up', 'Chin-up', 'rug', ['biceps'], ['optrekstang'], 'verticale-trek', S, 'lichaam', { range: [5, 10], level: 2, photo: 'Chin-Up' }, 'Handpalmen naar je toe.', 'Kin boven de stang.', 'Niet zwaaien.'),
  ex('lat-pulldown', 'Lat pulldown', 'rug', ['biceps', 'schouders'], ['lat-pulldown'], 'verticale-trek', S, 'machine', { tier: 1, photo: 'Wide-Grip_Lat_Pulldown' }, 'Trek naar je bovenborst.', 'Licht achterover, romp stil.', 'Armen bijna strekken.'),
  ex('lat-pulldown-smal', 'Lat pulldown smal', 'rug', ['biceps'], ['lat-pulldown'], 'verticale-trek', S, 'machine', { photo: 'Close-Grip_Front_Lat_Pulldown' }, 'Ellebogen langs je lichaam.', 'Borst omhoog.', 'Rustig terug.'),
  ex('kabel-pulldown', 'Pulldown knielend', 'rug', ['biceps'], ['kabelstation'], 'verticale-trek', S, 'kabel', { tier: 3, perSide: true, photo: 'Kneeling_Single-Arm_High_Pulley_Row' }, 'Kabel in de hoogste stand.', 'Trek je elleboog naar je heup.', 'Romp blijft recht.'),
  ex('band-pulldown', 'Pulldown band', 'rug', ['biceps'], ['banden'], 'verticale-trek', S, 'band', { tier: 3 }, 'Band hoog vastmaken.', 'Trek ellebogen naar beneden.', 'Schouders laag houden.'),
  ex('pullover-kabel', 'Pullover kabel', 'rug', ['triceps'], ['kabelstation'], 'lat-strek', I, 'kabel', { tier: 1, photo: 'Straight-Arm_Pulldown' }, 'Armen bijna gestrekt.', 'Trek de stang naar je dijen.', 'Romp licht naar voren.'),
  ex('pullover-dumbbell', 'Pullover dumbbell', 'rug', ['borst', 'triceps'], ['dumbbells', BANK], 'lat-strek', I, 'dumbbell', { photo: 'Straight-Arm_Dumbbell_Pullover' }, 'Dumbbell met beide handen vast.', 'Zak achter je hoofd tot je rek voelt.', 'Ribben laag houden.'),
  ex('sneeuwengel', 'Sneeuwengel op buik', 'rug', ['schouders'], [], 'lat-strek', I, 'lichaam', { tier: 3 }, 'Borst licht van de grond.', 'Armen in een boog naar je heupen.', 'Nek lang houden.'),
  ex('rugstrekker', 'Superman', 'rug', ['billen', 'hamstrings'], [], 'rugstrekking', I, 'lichaam', { tier: 3, photo: 'Hyperextensions_With_No_Hyperextension_Bench' }, 'Til borst en benen tegelijk op.', 'Eén tel vasthouden.', 'Kijk naar de grond.'),
  ex('shrug-dumbbell', 'Shrugs dumbbells', 'rug', [], ['dumbbells'], 'shrug', I, 'hand', { tier: 2, photo: 'Dumbbell_Shrug' }, 'Schouders recht omhoog.', 'Eén tel vasthouden.', 'Niet rollen.'),
  ex('shrug-stang', 'Shrugs halterstang', 'rug', [], ['halterstang'], 'shrug', I, 'stang', { tier: 2, photo: 'Barbell_Shrug' }, 'Armen gestrekt.', 'Schouders naar je oren.', 'Langzaam laten zakken.'),

  // Schouders
  ex('overhead-press', 'Schouderdrukken staand', 'schouders', ['triceps', 'buik'], ['halterstang', 'squatrek'], 'verticale-druk', S, 'stang', { tier: 1, level: 2, safety: 'Zet de veiligheidspinnen op schouderhoogte en gebruik sluitingen.', photo: 'Standing_Military_Press' }, 'Span billen en buik aan.', 'Stang dicht langs je gezicht.', 'Eindig boven je hoofd.'),
  ex('schouderdruk-dumbbell', 'Schouderdrukken dumbbells', 'schouders', ['triceps'], ['dumbbells', 'verstelbare-bank'], 'verticale-druk', S, 'hand', { tier: 1, photo: 'Dumbbell_Shoulder_Press' }, 'Rug tegen de leuning.', 'Zak tot oorhoogte.', 'Polsen boven ellebogen.'),
  ex('shoulder-press', 'Shoulder press machine', 'schouders', ['triceps'], ['shoulder-press'], 'verticale-druk', S, 'machine', { tier: 1, photo: 'Machine_Shoulder_Military_Press' }, 'Handgrepen op oorhoogte.', 'Rug tegen de steun.', 'Niet op slot strekken.'),
  ex('schouderdruk-smith', 'Schouderdrukken Smith', 'schouders', ['triceps'], ['smith', 'verstelbare-bank'], 'verticale-druk', S, 'smith', { safety: SMITH, photo: 'Smith_Machine_Overhead_Shoulder_Press' }, 'Stang vlak voor je gezicht.', 'Zak tot kinhoogte.', 'Rug tegen de leuning.'),
  ex('arnold-press', 'Arnold press', 'schouders', ['triceps'], ['dumbbells'], 'verticale-druk', S, 'hand', { level: 2, photo: 'Arnold_Dumbbell_Press' }, 'Begin met handpalmen naar je toe.', 'Draai tijdens het drukken.', 'Romp stil houden.'),
  ex('schouderdruk-staand-db', 'Staand drukken dumbbells', 'schouders', ['triceps', 'buik'], ['dumbbells'], 'verticale-druk', S, 'hand', { tier: 2, photo: 'Standing_Dumbbell_Press' }, 'Span billen en buik aan.', 'Druk recht omhoog.', 'Niet achterover leunen.'),
  ex('kettlebell-press', 'Drukken kettlebell', 'schouders', ['triceps', 'buik'], ['kettlebells'], 'verticale-druk', S, 'kettlebell', { perSide: true, tier: 3, photo: 'One-Arm_Kettlebell_Military_Press_To_The_Side' }, 'Pols recht, kettlebell tegen onderarm.', 'Druk recht omhoog.', 'Span je romp aan.'),
  ex('band-schouderdruk', 'Schouderdrukken band', 'schouders', ['triceps'], ['banden'], 'verticale-druk', S, 'band', { tier: 3, photo: 'Shoulder_Press_-_With_Bands' }, 'Sta op de band.', 'Druk recht omhoog.', 'Ribben laag houden.'),
  ex('pike-push-up', 'Pike push-up', 'schouders', ['triceps', 'borst'], [], 'verticale-druk', S, 'lichaam', { range: [6, 15], tier: 2 }, 'Heupen hoog, lichaam als een V.', 'Hoofd schuin naar voren laten zakken.', 'Ellebogen niet wijd uit.'),
  ex('zijwaarts-dumbbell', 'Zijwaarts heffen', 'schouders', [], ['dumbbells'], 'zijwaarts', I, 'hand', { tier: 1, photo: 'Side_Lateral_Raise' }, 'Ellebogen licht gebogen.', 'Til tot schouderhoogte.', 'Niet zwaaien.'),
  ex('zijwaarts-kabel', 'Zijwaarts heffen kabel', 'schouders', [], ['kabelstation'], 'zijwaarts', I, 'kabel', { tier: 1, perSide: true, photo: 'Standing_Low-Pulley_Deltoid_Raise' }, 'Kabel laag, achter je lichaam langs.', 'Til tot schouderhoogte.', 'Rustig terug.'),
  ex('zijwaarts-band', 'Zijwaarts heffen band', 'schouders', [], ['banden'], 'zijwaarts', I, 'band', { tier: 3, photo: 'Lateral_Raise_-_With_Bands' }, 'Sta op de band.', 'Til tot schouderhoogte.', 'Schouders laag houden.'),
  ex('zijplank-heffen', 'Armheffen in zijplank', 'schouders', ['buik'], [], 'zijwaarts', I, 'lichaam', { tier: 3, perSide: true }, 'Steun op één gestrekte arm.', 'Til je vrije arm rustig op.', 'Heupen hoog houden.'),
  ex('face-pull', 'Face pull', 'schouders', ['rug'], ['kabelstation'], 'achterste-schouder', I, 'kabel', { tier: 1, photo: 'Face_Pull' }, 'Trek het touw naar je gezicht.', 'Ellebogen hoog.', 'Eindig met je handen naast je oren.'),
  ex('reverse-pec-deck', 'Reverse pec deck', 'schouders', ['rug'], ['pec-deck'], 'achterste-schouder', I, 'machine', { tier: 1, photo: 'Reverse_Machine_Flyes' }, 'Borst tegen de steun.', 'Armen licht gebogen naar buiten.', 'Schouders laag.'),
  ex('reverse-fly', 'Reverse fly dumbbells', 'schouders', ['rug'], ['dumbbells'], 'achterste-schouder', I, 'hand', { photo: 'Seated_Bent-Over_Rear_Delt_Raise' }, 'Romp ver voorover, rug recht.', 'Til zijwaarts op.', 'Kies licht en beweeg rustig.'),
  ex('band-pull-apart', 'Band pull-apart', 'schouders', ['rug'], ['banden'], 'achterste-schouder', I, 'band', { tier: 3, photo: 'Band_Pull_Apart' }, 'Armen gestrekt op schouderhoogte.', 'Trek de band naar je borst.', 'Schouderbladen samen.'),
  ex('ytw', 'Y-heffen op buik', 'schouders', ['rug'], [], 'achterste-schouder', I, 'lichaam', { tier: 3 }, 'Lig op je buik, armen schuin vooruit.', 'Til je armen op, duimen omhoog.', 'Nek ontspannen.'),
  ex('voorwaarts-heffen', 'Voorwaarts heffen', 'schouders', [], ['dumbbells'], 'voorste-schouder', I, 'hand', { tier: 3, photo: 'Front_Two-Dumbbell_Raise' }, 'Til tot schouderhoogte.', 'Romp stil houden.', 'Rustig laten zakken.'),
  ex('voorwaarts-kabel', 'Voorwaarts heffen kabel', 'schouders', [], ['kabelstation'], 'voorste-schouder', I, 'kabel', { tier: 3, perSide: true, photo: 'Front_Cable_Raise' }, 'Kabel laag achter je.', 'Til tot schouderhoogte.', 'Niet meebewegen met je rug.'),

  // Biceps
  ex('barbell-curl', 'Curl halterstang', 'biceps', [], ['halterstang'], 'curl', I, 'stang', { tier: 2, photo: 'Barbell_Curl' }, 'Ellebogen naast je lichaam.', 'Romp stil houden.', 'Langzaam laten zakken.'),
  ex('ez-curl', 'Curl EZ-stang', 'biceps', [], ['ez-stang'], 'curl', I, 'ez', { tier: 1, photo: 'EZ-Bar_Curl' }, 'Ellebogen naast je lichaam.', 'Handen op de schuine delen.', 'Langzaam laten zakken.'),
  ex('dumbbell-curl', 'Curl dumbbells', 'biceps', [], ['dumbbells'], 'curl', I, 'hand', { tier: 1, photo: 'Dumbbell_Bicep_Curl' }, 'Handpalmen naar voren.', 'Ellebogen op hun plek.', 'Armen helemaal strekken.'),
  ex('kabel-curl', 'Curl kabel', 'biceps', [], ['kabelstation'], 'curl', I, 'kabel', { tier: 1, photo: 'Standing_Biceps_Cable_Curl' }, 'Kabel in de laagste stand.', 'Ellebogen naast je lichaam.', 'Houd spanning onderaan.'),
  ex('band-curl', 'Curl band', 'biceps', [], ['banden'], 'curl', I, 'band', { tier: 3 }, 'Sta op de band.', 'Ellebogen op hun plek.', 'Rustig terug.'),
  ex('handdoek-curl', 'Handdoekcurl', 'biceps', [], [], 'curl', I, 'lichaam', { tier: 3, perSide: true }, 'Handdoek onder je voet door.', 'Trek omhoog, duw tegen met je been.', 'Hele beweging onder spanning.'),
  ex('hamercurl', 'Hamercurl', 'biceps', [], ['dumbbells'], 'hamercurl', I, 'hand', { tier: 1, photo: 'Hammer_Curls' }, 'Duimen omhoog.', 'Ellebogen op hun plek.', 'Niet zwaaien.'),
  ex('hamercurl-kabel', 'Hamercurl touw', 'biceps', [], ['kabelstation'], 'hamercurl', I, 'kabel', { tier: 2, photo: 'Cable_Hammer_Curls_-_Rope_Attachment' }, 'Touw met duimen omhoog vast.', 'Ellebogen naast je lichaam.', 'Rustig terug.'),
  ex('handdoek-houden', 'Handdoek vasthouden', 'biceps', [], [], 'hamercurl', I, 'lichaam', { tier: 3, metric: 'seconden', range: [20, 45], perSide: true }, 'Handdoek onder je voet, duim omhoog.', 'Elleboog 90 graden.', 'Trek zo hard als je kunt volhouden.'),
  ex('incline-curl', 'Curl schuine bank', 'biceps', [], ['dumbbells', 'verstelbare-bank'], 'gestrekte-curl', I, 'hand', { tier: 1, photo: 'Incline_Dumbbell_Curl' }, 'Bank op ongeveer 60 graden.', 'Laat je armen recht hangen.', 'Schouders tegen de bank.'),
  ex('bayesian-curl', 'Curl kabel achter je', 'biceps', [], ['kabelstation'], 'gestrekte-curl', I, 'kabel', { tier: 2, perSide: true }, 'Sta met je rug naar de kabel.', 'Elleboog iets achter je lichaam.', 'Arm helemaal strekken.'),
  ex('concentratiecurl', 'Concentratiecurl', 'biceps', [], ['dumbbells'], 'gesteunde-curl', I, 'dumbbell', { tier: 2, perSide: true, photo: 'Concentration_Curls' }, 'Elleboog tegen de binnenkant van je dij.', 'Curl naar je schouder.', 'Langzaam laten zakken.'),
  ex('spider-curl', 'Spider curl EZ-stang', 'biceps', [], ['ez-stang', 'verstelbare-bank'], 'gesteunde-curl', I, 'ez', { tier: 2, photo: 'Spider_Curl' }, 'Borst tegen de schuine bank.', 'Bovenarmen recht naar beneden.', 'Bovenaan samenknijpen.'),

  // Triceps
  ex('pushdown-touw', 'Pushdown touw', 'triceps', [], ['kabelstation'], 'pushdown', I, 'kabel', { tier: 1, photo: 'Triceps_Pushdown_-_Rope_Attachment' }, 'Ellebogen naast je lichaam.', 'Onderaan het touw uit elkaar.', 'Alleen je onderarmen bewegen.'),
  ex('pushdown-stang', 'Pushdown stang', 'triceps', [], ['kabelstation'], 'pushdown', I, 'kabel', { tier: 2, photo: 'Triceps_Pushdown' }, 'Ellebogen naast je lichaam.', 'Volledig strekken.', 'Rustig terug.'),
  ex('kickback-dumbbell', 'Triceps kickback', 'triceps', [], ['dumbbells'], 'pushdown', I, 'hand', { tier: 3, photo: 'Tricep_Dumbbell_Kickback' }, 'Bovenarmen langs je romp.', 'Strek helemaal uit.', 'Eén tel vasthouden.'),
  ex('band-pushdown', 'Pushdown band', 'triceps', [], ['banden'], 'pushdown', I, 'band', { tier: 3 }, 'Band hoog vastmaken.', 'Ellebogen naast je lichaam.', 'Volledig strekken.'),
  ex('overhead-kabel', 'Overhead extensie touw', 'triceps', [], ['kabelstation'], 'overhead-extensie', I, 'kabel', { tier: 1, photo: 'Cable_Rope_Overhead_Triceps_Extension' }, 'Rug naar de kabel, één voet voor.', 'Ellebogen naast je hoofd.', 'Helemaal uitstrekken.'),
  ex('overhead-dumbbell', 'Overhead extensie', 'triceps', [], ['dumbbells'], 'overhead-extensie', I, 'dumbbell', { tier: 1, photo: 'Standing_Dumbbell_Triceps_Extension' }, 'Dumbbell met beide handen vast.', 'Ellebogen naar voren.', 'Zak diep achter je hoofd.'),
  ex('overhead-band', 'Overhead extensie band', 'triceps', [], ['banden'], 'overhead-extensie', I, 'band', { tier: 3 }, 'Sta op de band.', 'Ellebogen naast je hoofd.', 'Rustig terug.'),
  ex('smal-bankdrukken', 'Smal bankdrukken', 'triceps', ['borst', 'schouders'], ['halterstang', 'squatrek', BANK], 'smalle-druk', S, 'stang', { tier: 1, level: 2, safety: RACK_BENCH, photo: 'Close-Grip_Barbell_Bench_Press' }, 'Handen op schouderbreedte.', 'Ellebogen dicht bij je lichaam.', 'Polsen recht.'),
  ex('smal-dumbbell', 'Smal drukken dumbbells', 'triceps', ['borst'], ['dumbbells', BANK], 'smalle-druk', S, 'hand', { photo: 'Close-Grip_Dumbbell_Press' }, 'Dumbbells tegen elkaar.', 'Ellebogen dicht bij je lichaam.', 'Volledig strekken.'),
  ex('smal-opdrukken', 'Smal opdrukken', 'triceps', ['borst', 'schouders'], [], 'smalle-druk', S, 'lichaam', { range: [8, 15], tier: 2, photo: 'Push-Ups_-_Close_Triceps_Position' }, 'Handen onder je borst.', 'Ellebogen langs je lichaam.', 'Lichaam in één rechte lijn.'),
  ex('dips-triceps', 'Dips triceps', 'triceps', ['borst', 'schouders'], ['dipstang'], 'dip', S, 'lichaam', { range: [6, 12], level: 2, tier: 2, photo: 'Dips_-_Triceps_Version' }, 'Romp rechtop.', 'Ellebogen naar achteren.', 'Zak tot bovenarmen horizontaal.'),
  ex('bank-dips', 'Dips op bank', 'triceps', ['schouders', 'borst'], [], 'dip', S, 'lichaam', { range: [8, 20], tier: 3, photo: 'Bench_Dips' }, 'Handen op een stevige bank of stoel.', 'Rug dicht langs de rand.', 'Niet dieper dan 90 graden.'),
  ex('skullcrusher', 'Skullcrusher EZ-stang', 'triceps', [], ['ez-stang', BANK], 'liggende-extensie', I, 'ez', { tier: 1, level: 2, safety: 'Gebruik sluitingen en stop een herhaling voordat het niet meer gaat.', photo: 'EZ-Bar_Skullcrusher' }, 'Bovenarmen iets naar achteren.', 'Zak tot vlak boven je voorhoofd.', 'Ellebogen niet naar buiten.'),
  ex('liggende-extensie', 'Liggende extensie', 'triceps', [], ['dumbbells', BANK], 'liggende-extensie', I, 'hand', { tier: 2, photo: 'Lying_Dumbbell_Tricep_Extension' }, 'Bovenarmen stil.', 'Zak naast je oren.', 'Volledig strekken.'),
  ex('triceps-extensie-lichaam', 'Triceps-extensie steun', 'triceps', ['buik'], [], 'liggende-extensie', I, 'lichaam', { tier: 3, level: 2, photo: 'Body_Tricep_Press' }, 'Handen op een stevige rand.', 'Buig alleen je ellebogen.', 'Hoe lager de rand, hoe zwaarder.'),

  // Quadriceps
  ex('squat', 'Squat', 'quadriceps', ['billen', 'hamstrings', 'buik'], ['halterstang', 'squatrek'], 'squat', S, 'stang', { tier: 1, safety: RACK_SQUAT, photo: 'Barbell_Squat' }, 'Voeten op schouderbreedte.', 'Knieën in de richting van je tenen.', 'Borst omhoog, buik aangespannen.'),
  ex('front-squat', 'Front squat', 'quadriceps', ['billen', 'buik'], ['halterstang', 'squatrek'], 'squat', S, 'stang', { tier: 2, level: 3, safety: RACK_SQUAT, photo: 'Front_Barbell_Squat' }, 'Ellebogen hoog.', 'Romp zo recht mogelijk.', 'Zak tussen je heupen.'),
  ex('goblet-squat', 'Goblet squat', 'quadriceps', ['billen', 'buik'], [['dumbbells', 'kettlebells']], 'squat', S, 'dumbbell', { tier: 1, range: [8, 12], photo: 'Goblet_Squat' }, 'Gewicht tegen je borst.', 'Ellebogen tussen je knieën.', 'Hielen op de grond.'),
  ex('smith-squat', 'Squat Smith', 'quadriceps', ['billen', 'hamstrings'], ['smith'], 'squat', S, 'smith', { tier: 2, safety: SMITH, photo: 'Smith_Machine_Squat' }, 'Voeten iets voor de stang.', 'Zak tot je dijen horizontaal zijn.', 'Rug recht.'),
  ex('squat-lichaam', 'Squat zonder gewicht', 'quadriceps', ['billen'], [], 'squat', S, 'lichaam', { range: [12, 25], tier: 3, photo: 'Bodyweight_Squat' }, 'Hielen op de grond.', 'Knieën in de richting van je tenen.', 'Zak rustig, kom krachtig op.'),
  ex('squat-band', 'Squat band', 'quadriceps', ['billen'], ['banden'], 'squat', S, 'band', { tier: 3, photo: 'Squats_-_With_Bands' }, 'Sta op de band.', 'Handen op schouderhoogte.', 'Borst omhoog.'),
  ex('leg-press', 'Leg press', 'quadriceps', ['billen', 'hamstrings'], ['leg-press'], 'beenpers', S, 'machine', { tier: 1, safety: 'Laat de veiligheidsstoppers binnen handbereik en strek je knieën niet op slot.', photo: 'Leg_Press' }, 'Voeten op schouderbreedte.', 'Onderrug blijft tegen de steun.', 'Knieën niet naar binnen.'),
  ex('bulgaarse-split-squat', 'Bulgaarse split squat', 'quadriceps', ['billen', 'hamstrings'], ['dumbbells', BANK], 'lunge', S, 'hand', { tier: 1, level: 2, perSide: true, photo: 'Split_Squat_with_Dumbbells' }, 'Achterste voet op de bank.', 'Zak recht naar beneden.', 'Voorste hiel op de grond.'),
  ex('lunge-dumbbell', 'Lunges dumbbells', 'quadriceps', ['billen', 'hamstrings'], ['dumbbells'], 'lunge', S, 'hand', { tier: 2, perSide: true, photo: 'Dumbbell_Lunges' }, 'Grote stap naar voren.', 'Achterste knie bijna op de grond.', 'Romp rechtop.'),
  ex('lunge-stang', 'Lunges halterstang', 'quadriceps', ['billen', 'hamstrings'], ['halterstang', 'squatrek'], 'lunge', S, 'stang', { tier: 3, level: 3, perSide: true, safety: 'Werk binnen het rek of op een vrije vlakke vloer.', photo: 'Barbell_Lunge' }, 'Stap gecontroleerd naar voren.', 'Romp rechtop.', 'Duw terug vanuit je hiel.'),
  ex('lunge-lichaam', 'Lunges achterwaarts', 'quadriceps', ['billen', 'hamstrings'], [], 'lunge', S, 'lichaam', { range: [10, 20], tier: 3, perSide: true, photo: 'Bodyweight_Walking_Lunge' }, 'Stap naar achteren.', 'Achterste knie bijna op de grond.', 'Duw omhoog met je voorste been.'),
  ex('leg-extension', 'Leg extension', 'quadriceps', [], ['leg-extension'], 'kniestrekking', I, 'machine', { tier: 1, photo: 'Leg_Extensions' }, 'Knie gelijk met de as van de machine.', 'Bovenaan één tel vasthouden.', 'Rustig laten zakken.'),
  ex('muurzit', 'Muurzit', 'quadriceps', ['billen'], [], 'kniestrekking', I, 'lichaam', { tier: 3, metric: 'seconden', range: [30, 60] }, 'Rug plat tegen de muur.', 'Knieën 90 graden.', 'Gewicht op je hielen.'),

  // Hamstrings
  ex('romanian-deadlift', 'Romanian deadlift', 'hamstrings', ['billen', 'rug'], ['halterstang'], 'heupscharnier', S, 'stang', { tier: 1, safety: HINGE, photo: 'Romanian_Deadlift' }, 'Heupen naar achteren.', 'Stang dicht langs je benen.', 'Knieën licht gebogen.'),
  ex('rdl-dumbbell', 'Romanian deadlift dumbbells', 'hamstrings', ['billen', 'rug'], ['dumbbells'], 'heupscharnier', S, 'hand', { tier: 1, safety: HINGE, photo: 'Stiff-Legged_Dumbbell_Deadlift' }, 'Heupen naar achteren.', 'Dumbbells dicht langs je benen.', 'Zak tot je rek voelt.'),
  ex('deadlift', 'Deadlift', 'hamstrings', ['billen', 'rug', 'quadriceps'], ['halterstang'], 'heupscharnier', S, 'stang', { tier: 2, level: 2, safety: HINGE + ' Laat de stang niet vallen.', photo: 'Barbell_Deadlift' }, 'Stang boven het midden van je voet.', 'Rug recht, borst omhoog.', 'Duw de vloer weg.'),
  ex('rdl-smith', 'Romanian deadlift Smith', 'hamstrings', ['billen', 'rug'], ['smith'], 'heupscharnier', S, 'smith', { tier: 3, safety: HINGE, photo: 'Smith_Machine_Stiff-Legged_Deadlift' }, 'Heupen naar achteren.', 'Knieën licht gebogen.', 'Zak tot halverwege je schenen.'),
  ex('band-good-morning', 'Good morning band', 'hamstrings', ['billen', 'rug'], ['banden'], 'heupscharnier', S, 'band', { tier: 3, photo: 'Band_Good_Morning' }, 'Band onder je voeten en om je nek.', 'Heupen naar achteren.', 'Rug recht.'),
  ex('rdl-eenbenig-db', 'Eenbenige RDL dumbbells', 'hamstrings', ['billen'], ['dumbbells'], 'eenbenig-scharnier', S, 'hand', { tier: 2, level: 2, perSide: true }, 'Heupen recht houden.', 'Achterste been in lijn met je rug.', 'Steun gerust licht met je hand.'),
  ex('rdl-eenbenig', 'Eenbenige RDL', 'hamstrings', ['billen'], [], 'eenbenig-scharnier', S, 'lichaam', { range: [10, 20], tier: 3, perSide: true }, 'Kantel vanuit je heup.', 'Rug en been in één lijn.', 'Langzaam en in balans.'),
  ex('leg-curl', 'Leg curl', 'hamstrings', ['kuiten'], ['leg-curl'], 'beencurl', I, 'machine', { tier: 1, photo: 'Seated_Leg_Curl' }, 'Knie gelijk met de as van de machine.', 'Heupen op hun plek.', 'Langzaam terug.'),
  ex('band-leg-curl', 'Leg curl band', 'hamstrings', [], ['banden'], 'beencurl', I, 'band', { tier: 3, photo: 'Seated_Band_Hamstring_Curl' }, 'Band laag voor je vastmaken.', 'Trek je hielen onder je stoel.', 'Rustig terug.'),
  ex('glijdende-beencurl', 'Glijdende beencurl', 'hamstrings', ['billen'], [], 'beencurl', I, 'lichaam', { range: [6, 15], tier: 2, photo: 'Platform_Hamstring_Slides' }, 'Hielen op een handdoek, gladde vloer.', 'Heupen hoog houden.', 'Langzaam uitstrekken.'),
  ex('kettlebell-swing', 'Kettlebell swing', 'hamstrings', ['billen', 'rug'], ['kettlebells'], 'zwaai', S, 'kettlebell', { range: [10, 20], tier: 2, level: 2, safety: HINGE, photo: 'One-Arm_Kettlebell_Swings' }, 'Kracht komt uit je heupen.', 'Armen blijven ontspannen.', 'Niet hoger dan borsthoogte.'),
  ex('pull-through', 'Pull-through kabel', 'hamstrings', ['billen'], ['kabelstation'], 'zwaai', S, 'kabel', { range: [8, 12], tier: 2, photo: 'Pull_Through' }, 'Rug naar de lage kabel.', 'Heupen ver naar achteren.', 'Strek je heupen, niet je armen.'),

  // Billen
  ex('hip-thrust', 'Hip thrust', 'billen', ['hamstrings'], ['halterstang', BANK], 'heupstoot', S, 'stang', { tier: 1, safety: 'Gebruik een stangkussen en zet de bank vast tegen een muur of rek.', photo: 'Barbell_Hip_Thrust' }, 'Schouderbladen op de bank.', 'Schenen verticaal bovenaan.', 'Kin naar je borst.'),
  ex('hip-thrust-dumbbell', 'Hip thrust dumbbell', 'billen', ['hamstrings'], ['dumbbells', BANK], 'heupstoot', S, 'dumbbell', { tier: 1, range: [8, 12] }, 'Dumbbell op je heupen, vasthouden.', 'Schouderbladen op de bank.', 'Bovenaan één tel aanspannen.'),
  ex('hip-thrust-smith', 'Hip thrust Smith', 'billen', ['hamstrings'], ['smith', BANK], 'heupstoot', S, 'smith', { tier: 2, safety: SMITH }, 'Kussen tussen stang en heupen.', 'Schouderbladen op de bank.', 'Bovenaan één tel aanspannen.'),
  ex('glute-bridge', 'Eenbenige heupbrug', 'billen', ['hamstrings'], [], 'heupstoot', S, 'lichaam', { range: [10, 20], tier: 3, perSide: true, photo: 'Single_Leg_Glute_Bridge' }, 'Hiel dicht bij je bil.', 'Heupen recht omhoog.', 'Bovenaan één tel vasthouden.'),
  ex('step-up-dumbbell', 'Step-up dumbbells', 'billen', ['quadriceps', 'hamstrings'], ['dumbbells', BANK], 'opstap', S, 'hand', { tier: 2, perSide: true, photo: 'Dumbbell_Step_Ups' }, 'Hele voet op de bank.', 'Duw vanuit je hiel.', 'Niet afzetten met je onderste been.'),
  ex('step-up', 'Step-up', 'billen', ['quadriceps', 'hamstrings'], [], 'opstap', S, 'lichaam', { range: [10, 20], tier: 3, perSide: true, photo: 'Step-up_with_Knee_Raise' }, 'Gebruik een stevige verhoging.', 'Duw vanuit je hiel.', 'Langzaam terug.'),
  ex('kabel-kickback', 'Kickback kabel', 'billen', ['hamstrings'], ['kabelstation'], 'kickback', I, 'kabel', { tier: 1, perSide: true, photo: 'One-Legged_Cable_Kickback' }, 'Romp licht naar voren.', 'Duw je hiel naar achteren.', 'Onderrug stil houden.'),
  ex('kickback-lichaam', 'Kickback op handen en knieën', 'billen', ['hamstrings'], [], 'kickback', I, 'lichaam', { range: [12, 25], tier: 3, perSide: true, photo: 'Glute_Kickback' }, 'Knie blijft gebogen.', 'Duw je voet naar het plafond.', 'Rug recht.'),
  ex('kickback-band', 'Kickback band', 'billen', ['hamstrings'], ['banden'], 'kickback', I, 'band', { tier: 3, perSide: true, photo: 'Hip_Extension_with_Bands' }, 'Band laag vast en om je enkel.', 'Been gestrekt naar achteren.', 'Romp stil houden.'),
  ex('abductie-kabel', 'Heupabductie kabel', 'billen', [], ['kabelstation'], 'abductie', I, 'kabel', { tier: 2, perSide: true }, 'Kabel laag om je buitenste enkel.', 'Been zijwaarts, tenen naar voren.', 'Romp rechtop.'),
  ex('abductie-band', 'Zijwaarts lopen band', 'billen', [], ['banden'], 'abductie', I, 'band', { tier: 3, perSide: true, photo: 'Monster_Walk' }, 'Band boven je knieën.', 'Knieën licht gebogen.', 'Houd steeds spanning op de band.'),
  ex('abductie-lichaam', 'Beenheffen op zij', 'billen', [], [], 'abductie', I, 'lichaam', { range: [12, 25], tier: 3, perSide: true }, 'Lig op je zij, heupen gestapeld.', 'Til je bovenste been op.', 'Tenen naar voren.'),

  // Kuiten
  ex('calf-raise', 'Calf raise staand', 'kuiten', [], ['calf-raise'], 'kuit-gestrekt', I, 'machine', { tier: 1, photo: 'Standing_Calf_Raises' }, 'Zak diep door je hielen.', 'Bovenaan één tel vasthouden.', 'Knieën bijna gestrekt.'),
  ex('calf-raise-smith', 'Calf raise Smith', 'kuiten', [], ['smith'], 'kuit-gestrekt', I, 'smith', { tier: 2, photo: 'Smith_Machine_Calf_Raise' }, 'Bal van je voet op een verhoging.', 'Zak diep door je hielen.', 'Rustig tempo.'),
  ex('calf-raise-dumbbell', 'Calf raise dumbbells', 'kuiten', [], ['dumbbells'], 'kuit-gestrekt', I, 'hand', { tier: 2, photo: 'Standing_Dumbbell_Calf_Raise' }, 'Bal van je voet op een verhoging.', 'Zak diep door je hielen.', 'Niet veren.'),
  ex('calf-raise-eenbenig', 'Calf raise één been', 'kuiten', [], [], 'kuit-gestrekt', I, 'lichaam', { range: [10, 20], tier: 3, perSide: true }, 'Steun licht tegen een muur.', 'Zak diep door je hiel.', 'Bovenaan één tel vasthouden.'),
  ex('calf-press', 'Calf press leg press', 'kuiten', [], ['leg-press'], 'kuit-pers', I, 'machine', { tier: 1, safety: 'Houd de veiligheidsstoppers dicht.', photo: 'Calf_Press_On_The_Leg_Press_Machine' }, 'Bal van je voet onderaan het platform.', 'Knieën bijna gestrekt.', 'Diep rekken.'),
  ex('calf-raise-zittend', 'Calf raise zittend', 'kuiten', [], ['dumbbells'], 'kuit-gebogen', I, 'hand', { tier: 2 }, 'Dumbbells op je knieën.', 'Bal van je voet op een verhoging.', 'Diep zakken, hoog eindigen.'),
  ex('calf-raise-gebogen', 'Calf raise gebogen knieën', 'kuiten', [], [], 'kuit-gebogen', I, 'lichaam', { range: [15, 25], tier: 3 }, 'Knieën ongeveer 45 graden gebogen.', 'Hielen hoog.', 'Rustig tempo.'),
  ex('calf-raise-band', 'Kuiten strekken band', 'kuiten', [], ['banden'], 'kuit-pers', I, 'band', { tier: 3, photo: 'Calf_Raises_-_With_Bands' }, 'Band om de bal van je voet.', 'Duw je tenen van je af.', 'Rustig terug.'),

  // Buik
  ex('kabel-crunch', 'Crunch kabel', 'buik', [], ['kabelstation'], 'crunch', I, 'kabel', { tier: 1, photo: 'Cable_Crunch' }, 'Kniel voor de kabel.', 'Rol je romp op, heupen stil.', 'Adem uit bij het aanspannen.'),
  ex('crunch', 'Crunch', 'buik', [], [], 'crunch', I, 'lichaam', { range: [12, 25], tier: 2, photo: 'Crunches' }, 'Onderrug op de grond.', 'Rol je schouders omhoog.', 'Trek niet aan je nek.'),
  ex('hangend-beenheffen', 'Hangend beenheffen', 'buik', [], ['optrekstang'], 'beenheffen', I, 'lichaam', { range: [8, 15], tier: 1, level: 2, photo: 'Hanging_Leg_Raise' }, 'Kantel je bekken omhoog.', 'Niet zwaaien.', 'Knieën buigen mag.'),
  ex('reverse-crunch', 'Reverse crunch', 'buik', [], [], 'beenheffen', I, 'lichaam', { range: [10, 20], tier: 2, photo: 'Reverse_Crunch' }, 'Knieën boven je heupen.', 'Rol je billen van de grond.', 'Langzaam terug.'),
  ex('plank', 'Plank', 'buik', ['schouders'], [], 'plank', I, 'lichaam', { metric: 'seconden', range: [30, 60], tier: 1, photo: 'Plank' }, 'Ellebogen onder je schouders.', 'Span billen en buik aan.', 'Lichaam in één rechte lijn.'),
  ex('dead-bug', 'Dead bug', 'buik', [], [], 'plank', I, 'lichaam', { range: [8, 15], tier: 2, perSide: true, photo: 'Dead_Bug' }, 'Onderrug tegen de grond.', 'Strek tegengestelde arm en been.', 'Adem rustig uit.'),
  ex('zijplank', 'Zijplank', 'buik', ['schouders'], [], 'rotatie', I, 'lichaam', { metric: 'seconden', range: [20, 45], tier: 2, perSide: true, photo: 'Side_Bridge' }, 'Elleboog onder je schouder.', 'Heupen hoog.', 'Lichaam in één rechte lijn.'),
  ex('russian-twist', 'Russian twist', 'buik', [], [], 'rotatie', I, 'lichaam', { range: [10, 20], tier: 3, perSide: true, photo: 'Russian_Twist' }, 'Romp licht achterover, rug recht.', 'Draai vanuit je romp.', 'Rustig, zonder zwaai.'),
  ex('pallof-press', 'Pallof press', 'buik', ['schouders'], ['kabelstation'], 'rotatie', I, 'kabel', { tier: 1, perSide: true, photo: 'Pallof_Press' }, 'Sta zijwaarts van de kabel.', 'Druk recht naar voren.', 'Laat je romp niet meedraaien.'),
  ex('sit-up', 'Sit-up', 'buik', [], [], 'crunch', I, 'lichaam', { range: [10, 20], tier: 3, photo: 'Sit-Up' }, 'Voeten plat op de grond.', 'Rol wervel voor wervel omhoog.', 'Trek niet aan je nek.'),
  ex('toe-touch', 'Toe touch', 'buik', [], [], 'crunch', I, 'lichaam', { range: [10, 20], tier: 3, photo: 'Toe_Touchers' }, 'Benen recht omhoog.', 'Reik naar je tenen.', 'Onderrug op de grond.'),
  ex('jackknife', 'Jackknife', 'buik', [], [], 'beenheffen', I, 'lichaam', { range: [8, 15], tier: 3, level: 2, photo: 'Jackknife_Sit-Up' }, 'Armen en benen gestrekt.', 'Breng handen en voeten bij elkaar.', 'Zak langzaam terug.'),
  ex('liggend-beenheffen', 'Liggend beenheffen', 'buik', [], [BANK], 'beenheffen', I, 'lichaam', { range: [10, 20], tier: 3, photo: 'Flat_Bench_Lying_Leg_Raise' }, 'Houd de bank vast.', 'Onderrug tegen de bank.', 'Laat je benen langzaam zakken.'),
  ex('fietscrunch', 'Fietscrunch', 'buik', [], [], 'rotatie', I, 'lichaam', { range: [10, 20], tier: 3, perSide: true, photo: 'Air_Bike' }, 'Elleboog naar de andere knie.', 'Strek het vrije been.', 'Rustig, zonder zwaai.'),
  ex('mountain-climber', 'Mountain climber', 'buik', ['schouders'], [], 'plank', I, 'lichaam', { range: [10, 30], tier: 3, perSide: true, photo: 'Mountain_Climbers' }, 'Handen onder je schouders.', 'Knie naar je borst.', 'Heupen laag.'),
]

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]))

export function getExercise(id: string): Exercise {
  const found = BY_ID.get(id)
  if (!found) throw new Error(`Onbekende oefening: ${id}`)
  return found
}

export const hasExercise = (id: string): boolean => BY_ID.has(id)
