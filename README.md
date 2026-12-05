# Queueless

A tracker for people who are waiting for a social care assessment. Each person gets a link that shows where their request is, what happens next and who to phone. They can say when things change. The team gets a queue, a few tools for keeping the list accurate, and a list of what to copy into the case system.

**This is a prototype. Every person in it is made up.** Nothing is sent to anyone, no case system is connected, and it has not been assessed or approved by any council, health board or NHS body. Do not put real people's details into it. The section [Before real use](#before-real-use) lists what is missing.

## Run it

You need Node.js 22 or newer.

```bash
# On your Mac, in Terminal
node --version
```

If that prints `v22` or higher, carry on. If not, install the current LTS version from [nodejs.org](https://nodejs.org/) first.

```bash
# On your Mac, in Terminal
git clone https://github.com/callumisdumb/queueless.git
cd queueless
npm install
npm run dev
```

Then open <http://localhost:3000>. The first page load creates a small database at `data/queueless.db` and fills it with twelve made-up people.

- <http://localhost:3000> is what a person who is waiting sees.
- <http://localhost:3000/staff> is the team's side. It is open until you set a passcode.

To start again from the twelve people, open "About this demo" at the foot of a staff page and press "Reset the demo data". Or stop the app and delete the database:

```bash
# On your Mac, in the queueless folder
rm -rf data
```

## Change the wording

There are two ways. Both change what the public reads and what the text messages say.

### In the app

Open <http://localhost:3000/wording>, or press "Change the wording on this page" at the top of any page the public sees.

- The lines are in groups, and the search box finds a line by any word in it.
- Words in curly brackets, such as `{first}` or `{date}`, are filled in by the page. The app refuses a change that drops one.
- Under each line, "Reads as" shows the line with the blanks filled in. Text messages also show how many texts they will be sent as.
- A change is live as soon as it is saved. "Use the original" puts a line back.

Changes made this way are stored in the database, on top of the file below. They survive a reset of the demo data.

### In the file

Every line lives in one file, `content/wording.json`. Each has a name on the left and the words on the right.

```bash
# On your Mac, in the queueless folder
nano content/wording.json
```

Any plain text editor will do. Avoid TextEdit, which swaps straight quotes for curly ones. After a change, run the checks:

```bash
# On your Mac, in the queueless folder
npm test
```

The tests fail if the file is no longer valid, if a line asks for a blank the app cannot fill, if a text message grows past two texts, or if a text message contains a character that leaves less room in each text.

### What is not in that file

| What | Where |
| --- | --- |
| Words only staff see, such as queue headings and buttons | `components/staff.tsx` and the pages in `app/` |
| The lines staff see after doing something | `lib/notices.ts` |
| Eligibility rules for each partnership | `content/policies.ts` |
| What is known about each case system | `content/systems.ts` |
| The Standards page | `content/standards.ts` |
| The made-up people | `content/demo.ts` |

## Settings

All optional. Put any you want in a file called `.env.local` in the project folder. `.env.example` lists them.

| Setting | What it does | If you leave it out |
| --- | --- | --- |
| `STAFF_PASSCODE` | Locks the Queue, Link and Wording pages behind a passcode | Staff pages are open |
| `SESSION_SECRET` | Signs the staff sign-in cookie | The passcode is used |
| `QUEUELESS_DB` | Where the database file lives | `./data/queueless.db` |
| `QUEUELESS_HOST` | The address that goes into text messages | `queueless.example` |
| `QUEUELESS_DEMO` | Set to `off` to hide the demo banner, the made-up people and the reset button. The queue then starts empty, and nothing can fill it until a case system is connected | Demo mode is on |

To try it locked, the way it would run for a pilot:

```bash
# On your Mac, in the queueless folder
printf 'STAFF_PASSCODE=%s\n' "$(openssl rand -base64 24)" > .env.local
cat .env.local
npm run build
npm start
```

The second command prints the passcode to type on the sign-in page. `npm start` runs the production build on <http://localhost:3000>.

## Check it

```bash
# On your Mac, in the queueless folder

# Quick: code style, types and the unit tests
npm run lint
npm run typecheck
npm test

# Full: the browser tests need a build, and a browser the first time
npm run build
npx playwright install chromium
npm run test:e2e

# Everything in one go
npm run check
```

What the browser tests cover:

- The journeys for a person who is waiting and for the team, run twice: once with JavaScript and once with it switched off.
- The Wording page, also run both ways.
- Automated accessibility checks (axe-core, WCAG 2.2 AA rules) on every screen, in light and dark.
- Every screen at 320 pixels wide, with no sideways scrolling.
- A keyboard-only journey and visible focus.
- Security headers, the one-time code on every script, cross-site form posts being refused, and typed text being shown as text.
- A second copy of the app with a passcode set: sign-in, sign-out, the back button after signing out, a sign-in that runs out, and the lock-out after wrong guesses.

Automated accessibility checks find only some problems. They are not a substitute for testing with people who use assistive technology.

The same checks run on GitHub for every pull request, on Node.js 22 and 24. See `.github/workflows/checks.yml`.

## How it is built

- **Next.js 16** (App Router) with React 19 and TypeScript. Pages are rendered on the server for each request.
- **Every page and every form works with JavaScript switched off.** Forms are ordinary HTML forms posted to server actions. JavaScript adds two extras: an open page refreshes itself every 30 seconds, and a page you go back to is reloaded so it is never out of date.
- **SQLite** through `better-sqlite3`, in one file. Each request is stored as a JSON document. Only `lib/store.ts` talks to the database, so moving to Postgres later means rewriting that one file.
- **No cookies for the public.** The only cookie is the staff sign-in.
- **No third parties.** Fonts are served from the app. No analytics, no trackers, no calls to other sites.

```
app/            Pages, the form actions (actions.ts) and the stylesheet
components/     The page frames, the staff record panel and the two small client scripts
content/        Wording, policies, case systems, standards and the made-up people
lib/            Rules and changes with no framework in them, plus the database and sign-in
proxy.ts        Runs before every page: the staff lock and the content security policy
tests/          Unit tests (Vitest)
e2e/            Browser tests (Playwright)
```

`lib/rules.ts`, `lib/mutations.ts`, `lib/format.ts`, `lib/wording.ts` and `lib/sms.ts` are plain TypeScript with no Next.js or React in them. They hold what a request means and every change that can be made to one, and they would move to another framework unchanged.

`AGENTS.md` lists the rules to follow when changing the code, including three that are easy to get wrong in this version of Next.js.

## Putting it on a server

**Not tested.** It has only been run on a development machine and in GitHub's checks. What a host needs:

- Node.js 22 or newer.
- A disk that survives restarts, for the database file. Set `QUEUELESS_DB` to a file on that disk. Without one, every deploy starts again from the made-up people and loses any wording changes.
- HTTPS in front of it.
- One copy only. The database is a single file and the brake on passcode guessing is held in memory, so it must not be run as several copies behind a load balancer.

Build with `npm ci && npm run build` and start with `npm start`. It listens on the port given in the `PORT` setting, or 3000. Set `STAFF_PASSCODE` and `QUEUELESS_HOST`.

## Before real use

The Standards page in the app sets this out against the Digital Scotland Service Standard. The main gaps:

- **Who can open a request.** Anyone with a reference can open that request, and a reference is four characters long, so it could be guessed. Real use needs a long random link, a second check such as a date of birth, and a limit on attempts.
- **Staff accounts.** One shared passcode is enough for a pilot at most. Real use needs named accounts, ideally the council's own sign-in, so that every change has a person's name on it.
- **Text messages.** They are pretend. The plan is GOV.UK Notify.
- **The case system.** Nothing is connected. The Link page explains the four steps from "copy by hand" to "writes back by itself", and what is known about Eclipse, CareFirst and Liquidlogic.
- **Data protection.** It needs a data protection impact assessment, a privacy notice, retention periods and a data processing agreement before any real data goes in.
- **Security testing.** Nobody independent has tested it.
- **Accessibility.** It needs testing with screen readers and by disabled people, and an accessibility statement.
- **Research.** Nobody who is waiting, and nobody on a duty team, has used it yet.
- **Hosting.** No hosting, backups, monitoring or support arrangement.
- **Licence.** No open source licence has been chosen for the code.

## Fonts

The two typefaces, Atkinson Hyperlegible and Bricolage Grotesque, are under the SIL Open Font Licence. Their licence files sit beside them in `app/fonts/`.

## Keeping it up to date

Next.js and React had critical security fixes during 2026. Dependabot is set up in `.github/dependabot.yml` to open a pull request each week when there are updates. Merge them once the checks pass.
