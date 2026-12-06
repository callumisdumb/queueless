/** Where the test servers listen, and the passcode the locked ones start with. Used by the tests only. */
export const OPEN_URL = 'http://127.0.0.1:4321'
export const LOCKED_URL = 'http://127.0.0.1:4322'
export const LIVE_URL = 'http://127.0.0.1:4323'
export const TEST_PASSCODE = 'only-for-the-automated-tests'
/** Each server keeps its databases and key file in its own folder. */
export const OPEN_DIR = '.tmp/e2e-open'
