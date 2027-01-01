import Link from 'next/link'
export default function NotFound() { return <div className="mx-auto max-w-xl p-6 pt-16"><h1 className="mb-2 text-2xl">Niet gevonden</h1><p className="mb-4 text-soft">Deze pagina of dit onderdeel bestaat niet.</p><Link className="btn" href="/">Naar het dashboard</Link></div> }
