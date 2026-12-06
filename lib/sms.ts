/**
 * How many text messages a piece of wording goes out as.
 *
 * UK networks send texts in the GSM alphabet: 160 characters in one text, or 153 in each part of a longer one.
 * A few symbols take two places. One character from outside that alphabet, such as a curly quote or an emoji,
 * switches the whole text to a wider alphabet with room for 70 characters, or 67 in each part.
 * A text provider may swap some of those characters for plain ones before sending, so treat this as a guide.
 */
const BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
)
const DOUBLE = new Set('^{}\\[~]|€')

export interface TextSize {
  /** Places the text takes up, counted the way the networks count them. */
  length: number
  /** How many texts it is sent as. */
  parts: number
  /** Characters that force the wider alphabet. Empty for an ordinary text. */
  odd: string[]
}

export function textSize(message: string): TextSize {
  const chars = [...message]
  const odd = [...new Set(chars.filter((ch) => !BASIC.has(ch) && !DOUBLE.has(ch)))]
  if (odd.length) {
    const length = message.length // counted in UTF-16 units, which is how the wider alphabet is measured
    return { length, parts: length <= 70 ? 1 : Math.ceil(length / 67), odd }
  }
  const length = chars.reduce((n, ch) => n + (DOUBLE.has(ch) ? 2 : 1), 0)
  return { length, parts: length <= 160 ? 1 : Math.ceil(length / 153), odd }
}
