import type { MetadataRoute } from 'next'

/** Personal records live here, so every crawler is asked to stay out. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: '/' } }
}
