'use client'
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="mx-auto max-w-xl p-6 pt-16"><h1 className="mb-2 text-2xl">Dit lukte niet</h1><p className="mb-4 text-soft">De gegevens konden niet geladen worden. Er is niets verloren gegaan.</p><button className="btn" onClick={reset}>Opnieuw proberen</button></div>
}
