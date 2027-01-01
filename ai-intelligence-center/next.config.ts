import type { NextConfig } from 'next'

const security = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
]

const config: NextConfig = {
  // De map staat in een repository met een tweede project; zonder dit kiest Next de verkeerde hoofdmap.
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  outputFileTracingIncludes: { '/**': ['./supabase/migrations/*.sql'] },
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: security }],
}
export default config
