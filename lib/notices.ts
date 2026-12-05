/**
 * The line a member of staff sees after doing something. These are staff words, so they live in code.
 * What the public sees after doing something is in content/wording.json under "done.".
 */
export const STAFF_NOTICES: Record<string, string> = {
  policy: 'New outcomes now follow these rules.',
  band: 'Priority changed.',
  moved: 'Moved on. The person can see this now.',
  outcome: 'Outcome recorded. The person can see what was decided.',
  back: 'Stepped back, and the person has been told about the correction.',
  review: 'Review saved.',
  closed: 'Request closed.',
  kept: 'Kept open.',
  call: 'Call logged.',
  msg: 'Update posted.',
  checkin: 'Check-in sent. It is a pretend text.',
  batch: 'Check-ins sent. Pretend texts. No reply after a week means a phone call.',
  none: 'Nobody is due a check-in.',
  note: 'Note added.',
  reopened: 'Request reopened.',
  recorded: 'Marked as recorded.',
  unrecorded: 'Back on the list to record.',
  pull: 'Pull finished. Each new person got a first text. All pretend.',
  system: 'Case system changed.',
  reset: 'The demo data is back to the start.',
  saved: 'Wording saved. It is live now.',
  restored: 'Back to the original wording.',
  restoredAll: 'All wording is back to the original.',
}

export const STAFF_ERRORS: Record<string, string> = {
  why: 'Say why the priority is changing, for the record.',
  same: 'That is already the priority.',
  when: 'Choose a date and time for the visit.',
  hours: 'Enter the hours of care a week.',
  msg: 'Write the update first.',
  note: 'Write the note first.',
  gone: 'That request could not be found.',
  closed: 'That request is closed.',
  wrong: 'That passcode is not right.',
  locked: 'Too many tries. Wait ten minutes and try again.',
  demo: 'Resetting is only allowed in demo mode.',
  moved: 'This request has moved on since you opened the page, so nothing was changed. Check it and try again.',
  stale: 'A different report is waiting now, so nothing was marked as read. Read the one shown and review that.',
  already: 'That had already been dealt with, so nothing was changed.',
}
