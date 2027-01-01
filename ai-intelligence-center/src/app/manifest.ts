import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'AI Intelligence Center', short_name: 'AI Center', description: 'Persoonlijke AI-kennisomgeving', lang: 'nl', start_url: '/', display: 'standalone', background_color: '#0b0d10', theme_color: '#0b0d10', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }] }
}
