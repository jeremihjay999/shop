import type { MetadataRoute } from 'next'

// Static robots.txt — served as a static asset with zero function CPU.
// AI crawlers are blocked outright (they are pure cost: every page they fetch
// regenerates ISR entries), while search engines keep full access. /api/ and
// the transactional pages are excluded from crawling.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/cart', '/checkout', '/confirmation'],
      },
      {
        userAgent: [
          'GPTBot',
          'ChatGPT-User',
          'OAI-SearchBot',
          'ClaudeBot',
          'Claude-Web',
          'CCBot',
          'Bytespider',
          'Google-Extended',
          'PerplexityBot',
          'Amazonbot',
          'Applebot-Extended',
          'Diffbot',
          'omgili',
        ],
        disallow: '/',
      },
    ],
  }
}
