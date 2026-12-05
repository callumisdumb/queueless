/**
 * Who runs the service: a public body, such as a council or a health and social care partnership,
 * or a private provider, such as a registered care company.
 *
 * Set QUEUELESS_SECTOR=private for a private provider. It changes two things:
 *
 * 1. The look. Public bodies get the GOV.UK Design System look with their own brand, which the GOV.UK Service
 *    Manual allows for services that are not on GOV.UK. Private providers get a look of their own, so nobody
 *    takes a company's service for a council's. Both use the same accessible GOV.UK Frontend code underneath,
 *    which is open source under the MIT licence.
 * 2. Some wording. Complaints, for example, go to the Care Inspectorate rather than the Ombudsman.
 *
 * Set QUEUELESS_BRAND_COLOUR to the organisation's colour, such as #5b2a86. It is used for the header and,
 * for private providers, the buttons, so it must be dark enough for white text on it to be read easily.
 */
export type Sector = 'public' | 'private'

export const sector = (): Sector => (process.env.QUEUELESS_SECTOR === 'private' ? 'private' : 'public')

/** The partnership teal from the demo, which has a contrast ratio of 7.2 to 1 with white. */
export const DEFAULT_BRAND = '#106165'

/** The contrast ratio between a colour and white, from 1 to 21, worked out as WCAG describes. */
export function contrastWithWhite(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const luminance = 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2)
  return 1.05 / (luminance + 0.05)
}

/**
 * The brand colour to use. A colour that is not a 6 digit hex code, or that white text would be hard to read on
 * (a contrast ratio under 4.5 to 1, the WCAG AA level for normal text), is ignored and the default is used.
 */
export function brandColour(raw = process.env.QUEUELESS_BRAND_COLOUR): string {
  const value = (raw || '').trim().toLowerCase()
  if (!/^#[0-9a-f]{6}$/.test(value)) return DEFAULT_BRAND
  return contrastWithWhite(value) >= 4.5 ? value : DEFAULT_BRAND
}
