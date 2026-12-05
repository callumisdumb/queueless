'use server'

/**
 * Every form on the site posts to one of these. Each is an ordinary HTML form submission,
 * so it works with JavaScript switched off, and each ends by sending the browser to a page.
 * Staff actions check the sign-in themselves: a hidden page is not a locked one.
 */
import { redirect } from 'next/navigation'
import { demoCases, incoming } from '@/content/demo'
import { isPolicyKey } from '@/content/policies'
import { isSystemKey } from '@/content/systems'
import { caller, clearFailures, isStaff, lockOn, lockedOut, noteFailure, passcodeMatches, safeNext, startSession } from '@/lib/auth'
import { act, context, demoMode, readOverrides, trackerLink, writeOverrides } from '@/lib/data'
import { ukLocalToIso } from '@/lib/format'
import {
  addNote,
  advance,
  answerStill,
  askToStop,
  closeAfterCall,
  keepAfterCall,
  logCall,
  markRecorded,
  postMessage,
  reopen,
  reportChange,
  savePrep,
  saveReview,
  sendCheckin,
  setBand,
  stepBack,
  unmarkRecorded,
} from '@/lib/mutations'
import { cleanRef, isQueueFilter, needsCheckin } from '@/lib/rules'
import { addCases, deleteSetting, getCase, listCases, replaceCases, setSetting } from '@/lib/store'
import { checkWording, isWordKey } from '@/lib/wording'

const text = (form: FormData, name: string) => String(form.get(name) ?? '')
const many = (form: FormData, name: string) => form.getAll(name).map(String)

/** The part of an address that says what just happened and when. Pages only show the line for it while it is recent. */
const said = (code: string) => `done=${code}&at=${Date.now()}`

/** The reference from the form, or straight back to the start if it is not a real one. */
function refFrom(form: FormData): string {
  const ref = cleanRef(form.get('ref'))
  if (!ref) redirect('/')
  return ref
}

async function staffOnly() {
  if (!(await isStaff())) redirect('/staff/sign-in')
}

/** Where a staff form returns to: the same record, with the queue filter and search left as they were. */
function staffUrl(form: FormData, ref: string, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams()
  if (ref) p.set('case', ref)
  const filter = text(form, 'filter')
  if (isQueueFilter(filter) && filter !== 'all') p.set('filter', filter)
  const q = text(form, 'q').trim().slice(0, 60)
  if (q) p.set('q', q)
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v)
  if (extra.done) p.set('at', String(Date.now()))
  const query = p.toString()
  return query ? `/staff?${query}` : '/staff'
}

/* ---------- the person ---------- */

/*
 * Each of these only says "that worked" when it did. A form sent from an old page, for a request that has
 * since closed for example, goes back to the tracker with no confirmation, and the page shows how things stand.
 */
export async function answerCheckin(form: FormData) {
  const ref = refFrom(form)
  const out = act(ref, answerStill)
  if (!out.found) redirect('/')
  redirect(out.result.ok ? `/t/${ref}?${said('checkin')}` : `/t/${ref}`)
}

export async function sendStop(form: FormData) {
  const ref = refFrom(form)
  const out = act(ref, askToStop)
  if (!out.found) redirect('/')
  redirect(out.result.ok ? `/t/${ref}?${said('stop')}` : `/t/${ref}`)
}

export async function sendChange(form: FormData) {
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => reportChange(c, { types: many(form, 'types'), text: text(form, 'text'), by: text(form, 'by') }, ctx))
  if (!out.found) redirect('/')
  if (!out.result.ok) redirect(`/t/${ref}/change?err=empty`)
  redirect(`/t/${ref}?${said('change')}`)
}

export async function sendReady(form: FormData) {
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) =>
    savePrep(
      c,
      {
        matters: text(form, 'matters'),
        hard: many(form, 'hard'),
        who: text(form, 'who'),
        access: text(form, 'access'),
        times: many(form, 'times'),
        short: form.get('short') === 'on',
        comms: text(form, 'comms'),
      },
      ctx,
    ),
  )
  if (!out.found) redirect('/')
  if (!out.result.ok) redirect(out.result.error === 'empty' ? `/t/${ref}/ready?err=empty` : `/t/${ref}`)
  redirect(`/t/${ref}?${said('prep')}`)
}

