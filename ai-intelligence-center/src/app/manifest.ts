import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'AI Intelligence Center', short_name: 'AI Center', description: 'Persoonlijke AI-kennisomgeving', lang: 'nl', start_url: '/', display: 'standalone', background_color: '#071d19', theme_color: '#071d19', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] }
}
