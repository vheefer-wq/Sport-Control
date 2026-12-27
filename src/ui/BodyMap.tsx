import { t } from '../i18n/nl.ts'
import { LEG_PARTS, type BodyPart, type Muscle } from '../engine/types.ts'

type Plate = { m: BodyPart | null; d: string }

/** Eén helft per aanzicht, de andere helft is het spiegelbeeld. Raster: 120 x 260, midden op x = 60. */
const ARM: Plate[] = [
  { m: null, d: 'M92.5 104C97 101 101 106 102.500 114C104 123 104.500 131 104 138L98.500 139.500C96.500 130 92 119 91 110Z' },
  { m: null, d: 'M98.800 142L104.300 140.800C107.500 146 108 154 105 159.500C102.500 161.500 99.500 156 99 151Z' },
]
const FRONT: Plate[] = [
  { m: null, d: 'M61 35L67 33C67 39 71 42 79.500 45L61 47.500Z' },
  { m: 'borst', d: 'M61 50.500C68 47 77 47 82 52C85 60 83 69.500 75 74C69.500 76.500 64 75 61 72Z' },
  { m: 'schouders', d: 'M82 46.500C91 46 97 53.500 97 64C97 68.500 95.800 71.500 94 74C91.500 67 88.500 61 85 56C84 52.500 82.500 49.500 82 46.500Z' },
  { m: 'biceps', d: 'M88.500 66.500C92 72 97.500 76 98 85C98.300 92 97 98 94 101C90 98.500 86.800 90 86.200 81C86 75 86.800 70 88.500 66.500Z' },
  ...ARM,
  { m: 'buik', d: 'M61 77.500C64 79 67.500 78.800 70.500 77.500C71.300 81 71.300 85 70.800 88L61 88.500Z' },
  { m: 'buik', d: 'M61 90.500L70.600 90C71 94 70.900 98 70.300 101.500L61 102Z' },
  { m: 'buik', d: 'M61 104L70 103.500C70 112 67 122 61 129.500Z' },
  { m: 'buik', d: 'M73 77.500C77.500 75.500 81 73 83 70C83.500 82 80 90 79.500 99C79.500 105 81 109 82 113.500C77.500 115.500 74 113 72.200 107C73 98 74 88 73 77.500Z' },
  { m: 'quadriceps', d: 'M81.500 116.500C88 128 90.500 150 87.500 171C86.800 177 84.500 181 81.500 183.500C77 175 73.800 160 73 146C72.600 134 76 123.500 81.500 116.500Z' },
  { m: 'quadriceps', d: 'M71.500 125.500C70 142 73 164 78.500 182.500C75.500 185.500 71 184.500 69 180.500C64.500 167 62.200 150 62 135.500C65.500 133.500 69 130 71.500 125.500Z' },
  { m: null, d: 'M71 187.500C75 188.500 79 188.500 82.500 186.500C83.500 190 82.500 193.500 80.500 195.500C77.500 197 74 197 71.500 195C70 192.500 70 190 71 187.500Z' },
  { m: 'kuiten', d: 'M69.500 195.500C71.500 204 72.800 216 73 229.500L70.500 229C66.500 218 65 205 69.500 195.500Z' },
  { m: null, d: 'M73 198.500C76 199.500 79.500 199 82.500 197C86.500 208 84.500 224 80.500 238.500L74.500 238.500C75.500 225 75 211 73 198.500Z' },
  { m: null, d: 'M74 241L80.800 241C82 246 86.500 249.500 86 253.500L73 253.500C72.500 249 73.500 245 74 241Z' },
]
const BACK: Plate[] = [
  { m: 'rug', d: 'M61 33.500L66.500 33C67 40 73 44 81 46.500C74.500 52 70 61 67 75L61 85Z' },
  { m: 'schouders', d: 'M83.500 46.500C91.500 46.500 97 53.500 97 64L96.500 71.500C91 68.500 82.500 64.500 76.500 58C78.500 53 80.500 49.500 83.500 46.500Z' },
  { m: 'rug', d: 'M75 60.500C80.500 66.500 86.500 70 90.500 72.500C88 76.500 83 78 78 77.200C74.500 76.500 71 75.500 69.500 73.500C71 68.500 73 64 75 60.500Z' },
  { m: 'rug', d: 'M68.300 76.500C74 80.500 82 81.500 88 78.500C88 91 83 102 76 109C70 104 64.500 96 62 87Z' },
  { m: 'rug', d: 'M61 90.500C64.500 99 69.500 106 75.500 111.500L75.500 115C70 113.500 65 114.500 61 118.500Z' },
  { m: 'triceps', d: 'M91.500 74.500C96 77 99 83 98.800 91C98.500 96.500 97 100 94.500 102C90 99 87.500 92 88.500 83C89 79.500 90 76.500 91.500 74.500Z' },
  ...ARM,
  { m: 'billen', d: 'M61 121.500C66 116.500 73 116 80 117.500C86.500 124 88.500 132 86.800 139.500C81 146 68.500 147 61 142Z' },
  { m: 'hamstrings', d: 'M75.500 147.500C80 147 84.500 145 87 142.500C89 156 87.500 172 84 185C79.500 181 76.500 170 75.500 159Z' },
  { m: 'hamstrings', d: 'M62 145C65.500 147 69.500 148 73.300 147.800C73 160 75 174 79.500 186.500C75.500 188 71.500 187 69 183.500C64.500 170.500 62 158 62 145Z' },
  { m: 'kuiten', d: 'M69.500 190C72 189.500 74.500 191.500 74.800 196C75.300 206 74.500 216 72.500 222.500C67 216 64.500 201 69.500 190Z' },
  { m: 'kuiten', d: 'M77.200 191C82 188.500 87.500 198 87 209C86.500 216.500 83.500 222 80 225.500C76.500 216 76.500 202 77.200 191Z' },
  { m: null, d: 'M73.200 226C75.500 228.500 78 229 80.500 228C80.500 233 79.800 238 80 243L73.500 243C74 237 73.800 231 73.200 226Z' },
  { m: null, d: 'M73.200 245.500L80.500 245.500C83 247.500 84.500 250.500 83.500 253.500L73 253.500Z' },
]