/* ---------- staff: one record ---------- */

export async function changePriority(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => setBand(c, form.get('band'), form.get('why'), ctx))
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) redirect(staffUrl(form, ref, { err: out.result.error, band: text(form, 'band') }))
  redirect(staffUrl(form, ref, { done: 'band' }))
}

export async function moveOn(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) =>
    advance(
      c,
      {
        from: text(form, 'from'),
        assessor: text(form, 'assessor'),
        when: ukLocalToIso(text(form, 'when')),
        risk: text(form, 'risk'),
        service: text(form, 'service'),
        hours: text(form, 'hours'),
        advice: text(form, 'advice'),
      },
      ctx,
    ),
  )
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) redirect(staffUrl(form, ref, { err: out.result.error, risk: text(form, 'risk'), service: text(form, 'service') }))
  redirect(staffUrl(form, ref, { done: out.result.moved === 'arranging' && !out.result.eligible ? 'outcome' : 'moved' }))
}

/** Where a staff form goes when its change was refused because the record had already moved on. */
function refused(form: FormData, ref: string, error: string): never {
  redirect(staffUrl(form, ref, { err: ['moved', 'stale', 'closed'].includes(error) ? error : 'already' }))
}

export async function moveBack(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => stepBack(c, ctx, text(form, 'from')))
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) refused(form, ref, out.result.error)
  redirect(staffUrl(form, ref, { done: 'back' }))
}

export async function reviewChange(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => saveReview(c, { id: text(form, 'change'), band: text(form, 'band'), reply: text(form, 'reply') }, ctx))
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) refused(form, ref, out.result.error)
  redirect(staffUrl(form, ref, { done: 'review' }))
}

export async function stopDecision(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const close = form.get('decision') === 'close'
  const out = act(ref, close ? closeAfterCall : keepAfterCall)
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) refused(form, ref, out.result.error)
  redirect(staffUrl(form, ref, { done: close ? 'closed' : 'kept' }))
}

export async function phoned(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, logCall)
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) refused(form, ref, out.result.error)
  redirect(staffUrl(form, ref, { done: 'call' }))
}

export async function postUpdate(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => postMessage(c, form.get('message'), ctx))
  redirect(staffUrl(form, ref, out.found && out.result.ok ? { done: 'msg' } : { err: 'msg' }))
}

export async function checkinOne(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => sendCheckin(c, 'Check-in text sent', ctx))
  redirect(staffUrl(form, ref, out.found && out.result.ok ? { done: 'checkin' } : { err: 'closed' }))
}

export async function note(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, (c, ctx) => addNote(c, form.get('note'), ctx))
  redirect(staffUrl(form, ref, out.found && out.result.ok ? { done: 'note' } : { err: 'note' }))
}

export async function reopenCase(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const out = act(ref, reopen)
  if (!out.found) redirect(staffUrl(form, '', { err: 'gone' }))
  if (!out.result.ok) refused(form, ref, out.result.error)
  redirect(staffUrl(form, ref, { done: 'reopened' }))
}

/* ---------- staff: the whole list ---------- */

export async function setPolicy(form: FormData) {
  await staffOnly()
  const policy = form.get('policy')
  if (isPolicyKey(policy)) setSetting('policy', policy)
  redirect(staffUrl(form, cleanRef(form.get('ref')), { done: 'policy' }))
}

/** Sends a check-in to everyone who has waited four weeks or more without one. */
export async function checkinDue(form: FormData) {
  await staffOnly()
  const now = Date.now()
  let sent = 0
  for (const c of listCases().filter((x) => needsCheckin(x, now))) {
    const out = act(c.ref, (d, ctx) => sendCheckin(d, 'Check-in text sent with a check of the list', ctx))
    if (out.found && out.saved) sent++
  }
  redirect(staffUrl(form, '', sent ? { done: 'batch', n: String(sent), tools: '1' } : { done: 'none', tools: '1' }))
}

