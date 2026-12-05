/**
 * Starts the built app for the browser tests, against a database that is thrown away first
 * so every run begins from the same made-up people. Run `npm run build` before the tests.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'

const port = process.env.PORT || '4321'
const db = process.env.QUEUELESS_DB
if (!db) throw new Error('Set QUEUELESS_DB so the tests never touch a real database.')

mkdirSync(path.dirname(db), { recursive: true })
for (const suffix of ['', '-wal', '-shm']) rmSync(db + suffix, { force: true })

const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', port, '-H', '127.0.0.1'], { stdio: 'inherit' })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
child.on('exit', (code) => process.exit(code ?? 0))
