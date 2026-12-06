import { describe, expect, it } from 'vitest'
import { openFlash, sealFlash } from '@/lib/flash'

const flash = { form: 'changed', errors: [{ field: 'change', href: 'change', text: 'Enter what has changed' }], values: { change: 'Private words' } }

describe('the cookie that carries a form back to its page', () => {
  it('opens on the right form within 2 minutes', () => {
    const sealed = sealFlash(flash, 1000)
    expect(openFlash(sealed, 'changed', 1000 + 60_000)).toMatchObject(flash)
    expect(openFlash(sealed, 'changed', 1000 + 121_000)).toBeNull()
    expect(openFlash(sealed, 'check', 1000)).toBeNull()
  })

  it('cannot be read or changed by anyone without the key', () => {
    const sealed = sealFlash(flash, 1000)
    expect(Buffer.from(sealed, 'base64url').toString('latin1')).not.toContain('Private')
    const bytes = Buffer.from(sealed, 'base64url')
    bytes[bytes.length - 1] ^= 1
    expect(openFlash(bytes.toString('base64url'), 'changed', 1000)).toBeNull()
    expect(openFlash('nonsense', 'changed', 1000)).toBeNull()
    expect(openFlash(undefined, 'changed', 1000)).toBeNull()
  })
})
