/**
 * Where the two databases live. They are separate files on purpose.
 *
 * queueless.db is the service's own store: the small status records, messages on their way out and the wording.
 * demo-case-system.db stands in for the council's case system, such as Eclipse, CareFirst or Liquidlogic.
 * It holds names, addresses and the rest, which is why it is kept apart, and it only exists in demo mode.
 */
import path from 'node:path'

export function queuelessDbFile(): string {
  return process.env.QUEUELESS_DB || path.join(process.cwd(), 'data', 'queueless.db')
}

export function caseSystemDbFile(): string {
  const own = queuelessDbFile()
  if (own === ':memory:') return ':memory:'
  return process.env.DEMO_CASE_SYSTEM_DB || path.join(path.dirname(own), 'demo-case-system.db')
}