const HEAD = 'M60 4.500C67 4.500 70.500 9.500 70 17C69.500 25 65.500 31.500 60 31.500C54.500 31.500 50.500 25 50 17C49.500 9.500 53 4.500 60 4.500Z'

export type MuscleTone = 'vol' | 'gedempt' | 'uit'
const FILL: Record<MuscleTone, string> = { vol: 'var(--color-accent)', gedempt: 'var(--color-accent-dim)', uit: 'var(--color-body)' }

type AnyMuscle = Muscle | BodyPart
/** Benen zijn in het beeld vier spieren. */
const partsOf = (list: AnyMuscle[]): BodyPart[] => list.flatMap((m): readonly BodyPart[] => (m === 'benen' ? LEG_PARTS : [m]))

interface Props {
  primary?: AnyMuscle[]
  secondary?: AnyMuscle[]
  view?: 'beide' | 'voor' | 'achter'
  className?: string
  label?: string
  /** Klein beeld: alleen de helft waar het om gaat. */
  crop?: Crop
}

const FRONT_ONLY: BodyPart[] = ['borst', 'biceps', 'quadriceps', 'buik']
const BACK_ONLY: BodyPart[] = ['rug', 'triceps', 'hamstrings', 'billen', 'kuiten']

type Crop = 'boven' | 'onder' | 'kuit'
const LOWER_HALF: BodyPart[] = ['quadriceps', 'hamstrings', 'billen']
export const bestCrop = (muscle: BodyPart): Crop => (muscle === 'kuiten' ? 'kuit' : LOWER_HALF.includes(muscle) ? 'onder' : 'boven')

/** Het aanzicht waarop de hoofdspieren het best te zien zijn. */
export const bestView = (primary: AnyMuscle[]): 'voor' | 'achter' =>
  partsOf(primary).filter((m) => BACK_ONLY.includes(m)).length > partsOf(primary).filter((m) => FRONT_ONLY.includes(m)).length ? 'achter' : 'voor'

/** Eigen beeldtaal van Sport Control: het lichaam met primaire spieren vol en secundaire gedempt. */
export function BodyMap({ primary = [], secondary = [], view = 'beide', className, label, crop }: Props) {
  const [main, helping] = [partsOf(primary), partsOf(secondary)]
  const tone = (m: BodyPart | null): MuscleTone => (m && main.includes(m) ? 'vol' : m && helping.includes(m) ? 'gedempt' : 'uit')
  const figure = (plates: Plate[], x: number) => {
    const half = plates.map((p, i) => (
      <path key={i} d={p.d} fill={p.m === null ? 'var(--color-body-neutral)' : FILL[tone(p.m)]} style={{ transition: 'fill 250ms' }} />
    ))
    return (
      <g transform={`translate(${x} 0)`}>
        <path d={HEAD} fill="var(--color-body-neutral)" />
        {half}
        <g transform="translate(120 0) scale(-1 1)">{half}</g>
      </g>
    )
  }
  const width = view === 'beide' ? 230 : 104
  return (
    <svg viewBox={crop ? `8 ${crop === 'boven' ? 34 : crop === 'kuit' ? 148 : 104} ${width} 100` : `8 0 ${width} 258`} className={className} role="img" aria-label={label ?? t.bodyLabel(primary, secondary)}>
      {view !== 'achter' && figure(FRONT, 0)}
      {view !== 'voor' && figure(BACK, view === 'beide' ? 126 : 0)}
    </svg>
  )
}
