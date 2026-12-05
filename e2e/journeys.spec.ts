/**
 * The main journeys, for a person who is waiting and for the team.
 * This file runs twice: once with JavaScript and once with it switched off.
 */
import { DAY, fmtDate, isoToUkLocal, ukLocalToIso } from '../lib/format'
import { WHO, actionField, expect, notice, openRecord, resetDemo, row, test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await resetDemo(page)
})

test.describe('someone who is waiting', () => {
  test('finds their request from a reference typed any old way', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where is my assessment?')
    await expect(page.getByRole('link', { name: /^Moira Kennoway/ })).toContainText('Checked by the duty team')
    await page.getByLabel('Reference').fill('ql 7h3k')
    await page.getByRole('button', { name: 'Find my request' }).click()

    await expect(page).toHaveURL(/\/t\/QL-7H3K$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
    await expect(page.locator('.ticket-hello')).toContainText('Hello Moira.')
    await expect(page.locator('.ticket-stub')).toContainText('QL-7H3K')
    await expect(page.locator('.stop.here')).toContainText('Checked by the duty team')
    await expect(page.locator('.urgent')).toContainText('call 999')
    await expect(page.getByRole('heading', { name: 'Who to call' })).toBeVisible()
  })

  test('is told plainly when a reference is not found', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('Reference').fill('QL-0000')
    await page.getByRole('button', { name: 'Find my request' }).click()

    await expect(page.locator('#e-find')).toHaveText("We can't find that reference. Check the letters and numbers, or call 01632 960141.")
    await expect(page.getByLabel('Reference')).toHaveValue('QL-0000')
    await expect(page.getByLabel('Reference')).toHaveAttribute('aria-invalid', 'true')
  })

  test('gets a clear page from an address with a reference nobody has', async ({ page }) => {
    await page.goto('/t/QL-0000')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Where is my assessment?')
    await expect(page.locator('main .err')).toContainText("We can't find that reference")
    await page.getByRole('link', { name: 'Find my request' }).click()
    await expect(page.getByLabel('Reference')).toBeVisible()
  })

  test('answers a check-in in one tap, and the answer reaches the team', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}`)
    await expect(page.getByRole('heading', { name: 'Quick check. Do you still need this?' })).toBeVisible()
    await page.getByRole('button', { name: 'Yes, I still need it' }).click()

    await expect(notice(page)).toHaveText('Thanks. You stay on the list.')
    await expect(page.getByRole('heading', { name: 'Quick check. Do you still need this?' })).toHaveCount(0)
    await expect(page.locator('.updates li').first()).toContainText('You told us you still need this')

    const record = await openRecord(page, WHO.onTheList)
    await expect(record.locator('.outlist')).toContainText('Check-in answer')
    await expect(record).toContainText('still needs it')
  })

  test('reports a change, the team sees it flagged, and the reply comes back', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}`)
    await page.getByRole('link', { name: 'Tell us something has changed' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('What has changed?')
    await page.getByLabel("I've had a fall or been in hospital").check()
    await page.getByLabel('Anything you want to add (optional)').fill('Fell on the stairs on Tuesday. My neighbour found me.')
    await page.getByLabel('Who is filling this in?').selectOption({ label: 'A relative or carer' })
    await page.getByRole('button', { name: 'Send update' }).click()

    await expect(notice(page)).toHaveText('Update sent to the team.')
    await expect(page.locator('main .note')).toContainText('We have the update sent on')
    await expect(page.getByRole('heading', { name: 'Quick check. Do you still need this?' })).toHaveCount(0)

    await page.goto('/staff')
    await expect(row(page, WHO.onTheList)).toContainText('Change reported')
    await expect(page.locator('.strip .look')).toHaveText(/^4\s*need a look$/)

    const record = await openRecord(page, WHO.onTheList)
    await expect(record.locator('blockquote')).toHaveText('Fell on the stairs on Tuesday. My neighbour found me.')
    await expect(record.locator('.lookbox')).toContainText('A relative or carer')
    await record.getByLabel('Priority after reading this').selectOption({ label: 'Critical' })
    await record.getByLabel('Reply to Moira, who will see it').fill('Thank you. A worker will phone you tomorrow morning.')
    await record.getByRole('button', { name: 'Save review' }).click()

    await expect(notice(page)).toHaveText('Review saved.')
    await expect(row(page, WHO.onTheList)).not.toContainText('Change reported')
    await expect(row(page, WHO.onTheList).locator('.band')).toHaveText('Critical')

    await page.goto(`/t/${WHO.onTheList}`)
    await expect(page.locator('.updates')).toContainText('Reply from the team: Thank you. A worker will phone you tomorrow morning.')
  })

  test('cannot send an empty change, and is told what to do instead', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}/change`)
    await page.getByRole('button', { name: 'Send update' }).click()

    await expect(page).toHaveURL(/\/change/)
    await expect(page.locator('#e-change')).toHaveText('Tick at least one box or write a line so we know what has changed.')
  })

  test('says they may not need it, and nothing closes until a worker has phoned', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}`)
    await page.getByRole('link', { name: "I don't need this now" }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("Tell the team you don't need this now?")
    await expect(page.locator('main')).toContainText('Nothing closes yet. A worker will phone Moira')
    await page.getByRole('button', { name: 'Yes, tell the team' }).click()

    await expect(notice(page)).toHaveText('We have told the team. They will phone before closing anything.')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
    await expect(page.locator('main .note')).toContainText('We will phone before we close anything')

    const record = await openRecord(page, WHO.onTheList)
    await expect(record.getByRole('heading', { name: 'Moira may not need this now' })).toBeVisible()
    await record.getByRole('button', { name: 'Confirmed by phone, close it' }).click()
    await expect(notice(page)).toHaveText('Request closed.')

    await page.goto(`/t/${WHO.onTheList}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('This request is closed')
    await expect(page.locator('.updates')).toContainText('We closed this request after speaking to you')
  })

  test('sends get-ready answers before the visit and can change them later', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}`)
    await page.getByRole('link', { name: 'Answer the questions' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Get ready for your visit')
    await page.getByLabel('What matters most to you right now?').fill('Staying in my own home and cooking for myself.')
    await page.getByLabel('Meals and drinks').check()
    await page.getByLabel('How do we get in?').selectOption({ label: 'There is a key safe' })
    await page.getByLabel('Mornings').check()
    await page.getByLabel('I can take a visit at short notice if a time comes free').check()
    await page.getByRole('button', { name: 'Send my answers' }).click()

    await expect(notice(page)).toHaveText('Thanks. Your answers are with the team.')
    await expect(page.getByRole('heading', { name: 'Your get-ready answers are in' })).toBeVisible()

    const record = await openRecord(page, WHO.onTheList)
    await expect(record.locator('dl.kv')).toContainText('Staying in my own home and cooking for myself')
    await expect(record.locator('dl.kv')).toContainText('Meals and drinks')
    await expect(record.locator('dl.kv')).toContainText('There is a key safe')
    await expect(page.locator('#cut-sum')).toContainText('2 can come at short notice')
    await expect(page.locator('#cut-sum')).toContainText('3 of 8 have sent get-ready answers')

    await page.goto(`/t/${WHO.onTheList}/ready`)
    await expect(page.getByLabel('What matters most to you right now?')).toHaveValue('Staying in my own home and cooking for myself.')
    await expect(page.getByLabel('Meals and drinks')).toBeChecked()
    await expect(page.getByLabel('Mornings')).toBeChecked()
    await expect(page.getByLabel('Afternoons')).not.toBeChecked()
  })

  test('is not allowed to send a get-ready form with nothing in it', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}/ready`)
    await page.getByRole('button', { name: 'Send my answers' }).click()
    await expect(page.locator('#e-prep')).toHaveText('Answer at least one question, or go back.')
  })

  test('says a booked visit no longer suits, and the team sees who could take the time', async ({ page }) => {
    await page.goto(`/t/${WHO.booked}`)
    await page.getByRole('link', { name: "I can't make this time" }).click()
    await expect(page.getByLabel("I can't make my appointment")).toBeChecked()
    await page.getByRole('button', { name: 'Send update' }).click()
    await expect(notice(page)).toHaveText('Update sent to the team.')

    const record = await openRecord(page, WHO.booked)
    await expect(record.locator('.lookbox .note')).toContainText('that time is free. 1 person can take a visit at short notice.')
    await record.getByRole('link', { name: 'Show who can take it' }).click()
    await expect(page.locator('.qrow')).toHaveCount(1)
    await expect(row(page, WHO.assigned)).toContainText('Farid Rahimi')
  })

  test('is told plainly when a form no longer applies to them', async ({ page }) => {
    await page.goto(`/t/${WHO.started}/stop`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("Tell the team you don't need this now?")
    await expect(page.locator('main')).toContainText('There is nothing to cancel. This request has already finished.')
    await expect(page.getByRole('button', { name: 'Yes, tell the team' })).toHaveCount(0)

    await page.goto(`/t/${WHO.notFunded}/ready`)
    await expect(page.locator('main')).toContainText('Your assessment has already happened, so they are closed now.')
    await page.getByRole('link', { name: 'Go back' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Assessment done. Here is what was decided')
  })

  test('gets no thank-you for answering a check-in the team has already dealt with', async ({ page, baseURL }) => {
    await page.goto(`/t/${WHO.silent}`)
    const field = await actionField(page.locator('.checkin form'))

    const record = await openRecord(page, WHO.silent)
    await record.getByRole('button', { name: 'Phoned, still needs it' }).click()
    await expect(notice(page)).toHaveText('Call logged.')

    /* The old page is still open somewhere, and its button is pressed now. */
    const late = await page.request.post(`/t/${WHO.silent}`, { multipart: { [field]: '', ref: WHO.silent }, headers: { Origin: baseURL as string }, maxRedirects: 0 })
    expect(late.status()).toBe(303)
    expect(late.headers().location).toMatch(/\/t\/QL-2K7Y$/)

    await page.goto(`/t/${WHO.silent}`)
    await expect(page.locator('.updates')).not.toContainText('You told us you still need this')
  })

  test('is not shown an old confirmation again when the address is reused later', async ({ page }) => {
    await page.goto(`/t/${WHO.onTheList}?done=checkin&at=${Date.now()}`)
    await expect(notice(page)).toHaveText('Thanks. You stay on the list.')

    await page.goto(`/t/${WHO.onTheList}?done=checkin&at=${Date.now() - 5 * 60_000}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
    await expect(notice(page)).toHaveCount(0)

    await page.goto(`/t/${WHO.onTheList}?done=checkin`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
    await expect(notice(page)).toHaveCount(0)
  })

  test('sees a decision not to fund explained, with what was suggested', async ({ page }) => {
    await page.goto(`/t/${WHO.notFunded}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Assessment done. Here is what was decided')
    await expect(page.locator('.ticket-main')).toContainText('moderate risk')
    await expect(page.locator('.ticket-main')).toContainText('critical risk only')
    await expect(page.getByRole('heading', { name: 'If you disagree with a decision' })).toBeVisible()
    await expect(page.getByRole('link', { name: "I don't need this now" })).toHaveCount(0)
  })
})

test.describe('the team', () => {
  test('sees the queue add up the published counts, most pressing first', async ({ page }) => {
    await page.goto('/staff')
    const strip = page.locator('.strip > *')
    await expect(strip.nth(0)).toHaveText(/^8\s*waiting for an assessment$/)
    await expect(strip.nth(1)).toHaveText(/^2\s*assessed, waiting for care at home$/)
    await expect(strip.nth(2)).toHaveText(/^31\.5\s*care hours a week not yet in place$/)
    await expect(strip.nth(3)).toHaveText(/^3\s*need a look$/)
    await expect(page.locator('.qrow')).toHaveCount(12)
    await expect(page.locator('.qrow.flag')).toHaveCount(3)
    await expect(page.locator('.qrow').nth(3)).toContainText('Hamish Auchterlonie')
  })

  test('filters and searches the queue', async ({ page }) => {
    await page.goto('/staff')
    await page.getByRole('link', { name: 'Needs a look' }).click()
    await expect(page.locator('.qrow')).toHaveCount(3)
    await page.getByRole('link', { name: 'Started or closed' }).click()
    await expect(page.locator('.qrow')).toHaveCount(2)
    await page.getByRole('link', { name: 'Everyone' }).click()

    await page.getByRole('searchbox', { name: 'Search name or reference' }).fill('glenshaw')
    await page.getByRole('button', { name: 'Search' }).click()
    await expect(page.locator('.qrow')).toHaveCount(3)

    await page.getByRole('searchbox', { name: 'Search name or reference' }).fill('nobody at all')
    await page.getByRole('button', { name: 'Search' }).click()
    await expect(page.locator('.empty')).toHaveText('Nobody matches. Clear the search or pick another filter.')
  })

  test('has to give a reason before a priority changes', async ({ page }) => {
    const record = await openRecord(page, WHO.assigned)
    await record.getByText('Change the priority').click()
    await record.getByLabel('New priority').selectOption({ label: 'Substantial' })
    await record.getByLabel('Why is it changing?').fill('   ')
    await record.getByRole('button', { name: 'Change priority' }).click()

    await expect(page.locator('#e-band')).toHaveText('Say why the priority is changing, for the record.')
    await expect(record.getByLabel('New priority')).toHaveValue('substantial')
    await expect(row(page, WHO.assigned).locator('.band')).toHaveText('Moderate')

    await record.getByLabel('Why is it changing?').fill('Wife now in hospital, nobody at home in the day.')
    await record.getByRole('button', { name: 'Change priority' }).click()
    await expect(notice(page)).toHaveText('Priority changed.')
    await expect(row(page, WHO.assigned).locator('.band')).toHaveText('Substantial')
    await expect(record.locator('.hist li').first()).toContainText('Priority changed from Moderate to Substantial. Wife now in hospital, nobody at home in the day.')
  })

  test('books a visit and the person is told when', async ({ page }) => {
    const field = `${isoToUkLocal(Date.now() + 6 * DAY).slice(0, 10)}T14:00`
    const day = fmtDate(ukLocalToIso(field))

    const record = await openRecord(page, WHO.assigned)
    await record.getByLabel('Assessor').selectOption({ label: 'Morag Dewar' })
    await record.getByLabel('Visit date and time').fill(field)
    await record.getByRole('button', { name: 'Move to: Assessment booked' }).click()
    await expect(notice(page)).toHaveText('Moved on. The person can see this now.')
    await expect(row(page, WHO.assigned).locator('.qstage')).toHaveText('Assessment booked')

    await page.goto(`/t/${WHO.assigned}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Your assessment is on ${day}`)
    await expect(page.locator('.ticket-main')).toContainText('Morag Dewar will visit you at home at 2:00pm.')
    await page.getByText(/^Texts we have sent you/).click()
    await expect(page.locator('.sms').first()).toContainText(`Your assessment is booked for ${day} at 2:00pm with Morag Dewar.`)
  })

  test('records an outcome that the chosen rules do not fund, and the person sees why', async ({ page }) => {
    const record = await openRecord(page, WHO.bookedCritical)
    await expect(record).toContainText('North Ayrshire rules fund critical risk only.')
    await record.getByLabel('Assessed risk').selectOption('substantial')
    await expect(record.getByLabel('Support agreed')).toBeHidden()
    await expect(record.locator('.if-not .note')).toContainText('A risk below that line closes the request with advice and other support.')
    await record.getByLabel(/^Advice and other support given/).fill('A meals service and a community alarm.')
    await record.getByRole('button', { name: 'Record the outcome' }).click()

    await expect(notice(page)).toHaveText('Outcome recorded. The person can see what was decided.')
    await expect(row(page, WHO.bookedCritical).locator('.qstage')).toHaveText('Assessed, not funded')
    await expect(page.locator('#record')).toContainText('Not eligible for funded support under North Ayrshire rules (critical risk only)')

    await page.goto(`/t/${WHO.bookedCritical}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Assessment done. Here is what was decided')
    await expect(page.locator('.ticket-main')).toContainText('Your needs were assessed as substantial risk.')
    await expect(page.locator('.ticket-main')).toContainText('Your assessor suggested: A meals service and a community alarm.')
  })

  test('funds the same risk once the rules in use are East Ayrshire', async ({ page }) => {
    await page.goto('/staff')
    await page.getByRole('button', { name: 'East Ayrshire' }).click()
    await expect(notice(page)).toHaveText('New outcomes now follow these rules.')
    await expect(page.getByRole('button', { name: 'East Ayrshire' })).toHaveAttribute('aria-pressed', 'true')

    const record = await openRecord(page, WHO.bookedCritical)
    await record.getByLabel('Assessed risk').selectOption('substantial')
    await expect(record.getByLabel('Support agreed')).toBeVisible()
    await expect(record.getByLabel(/^Advice and other support given/)).toBeHidden()
    await record.getByLabel('Support agreed').selectOption({ label: 'Day support' })
    await record.getByRole('button', { name: 'Record the outcome' }).click()

    await expect(notice(page)).toHaveText('Moved on. The person can see this now.')
    await expect(page.locator('#record')).toContainText('Eligible for funded support under East Ayrshire rules (critical or substantial risk)')

    await page.goto(`/t/${WHO.bookedCritical}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("Assessment done. We're arranging your support")
    await expect(page.locator('.ticket-main')).toContainText('We agreed day support.')
  })

  test('cannot record care at home without the hours', async ({ page }) => {
    const record = await openRecord(page, WHO.bookedCritical)
    await record.getByLabel('Assessed risk').selectOption('critical')
    await record.getByLabel('Support agreed').selectOption({ label: 'Care at home' })
    await record.getByRole('button', { name: 'Record the outcome' }).click()
    await expect(page.locator('#e-stage')).toHaveText('Enter the hours of care a week.')

    await record.getByLabel('Hours a week, for care at home').fill('14')
    await record.getByRole('button', { name: 'Record the outcome' }).click()
    await expect(notice(page)).toHaveText('Moved on. The person can see this now.')
    const strip = page.locator('.strip > *')
    await expect(strip.nth(1)).toHaveText(/^3\s*assessed, waiting for care at home$/)
    await expect(strip.nth(2)).toHaveText(/^45\.5\s*care hours a week not yet in place$/)
  })

  test('moves a request one step when the same form is sent twice', async ({ page, baseURL }) => {
    const record = await openRecord(page, WHO.bookedCritical)
    const field = await actionField(record.locator('form.outcome'))
    const form = { [field]: '', ref: WHO.bookedCritical, from: 'booked', risk: 'critical', service: 'Day support' }
    const send = () => page.request.post(`/staff?case=${WHO.bookedCritical}`, { multipart: form, headers: { Origin: baseURL as string }, maxRedirects: 0 })

    expect((await send()).headers().location).toContain('done=moved')
    expect((await send()).headers().location).toContain('err=moved')

    await page.goto(`/staff?case=${WHO.bookedCritical}&err=moved`)
    await expect(page.locator('.notice.bad')).toHaveText('This request has moved on since you opened the page, so nothing was changed. Check it and try again.')
    await expect(row(page, WHO.bookedCritical).locator('.qstage')).toHaveText('Arranging support')
    await page.goto(`/t/${WHO.bookedCritical}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("Assessment done. We're arranging your support")
  })

  test('can undo a step, and the person is told about the correction', async ({ page }) => {
    const record = await openRecord(page, WHO.booked)
    await record.getByRole('button', { name: 'Step back to: Assessor assigned' }).click()
    await expect(notice(page)).toHaveText('Stepped back, and the person has been told about the correction.')

    await page.goto(`/t/${WHO.booked}`)
    await expect(page.locator('.stop.here')).toContainText('Assessor assigned')
    await expect(page.locator('.updates li').first()).toContainText('Correction: your request is back at the step called Assessor assigned. Sorry for the mix-up.')
  })

  test('posts an update the person can read, and keeps staff notes private', async ({ page }) => {
    const record = await openRecord(page, WHO.onTheList)
    await record.locator('#s-msg').fill('Your assessor is back on Monday and will phone you then.')
    await record.getByRole('button', { name: 'Post update' }).click()
    await expect(notice(page)).toHaveText('Update posted.')
    await expect(record.locator('#s-msg'), 'the box is empty again, ready for the next update').toHaveValue('')

    await record.locator('#s-note').fill('Rang the GP practice, awaiting a call back.')
    await record.getByRole('button', { name: 'Add note' }).click()
    await expect(notice(page)).toHaveText('Note added.')
    await expect(record.locator('#s-note')).toHaveValue('')
    await expect(record.locator('.hist li').first()).toContainText('Note: Rang the GP practice, awaiting a call back.')

    await page.goto(`/t/${WHO.onTheList}`)
    await expect(page.locator('.updates li').first()).toContainText('Update from the team: Your assessor is back on Monday and will phone you then.')
    await expect(page.locator('main')).not.toContainText('Rang the GP practice')
  })

  test('sends check-ins to everyone who is due, after seeing who that is', async ({ page }) => {
    await page.goto('/staff')
    await expect(page.locator('#cut-sum')).toContainText('1 due a check-in')
    await page.locator('#cut-sum').click()
    await page.locator('details.confirm > summary').click()
    await expect(page.locator('details.confirm')).toContainText('This texts Farid Rahimi.')
    await page.getByRole('button', { name: 'Send now' }).click()

    await expect(notice(page)).toHaveText('Check-in sent to 1 person. Pretend texts. No reply after a week means a phone call.')
    await expect(page.locator('#cut-sum')).toContainText('Nobody is due a check-in.')

    await page.goto(`/t/${WHO.assigned}`)
    await expect(page.getByRole('heading', { name: 'Quick check. Do you still need this?' })).toBeVisible()
  })

  test('phones when a check-in goes unanswered, and silence never closes anything', async ({ page }) => {
    const record = await openRecord(page, WHO.silent)
    await expect(record.getByRole('heading', { name: 'No reply to the check-in' })).toBeVisible()
    await expect(record).toContainText('Silence never closes a request.')
    await record.getByRole('button', { name: 'Phoned, still needs it' }).click()

    await expect(notice(page)).toHaveText('Call logged.')
    await expect(row(page, WHO.silent)).not.toContainText('No reply to check-in')
    await expect(row(page, WHO.silent).locator('.qstage')).toHaveText('On the list')
  })

  test('reopens a request that was closed', async ({ page }) => {
    const record = await openRecord(page, WHO.notFunded)
    await record.getByRole('button', { name: 'Reopen for a new assessment' }).click()
    await expect(notice(page)).toHaveText('Request reopened.')

    await page.goto(`/t/${WHO.notFunded}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("You're on the list for an assessor")
    await expect(page.locator('.updates li').first()).toContainText('We reopened your request and will assess you again')
  })
})

test.describe('the link to the case system', () => {
  test('lists what people have said so it can be copied across, and ticks it off', async ({ page }) => {
    await page.goto('/link')
    await expect(page.getByRole('link', { name: /^Link/ })).toContainText('4 to record')
    await expect(page.locator('#todo-list > li')).toHaveCount(4)
    await page.getByRole('button', { name: 'Mark as recorded for Agnes Drummore, change reported' }).click()

    await expect(notice(page)).toHaveText('Marked as recorded.')
    await expect(page.locator('#todo-list > li')).toHaveCount(3)
    await page.getByText('Marked as recorded (1)').click()
    await page.getByRole('button', { name: 'Undo for Agnes Drummore, change reported' }).click()
    await expect(notice(page)).toHaveText('Back on the list to record.')
    await expect(page.locator('#todo-list > li')).toHaveCount(4)
  })

  test('pulls waiting people in from the case system until there are none left', async ({ page }) => {
    await page.goto('/link')
    await page.getByRole('button', { name: 'Pull new requests' }).click()
    await expect(notice(page)).toHaveText('Pull finished. Each new person got a first text. All pretend.')
    await expect(page.locator('#pull .note')).toContainText('Calum Rennie, Shona Petrie and Bill Strachan came in from Eclipse.')
    await page.getByRole('link', { name: 'See them in the queue' }).click()
    await expect(page.locator('.qrow')).toHaveCount(15)

    await page.goto('/link')
    await page.getByRole('button', { name: 'Pull new requests' }).click()
    await expect(page.locator('#pull .note')).toContainText('Elspeth Tannahill, Gordon Meikle and Ines Duarte came in from Eclipse.')
    await page.getByRole('button', { name: 'Pull new requests' }).click()
    await expect(page.locator('#pull .note')).toContainText('nothing new in Eclipse.')
    await page.goto('/staff')
    await expect(page.locator('.qrow')).toHaveCount(18)

    await page.goto('/t/QL-4N7C')
    await expect(page.locator('.ticket-hello')).toContainText('Hello Calum.')
    await page.getByText(/^Texts we have sent you/).click()
    await expect(page.locator('#texts')).toContainText('Community Care Team has your request for a social care assessment, made on')
  })

  test('can be pointed at a different case system', async ({ page }) => {
    await page.goto('/link')
    await page.getByRole('button', { name: 'CareFirst' }).click()
    await expect(notice(page)).toHaveText('Case system changed.')
    await expect(page.getByRole('heading', { name: 'Pull from CareFirst' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'To record in CareFirst' })).toBeVisible()

    const record = await openRecord(page, WHO.changed)
    await expect(record).toContainText('CareFirst ID')
  })
})
