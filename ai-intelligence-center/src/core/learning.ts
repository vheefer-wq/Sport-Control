import { addDays } from './time'

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert', 'AI Architect'] as const
export const levelName = (n: number) => LEVELS[Math.min(5, Math.max(1, n)) - 1]!

/** Gespreide herhaling: dagen tot de volgende keer per vak. */
export const INTERVALS = [1, 3, 7, 16, 35, 90] as const

/** Goed: een vak verder. Fout: terug naar morgen. */
export function schedule(box: number | null, correct: boolean, today: string): { box: number; due: string } {
  const next = correct ? Math.min(INTERVALS.length - 1, (box ?? 0) + 1) : 0
  return { box: next, due: addDays(today, INTERVALS[next]!) }
}

export interface Progress { score: number; level: number; streak: number; answered: number; correct: number }
export const emptyProgress = (level = 1): Progress => ({ score: 0, level, streak: 0, answered: 0, correct: 0 })

/**
 * Score is een voortschrijdend gemiddelde (0 tot 100) gewogen naar niveau van de vraag.
 * Omhoog na drie goede antwoorden op rij op het eigen niveau, met een score van minstens 70. Omlaag nooit: een niveau is behaald.
 */
export function updateProgress(p: Progress, questionLevel: number, score: number): Progress {
  const correct = score >= 0.6
  const weight = p.answered === 0 ? 1 : 0.25 * (0.7 + 0.15 * (questionLevel - p.level + 2))
  const next = Math.min(1, Math.max(0.1, weight))
  const value = p.score + (score * 100 - p.score) * next
  const atLevel = questionLevel >= p.level
  const streak = correct ? p.streak + (atLevel ? 1 : 0) : 0
  const up = streak >= 3 && value >= 70 && p.level < 5
  return { score: value, level: up ? p.level + 1 : p.level, streak: up ? 0 : streak, answered: p.answered + 1, correct: p.correct + (correct ? 1 : 0) }
}

export interface Candidate { id: string; topic: string; level: number; type: string; fresh: boolean; seen: boolean; due: string | null }
export interface PickContext {
  today: string; progress: Record<string, Progress>; startLevel: number; difficulty: 'adaptief' | 'makkelijker' | 'moeilijker'; count: number
}

/** Vijf vragen: eerst wat herhaald moet worden (hooguit twee), dan nieuws, dan zwakke onderwerpen op het juiste niveau. */
export function pickQuestions(all: Candidate[], c: PickContext): string[] {
  const shift = c.difficulty === 'makkelijker' ? -1 : c.difficulty === 'moeilijker' ? 1 : 0
  const target = (topic: string) => Math.min(5, Math.max(1, (c.progress[topic]?.level ?? c.startLevel) + shift))
  const chosen: Candidate[] = []
  const take = (list: Candidate[], max: number, spread = true) => {
    for (const q of list) {
      if (chosen.length >= c.count || max <= 0) return
      if (chosen.includes(q) || (spread && chosen.some((x) => x.topic === q.topic))) continue
      chosen.push(q); max--
    }
  }
  const order = (a: Candidate, b: Candidate) =>
    Math.abs(a.level - target(a.topic)) - Math.abs(b.level - target(b.topic)) ||
    (c.progress[a.topic]?.score ?? 0) - (c.progress[b.topic]?.score ?? 0) || hash(a.id + c.today) - hash(b.id + c.today)
  const due = all.filter((q) => q.due && q.due <= c.today).sort((a, b) => a.due!.localeCompare(b.due!))
  const unseen = all.filter((q) => !q.seen).sort(order)
  take(due, 2, false)
  take(unseen.filter((q) => q.fresh), 2, false)
  take(unseen, c.count)
  take(unseen, c.count, false)
  // Alles al eens gezien: herhaal wat het eerst aan de beurt is.
  take(all.filter((q) => q.seen).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9')), c.count, false)
  return chosen.map((q) => q.id)
}

export function hash(s: string): number {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}

/** Aantal dagen achter elkaar geleerd. Vandaag nog niets gedaan breekt de reeks niet. */
export function dayStreak(days: string[], today: string): number {
  const set = new Set(days)
  let day = set.has(today) ? today : addDays(today, -1)
  let n = 0
  while (set.has(day)) { n++; day = addDays(day, -1) }
  return n
}
