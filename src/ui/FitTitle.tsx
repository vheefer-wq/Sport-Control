/** Grote titel die krimpt tot het langste woord past, zodat een woord nooit wordt afgebroken. */
export function FitTitle({ text, max, className = '' }: { text: string; max: number; className?: string }) {
  const longest = Math.max(...text.split(/[\s-]/).map((w) => w.length))
  return <h1 className={`display ${className}`} style={{ fontSize: `min(${max}px, calc((100vw - 44px) / ${(longest * 0.77).toFixed(2)}))` }}>{text}</h1>
}
