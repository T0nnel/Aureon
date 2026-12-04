import { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://aureon.ai').replace(/\/$/, '')

  // Only list routes that actually exist (verified against src/app).
  const routes: Array<{ path: string; priority: number; changeFrequency: 'weekly' | 'monthly' }> = [
    { path: '', priority: 1.0, changeFrequency: 'weekly' },
    { path: '/pricing', priority: 0.9, changeFrequency: 'monthly' },
    { path: '/demo', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/ai-invoice-follow-up', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/ai-for-agencies', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/login', priority: 0.6, changeFrequency: 'monthly' },
    { path: '/security', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/privacy', priority: 0.3, changeFrequency: 'monthly' },
    { path: '/terms', priority: 0.3, changeFrequency: 'monthly' },
    { path: '/eula', priority: 0.3, changeFrequency: 'monthly' },
  ]

  const lastModified = new Date()
  return routes.map(({ path, priority, changeFrequency }) => ({
    url: `${baseUrl}${path}`,
    lastModified,
    changeFrequency,
    priority,
  }))
}
