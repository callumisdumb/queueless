import type { NextConfig } from 'next'
import { allowedHosts } from './lib/origin'

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    serverActions: {
      /*
       * Forms post to server actions, and Next.js turns away a post whose Origin does not match the host it sees.
       * Behind a proxy, tunnel or preview pane that does not pass on the browser's address, list that address in
       * QUEUELESS_ALLOWED_ORIGINS. See lib/origin.ts.
       */
      allowedOrigins: allowedHosts(),
    },
  },
  partialPrefetching: true,
  poweredByHeader: false,
  /*
   * The app has no images to resize, so the built-in image resizer is given nothing it is allowed to touch.
   * Image handling was where several of the 2026 Next.js security fixes landed, so the door stays shut.
   */
  images: { localPatterns: [], remotePatterns: [] },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          /* Tracker addresses contain a reference, so nothing about them is sent to other sites. */
          { key: 'Referrer-Policy', value: 'same-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          /* Browsers only act on this over HTTPS, so it is harmless on a developer's own machine. */
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
        ],
      },
    ]
  },
}

export default nextConfig