export async function resetDemo() {
  await staffOnly()
  if (!demoMode()) redirect('/staff?err=demo')
  const ctx = context()
  replaceCases(demoCases(ctx.now, ctx.t, trackerLink))
  for (const key of ['lastPull', 'policy', 'system']) deleteSetting(key)
  redirect(`/staff?${said('reset')}`)
}

/* ---------- staff: the link to the case system ---------- */

export async function setSystem(form: FormData) {
  await staffOnly()
  const system = form.get('system')
  if (isSystemKey(system)) setSetting('system', system)
  redirect(`/link?${said('system')}`)
}

/** Pretend pull: up to three made-up people arrive as if they were already waiting in the case system. */
export async function pullNew() {
  await staffOnly()
  /* The pull is pretend. Outside the demo there is nothing connected to pull from, so it does nothing. */
  if (!demoMode()) redirect('/link#pull')
  const ctx = context()
  const fresh = incoming(ctx.now, ctx.t, trackerLink, ctx.system).filter((c) => !getCase(c.ref)).slice(0, 3)
  const added = addCases(fresh)
  setSetting('lastPull', JSON.stringify({ at: new Date(ctx.now).toISOString(), names: added.map((c) => c.name), system: ctx.system }))
  redirect(`/link?${said('pull')}#pull`)
}

export async function markItem(form: FormData) {
  await staffOnly()
  const ref = refFrom(form)
  const undo = form.get('undo') === '1'
  const id = text(form, 'item')
  const out = act(ref, (c, ctx) => (undo ? unmarkRecorded(c, id, ctx) : markRecorded(c, id, ctx)))
  const fromLink = form.get('from') === 'link'
  if (!out.found || !out.result.ok) redirect(fromLink ? '/link#to-record' : staffUrl(form, out.found ? ref : '', { err: out.found ? 'already' : 'gone' }))
  const done = undo ? 'unrecorded' : 'recorded'
  redirect(fromLink ? `/link?${said(done)}#to-record` : staffUrl(form, ref, { done }))
}

/* ---------- staff: wording ---------- */

function wordingUrl(form: FormData, extra: Record<string, string>, key = ''): string {
  const p = new URLSearchParams()
  const q = text(form, 'q').trim().slice(0, 60)
  const g = text(form, 'g')
  if (q) p.set('q', q)
  else if (/^[a-z]{2,12}$/.test(g)) p.set('g', g)
  for (const [k, v] of Object.entries(extra)) if (v) p.set(k, v)
  if (extra.done) p.set('at', String(Date.now()))
  const query = p.toString()
  return `/wording${query ? `?${query}` : ''}${key ? `#w-${key}` : ''}`
}

export async function saveWording(form: FormData) {
  await staffOnly()
  const key = form.get('key')
  if (!isWordKey(key)) redirect('/wording')
  const value = text(form, 'value').replace(/\r\n/g, '\n').trim()
  const problem = checkWording(key, value)
  if (problem) redirect(wordingUrl(form, { edit: key, err: problem, draft: value.slice(0, 700) }, key))
  const overrides = readOverrides()
  overrides[key] = value
  writeOverrides(overrides)
  redirect(wordingUrl(form, { done: 'saved', k: key }, key))
}

export async function restoreWording(form: FormData) {
  await staffOnly()
  const key = form.get('key')
  if (!isWordKey(key)) redirect('/wording')
  const overrides = readOverrides()
  delete overrides[key]
  writeOverrides(overrides)
  redirect(wordingUrl(form, { done: 'restored', k: key }, key))
}

export async function restoreAllWording() {
  await staffOnly()
  writeOverrides({})
  redirect(`/wording?${said('restoredAll')}`)
}

/* ---------- signing in ---------- */

export async function signIn(form: FormData) {
  const next = safeNext(form.get('next'))
  if (!lockOn()) redirect(next)
  const who = await caller()
  if (lockedOut(who)) redirect('/staff/sign-in?err=locked')
  if (!passcodeMatches(text(form, 'passcode'))) {
    noteFailure(who)
    redirect(`/staff/sign-in?err=wrong&next=${encodeURIComponent(next)}`)
  }
  clearFailures(who)
  await startSession()
  redirect(next)
}
