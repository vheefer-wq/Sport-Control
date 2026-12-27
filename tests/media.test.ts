import { expect, it } from 'vitest'
import { EXERCISES } from '../src/data/exercises.ts'

const files = Object.keys(import.meta.glob('../public/oefeningen/*')).map((f) => f.split('/').at(-1)!)

it('elke oefening heeft een eigen begin-, eind- en lijstbeeld, en er ligt niets te veel', () => {
  expect(files.sort()).toEqual(EXERCISES.flatMap((e) => [`${e.id}-0.webp`, `${e.id}-1.webp`, `${e.id}-t.webp`, `${e.id}.bin`]).concat('figuur.bin', 'figuur-vorm.webp', 'figuur-kleur.webp').sort())
})
