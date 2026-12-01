import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // /api/contact and /api/subscribe are POST-only: Googlebot finds them in
      // the form bundles, GETs them, gets 405 and files them under GSC
      // "Blocked due to other 4xx issue". Every other site in the network
      // already disallows /api/.
      disallow: '/api/',
    },
    // sitemap-legacy.xml (187 moved clinic URLs, all 308) is no longer listed
    // here: 2026-11-30 owner decision after GSC showed all 187 as redirects.
    // The file and the redirects stay; removing its GSC submission is the
    // owner's job.
    sitemap: ['https://www.thailandpethub.com/sitemap.xml'],
  }
}
