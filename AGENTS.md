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

Queueless lets people check how their request for a social care assessment is going. It sits beside the council's case system and shows status only. It does not manage care, hold case notes or make decisions. Every person, place, organisation and phone number in it is made up. Keep it that way: no real names, no real phone numbers (use Ofcom's drama ranges, 07700 900xxx and 01632 960xxx), no council, NHS, Scottish Government or company branding, and nothing that suggests it is an official government website.

### What it must never hold or show

- Queueless keeps one small record per request. The fields are listed in `COPIED_FIELDS` in `lib/connector.ts`, and `toRecord()` copies only those. Do not add a field that names, locates or describes a person, their health, their referrer, their priority, their worker or any decision. If a field is needed, add it to `COPIED_FIELDS`, give it a reason in `FIELD_REASONS` in `content/systems.ts`, and expect the data protection tests to be read closely.
- The date of birth is only ever stored as a keyed hash (`dobCheck`).
- Messages people send go to the outbox, are delivered to the case system and are deleted. Keep only the kind and the time in `sent`.
- Texts must make sense to a stranger without telling them anything: no name, no reference number, no reason for the request, and no request for personal details.
- Staff pages show totals only. Personal details appear only in the demo case system, which stands in for the real one.

### Every page must work with JavaScript switched off

The browser tests run every journey both ways to hold this.

- Forms are plain HTML forms posted to server actions in `app/actions/`. Each action ends by redirecting.
- A form with mistakes sets a flash cookie (`setFlash()` in `lib/flash.ts`) and redirects back to its page, which reads it with `readFlash()`. Never put what someone typed into a web address.
- A page shows "that worked" from `sent` or `done` and `at` in the address, read with `recent()` in `lib/page.ts`. Do not use client state for it.
- Show and hide with `<details>` or CSS, not with script.

### A form can arrive twice, or late

`sendMessage()` in `lib/connector.ts` passes the same message on only once within 2 minutes, refuses messages for a closed request, and refuses a check-in answer when no question is open. Actions only add a success code to the address when the message really went.

### Easy to get wrong in this version of Next.js

1. **Redirect from `proxy.ts`, a route handler or a server action, not while a page renders.** With Cache Components the response has already started, so a redirect from a page needs JavaScript. `requireStaff()` and `requirePerson()` redirect from pages only as a second lock: the proxy has already done it properly.
2. **Wait for a real request before reading the clock, a cookie or the database.** Every page has `export const instant = false` and calls `setup()` from `lib/page.ts`, which awaits `connection()`.
3. **Wrap pages that show a person's details in `Fresh`** (`components/client.tsx`). Next.js keeps the last few pages in the document, hidden. `Fresh` empties a page when it is hidden and reloads it when it is shown again.
4. **Route handlers redirect with a relative `Location` header**, as in `app/sign-out/route.ts`, so the browser stays on the host it used. The proxy builds its redirects from `request.nextUrl`.

### Wording and style

- Anything the public reads goes in `content/wording.json` and is read with `t('key')`. Longer pages go in `content/pages/*.md`. Do not write public wording into components.
- A line that should read differently for a private provider goes in `content/presets/private.json`, with the same `{markers}` as the original.
- Follow the GOV.UK and NHS content style: plain English, sentences of 25 words or fewer, no negative contractions such as "can't", no "please", no "click", no eg, ie or etc, no dashes, times like 9am. `lib/style.ts` checks all of this and the tests run it over every line.
- The look comes from GOV.UK Frontend. Use its components and classes. Our own classes start with `app-` and live in `styles/main.scss`. The private-provider look is in `styles/private.scss`.
- Never use the GOV.UK crown, logotype, GDS Transport typeface or GOV.UK brand colours.

### Security

- Staff pages and the demo case system are checked three times: in `proxy.ts`, in the page (`requireStaff`) and in every action. Keep all three when adding a staff page or action.
- Request pages are checked in `proxy.ts` and again in each page and action (`requirePerson`, `personRef`).
- No inline styles and no inline scripts. The content security policy blocks both.
- Sign-out is a form post to a route handler, with a same-origin check, so another site cannot sign anyone out.
- Origin checks for forms follow one set of rules, in `lib/origin.ts`. Next.js applies them to server actions through `experimental.serverActions.allowedOrigins` in `next.config.ts`, and the sign-out routes call `sameOrigin()`. Never turn the check off. Behind a proxy that hides the browser's address, list that address in `QUEUELESS_ALLOWED_ORIGINS`. The extra cases trusted while developing (`trustedWhileDeveloping()`, for local previews and GitHub Codespaces) apply only when `NODE_ENV` is `development`; keep it that way.

### Before you finish

Run `npm run check`. It runs the lint, the type check, the unit tests, a production build and the browser tests. When you add a form, add it to `e2e/journeys.spec.ts`. When you add a page, add it to the lists in `e2e/accessibility.spec.ts`, and to `e2e/security.spec.ts` if it shows anything about a request.
