/** Datums als 'JJJJ-MM-DD' in de tijdzone van de gebruiker. De klok komt altijd als argument binnen. */
export const localDay = (at: Date, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)

export const localHour = (at: Date, timeZone: string) =>
  Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(at))

export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000)

/** Volgnummer van een dag of week, om te rouleren zonder iets op te slaan. */
export const dayNumber = (day: string) => daysBetween('2024-01-01', day)
export const weekNumber = (day: string) => Math.floor(dayNumber(day) / 7)
export const weekStart = (day: string) => addDays('2024-01-01', weekNumber(day) * 7)

/** Moet de geplande taak nu draaien? Vercel kent alleen UTC, dus zomer- en wintertijd lossen we hier op. */
export const shouldRunScheduled = (now: Date, timeZone: string, hour: number, completedToday: boolean) =>
  !completedToday && localHour(now, timeZone) >= hour
