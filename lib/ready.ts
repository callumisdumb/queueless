/**
 * Gets the demo ready the first time a page is opened: puts the made-up people into the demo case system
 * and copies their status into Queueless. It also copies everything again if the server's secret key has
 * changed, because each record's date of birth check is made with that key.
 */
import 'server-only'
import { resetDemo } from './case-system/actions'
import { countPeople } from './case-system/store'
import { syncAll } from './connector'
import { secretId } from './secret'
import { demoMode } from './service'
import { getSetting, setSetting } from './store'

export function ensureReady(now = Date.now()) {
  if (!demoMode()) return
  const key = secretId()
  if (countPeople() === 0) {
    resetDemo(now)
    setSetting('secretId', key)
    return
  }
  if (getSetting('secretId') !== key || !getSetting('lastSync')) {
    syncAll({ quiet: true, now })
    setSetting('secretId', key)
  }
}
