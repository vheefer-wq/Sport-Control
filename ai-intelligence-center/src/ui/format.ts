const TZ = 'Europe/Amsterdam'
export const fmt = (n: number, digits = 0) => new Intl.NumberFormat('nl-NL', { maximumFractionDigits: digits }).format(n)
export const usd = (n: number | null) => n === null ? 'Onbekend' : `$${new Intl.NumberFormat('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 3 }).format(n)}`
export const tokens = (n: number | null) => n === null ? 'Onbekend' : n >= 1e6 ? `${fmt(n / 1e6, 1)} mln` : n >= 1000 ? `${fmt(n / 1000)}k` : fmt(n)
export const day = (d: Date | string | null) => d ? new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }).format(new Date(d)) : 'Datum onbekend'
export const moment = (d: Date | string | null) => d ? new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(new Date(d)) : 'Nog nooit'
/** Kort en herkenbaar: Vandaag, Gisteren, of de datum. */
export const near = (d: Date | string | null, now = new Date()) => {
  if (!d) return 'Datum onbekend'
  const key = (x: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(x), at = new Date(d)
  return key(at) === key(now) ? 'Vandaag' : key(at) === key(new Date(now.getTime() - 86_400_000)) ? 'Gisteren' : new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'long', timeZone: TZ }).format(at)
}
/** Releasedatums kunnen ook alleen een jaar of maand zijn. */
export const release = (s: string | null) => !s ? 'Onbekend' : s.length === 10 ? day(`${s}T12:00:00Z`) : s.length === 7 ? new Intl.DateTimeFormat('nl-NL', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${s}-15`)) : s
