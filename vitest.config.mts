import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
  resolve: {
    alias: {
      '@': root.replace(/\/$/, ''),
      /* "server-only" stops server code being bundled for the browser. Under test there is no browser, so it is swapped for nothing. */
      'server-only': `${root}tests/empty.ts`,
    },
  },
})
