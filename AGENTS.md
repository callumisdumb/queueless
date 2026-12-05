<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Rules for this project

These apply to people and to coding agents alike.

### What the project is

Queueless is a prototype tracker for people waiting on a social care assessment. Every person in it is made up. Keep it that way: no real names, no real phone numbers (the demo uses Ofcom's 07700 900xxx range for drama), no council, NHS or Scottish Government branding.

### Every page must work with JavaScript switched off

This is the rule the whole design hangs on, and the browser tests run every journey both ways to hold it.

- Forms are plain HTML forms. They post to a server action in `app/actions.ts`, which ends by redirecting to a page.
- A page reports what just happened by reading `done` and `at` from the address (`doneCode()` in `components/ui.tsx`). Do not use client state for it.
- Show and hide with `<details>` or CSS, not with script.

### A form can arrive twice, or late

A double click sends a form twice. An old tab sends a form for a record that has since changed. The change functions in `lib/mutations.ts` are written for both.

- A form that moves a stage carries the stage it was drawn for (`from`). The review form carries the id of the report being read (`change`). If the record no longer matches, nothing changes and the worker is told.
- Sending an update, a note, a check-in or a change report twice within a few seconds counts once, so nobody gets two texts.
- An action only adds a "that worked" code to the address when the change happened. Check `found` and `result.ok` before redirecting.

### Three things that are easy to get wrong in this version of Next.js

1. **Never call `redirect()` or `notFound()` while a page is rendering.** With Cache Components the response has already started, so Next.js sends a blank page and redirects from script. With JavaScript off that is a dead end. Redirect from `proxy.ts`, from a route handler (see `app/find/route.ts`) or from a server action instead. For something that is missing or no longer applies, render a page that says so (see `components/missing.tsx`).

2. **Every page goes inside `PublicShell` or `StaffShell`.** Both wrap the page in `Fresh` (`components/client.tsx`). Next.js keeps the last three pages in the document, hidden. `Fresh` removes a page's content when it is hidden and reloads it from the server when it is shown again. Without it, records linger in the document after you leave them, ids are repeated across pages (which breaks labels and the skip link), and going back shows an out-of-date record.

3. **Wait for a real request before reading the clock or the sign-in.** Every data page has `export const instant = false` and reads through `load()` or `loadOne()` in `lib/data.ts`, which call `await connection()` first. `isStaff()` does the same. Reading `Date.now()` or a cookie before that makes Next.js try to work the page out ahead of time and log an error.

### Wording

- Anything the public reads goes in `content/wording.json` and is read with `t('key')`. Do not write public wording into components.
- A new key needs a prefix that one of the groups in `lib/wording.ts` picks up, or it lands in the last group.
- If a line has a `{blank}`, add a stand-in value for it in `lib/examples.ts`.
- Plain English, short sentences, no em dashes or en dashes. A test checks the dashes.

### Security

- Staff pages are checked three times: in `proxy.ts`, in the page (`requireStaff`) and in every staff action (`staffOnly`). Keep all three when adding a staff page or action.
- No inline styles and no inline scripts. The content security policy blocks both.
- The built-in image resizer is shut in `next.config.ts` because the app has no images to resize. If you add images with `next/image`, open it only for the paths you need.
- Sign-out is a plain form to a route handler on purpose. It loads a whole new page, so nothing from the staff pages stays in the browser's memory.

### Before you finish

Run `npm run check`. It runs the lint, the type check, the unit tests, a production build and the browser tests. When you add a form, add it to `e2e/journeys.spec.ts`, which runs with and without JavaScript. When you add a screen, add it to the list in `e2e/accessibility.spec.ts`.
