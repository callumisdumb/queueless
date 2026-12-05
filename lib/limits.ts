/**
 * Brakes on guessing. Each counts failed tries for a key, such as a reference number or a caller's address,
 * and stops further tries for that key once there have been too many inside the time window.
 * They live in memory, so they reset when the server restarts. A service with more than one server
 * would need to keep them in a shared store instead.
 */
export const MINUTE = 60_000
export const HOUR = 60 * MINUTE

export class Brake {
  private hits = new Map<string, { count: number; until: number }>()

  constructor(
    readonly max: number,
    readonly windowMs: number,
  ) {}

  private current(key: string, now: number) {
    const hit = this.hits.get(key)
    if (hit && hit.until <= now) {
      this.hits.delete(key)
      return undefined
    }
    return hit
  }

  blocked(key: string, now = Date.now()): boolean {
    return (this.current(key, now)?.count ?? 0) >= this.max
  }

  /** How many more failed tries are allowed before the brake goes on. */
  left(key: string, now = Date.now()): number {
    return Math.max(0, this.max - (this.current(key, now)?.count ?? 0))
  }

  fail(key: string, now = Date.now()) {
    if (this.hits.size > 10_000) for (const [k, hit] of this.hits) if (hit.until <= now) this.hits.delete(k)
    if (this.hits.size > 10_000) this.hits.clear()
    const hit = this.current(key, now)
    this.hits.set(key, { count: (hit?.count ?? 0) + 1, until: hit?.until ?? now + this.windowMs })
  }

  clear(key: string) {
    this.hits.delete(key)
  }

  clearAll() {
    this.hits.clear()
  }
}

const holder = globalThis as unknown as { __queuelessBrakes?: ReturnType<typeof makeBrakes> }

function makeBrakes() {
  return {
    /** 5 wrong dates of birth for one reference, then that reference waits an hour. */
    personRef: new Brake(5, HOUR),
    /** 10 wrong tries from one caller, whatever the reference, then that caller waits an hour. */
    personCaller: new Brake(10, HOUR),
    /** 5 wrong staff passcodes from one caller, then 10 minutes. */
    staffCaller: new Brake(5, 10 * MINUTE),
    /** 100 wrong staff passcodes from anyone, then staff sign-in pauses for everyone for 10 minutes. */
    staffEveryone: new Brake(100, 10 * MINUTE),
  }
}

export function brakes() {
  holder.__queuelessBrakes ??= makeBrakes()
  return holder.__queuelessBrakes
}
