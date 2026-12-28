import type { MetadataRoute } from 'next'
import { DOCS } from '@/lib/docs'
import { SITE_URL } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['', '/overview', '/dashboard', '/terminal', '/markets', '/positions', '/circles', '/map', '/launch', '/stats']
  const now = new Date()
  return [
    ...pages.map((p) => ({ url: `${SITE_URL}${p}`, lastModified: now, changeFrequency: (p === '' || p === '/dashboard' || p === '/markets' ? 'hourly' : 'weekly') as 'hourly' | 'weekly', priority: p === '' ? 1 : 0.7 })),
    ...DOCS.map((d) => ({ url: `${SITE_URL}/docs${d.slug ? `/${d.slug}` : ''}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.5 })),
  ]
}
