# Queueless

Queueless lets people check how their request for a social care assessment is going, without phoning. It sits beside the council's case system, such as Eclipse, CareFirst or Liquidlogic. The case system stays the record and staff keep working in it. Queueless shows a person how far their request has got, asks whether they still need an assessment, and passes their messages back to the case system.

It does not manage care, hold case notes or make decisions about anyone.

**This is a prototype. Every person, place, organisation and phone number in it is made up.** It has not been assessed or approved by any council, health board or NHS body. Do not put real people's details into it. [Before real use](#before-real-use) lists what is missing.

## What people see, and what they never see

People sign in with the reference number from their letter and their date of birth. They see only:

- the stage their request has reached, and the date of each stage
- how long they have waited
- the date, time and kind of their assessment, once it is booked
- whether the team has asked if they still need an assessment
- the kind and date of each message they have sent

They never see their name, address or phone number, why they asked for help, who referred them, any priority or risk rating, the worker's name, any decision about eligibility or support, or any case notes. A reference number and a date of birth are weak proof of identity: a relative, or someone who found the letter, could know both. So the service only shows what would do no harm if the wrong person saw it.

This is enforced in the data, not just on the page. Queueless keeps one small record per request, with a fixed list of fields (`COPIED_FIELDS` in `lib/connector.ts`). The date of birth is stored only as a keyed hash. A test reads the database file byte by byte and fails if any name, phone number, address, reason or date of birth from the case system is in it.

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

Then open <http://localhost:3000>.

- <http://localhost:3000> is what a person who is waiting sees.
- <http://localhost:3000/staff> is the team's side: the wording, the connection and totals. It is open until you set a passcode.
- <http://localhost:3000/case-system> is the demo case system. It stands in for Eclipse, CareFirst or Liquidlogic, so you can move made-up requests on and see what people would see.

The first page load creates two databases in `data/`: `queueless.db`, the service's own store, and `demo-case-system.db`, the demo case system. They are kept apart on purpose, the way a real case system would be.

## Try it

Open "Test details for this prototype" on the start page, or use one of these:

| Reference number | Date of birth | What you will see |
| --- | --- | --- |
| K7MR 4QXA | 14 3 1948 | On the waiting list, and asked if she still needs an assessment |
| HB2T 9WNF | 2 11 1956 | Assessment booked at home |
| PX4D 7GKG | 21 7 1972 | Request just received |
| W3NC 8RJK | 30 1 1939 | With a worker, who will phone to book |
| TQ6V 2MY8 | 9 5 1964 | Assessment done |
| CZ9F 3HSG | 17 9 1951 | Request closed |

In the demo case system, select a person and move their request on: check it, assign a worker, book the assessment, ask if they still need it, or close it. Each change reaches Queueless straight away, and the texts the person would get appear on their record.

To start again, use "Put the demo back to how it started" on the demo case system, or stop the app and delete the data:

```bash
# On your Mac, in the queueless folder
rm -rf data
```

## Public bodies and private providers

One setting, `QUEUELESS_SECTOR`, says who runs the service.

- **Public bodies** (the default), such as a council or a health and social care partnership, get the GOV.UK Design System look with their own name, mark and colour.
- **Private providers**, such as a registered care company, set `QUEUELESS_SECTOR=private`. They get a look of their own: a white header, buttons in their own colour, rounded corners and the device's own typeface. Some wording changes too, such as complaints going to the Care Inspectorate.

`QUEUELESS_BRAND_COLOUR` sets the organisation's colour, such as `#5b2a86`. White text must be easy to read on it, so a colour with a contrast ratio under 4.5 to 1 against white is ignored.

Both looks are applied when a page is requested, through `/theme.css`, so one build serves any organisation.

### Using GOV.UK Frontend outside GOV.UK

The components come from [GOV.UK Frontend](https://frontend.design-system.service.gov.uk/), which is open source under the MIT licence. Anyone may use it, including companies. The rules are about branding, and this service follows them:

- no GOV.UK name or crown in the header: it uses GOV.UK Frontend's generic header, made for services that are not on GOV.UK
- no GDS Transport typeface, which is licensed for GOV.UK domains only
- no GOV.UK brand colours: the header uses the organisation's own colour
- nothing that suggests it is an official government website

See [Making your service look like GOV.UK](https://www.gov.uk/service-manual/design/making-your-service-look-like-govuk) and [Using GOV.UK Frontend without GOV.UK branding](https://frontend.design-system.service.gov.uk/using-govuk-frontend-without-govuk-branding/).

A Scottish public body could also use the [Scottish Government Design System](https://designsystem.gov.scot/), which is open source and built for the Scottish public sector.

Civica's [Firefly](https://firefly.civica.com/) design system was considered for private providers. It cannot be used here: it is shared through Civica's own SharePoint and Azure DevOps with no licence, its colours are chosen to project Civica's brand, and its components are built on Bootstrap and jQuery, so they need JavaScript.

## Change the wording

### In the app

Open <http://localhost:3000/staff/wording>.

- The lines are in groups, and the search box finds a line by any word in it.
- Words in curly brackets, such as `{date}`, are filled in by the page. The page refuses a change that drops one. `{team}`, `{org}`, `{phone}`, `{hours}` and `{email}` work in any line.
- Under each line, "Reads as" shows the line with example values. Text messages show how many texts they will be sent as.
- If a line breaks the house style, such as a contraction, "please", a dash or a sentence over 25 words, advice appears under it. It does not stop the save.
- A change is live as soon as it is saved. "Use the original" puts a line back.

### In the files

| What | Where |
| --- | --- |
| Every line people read, and every text message | `content/wording.json` |
| Lines that read differently for a private provider | `content/presets/private.json` |
| The privacy notice, cookies page, accessibility statement and About page | `content/pages/*.md` |
| The private-provider privacy notice | `content/pages/privacy-private.md` |
| What is known about each case system | `content/systems.ts` |
| The made-up people | `content/demo.ts` |

The pages in `content/pages` use a few simple markings: `#` for the title, `##` for a heading, `-` for a list item, `[words](https://address)` for a link, and `|` for table rows.

```bash
# On your Mac, in the queueless folder
nano content/wording.json
npm test
```

Avoid TextEdit, which swaps straight quotes for curly ones. The tests fail if a line breaks the house style, if a line the code needs is missing, or if a text message would be sent as more than one text.

## Settings

All optional for the demo. Put any you want in a file called `.env.local` in the project folder. `.env.example` lists them.

| Setting | What it does | If you leave it out |
| --- | --- | --- |
| `STAFF_PASSCODE` | Locks the staff pages and the demo case system behind a passcode | They are open |
| `SESSION_SECRET` | The key that signs the sign-in cookies and makes the date of birth hashes. At least 32 characters | A random key is made and kept in `data/.queueless-secret` |
| `QUEUELESS_SECTOR` | `private` for a private provider | `public` |
| `QUEUELESS_BRAND_COLOUR` | The organisation's colour, as a 6 digit hex code | `#106165` |
| `QUEUELESS_URL` | The service's address, used in text messages | `https://queueless.example` |
| `QUEUELESS_DB` | Where the service's database lives | `./data/queueless.db` |
| `DEMO_CASE_SYSTEM_DB` | Where the demo case system's database lives | Next to the service's database |
| `QUEUELESS_DEMO` | `off` removes the demo case system, the test details and the prototype banner | Demo mode is on |
| `QUEUELESS_SECURE_COOKIES` | `on` marks cookies Secure even if the proxy in front does not say the request was HTTPS | Secure when the request was HTTPS |
| `QUEUELESS_ALLOWED_ORIGINS` | Extra addresses forms may be sent from, separated by commas, such as `check.example.org` or `*.example.org`. For a proxy, tunnel or preview pane that does not pass the browser's address on. Write the address the browser shows, not the one the server reports | Only the address the server sees, plus local previews while developing |

To try it locked, as it would run for a pilot:

```bash
# On your Mac, in the queueless folder
printf 'STAFF_PASSCODE=%s\nSESSION_SECRET=%s\n' "$(openssl rand -base64 24)" "$(openssl rand -hex 32)" > .env.local
cat .env.local
npm run build
npm start
```

The second command prints the passcode to type on the staff sign-in page.

To see the private-provider look:

```bash
# On your Mac, in the queueless folder
QUEUELESS_SECTOR=private QUEUELESS_BRAND_COLOUR='#5b2a86' npm run dev
```

## If every form says "Invalid Server Actions request"

The browser is showing the service at one address, but the server is told another. This happens behind some proxies, tunnels and preview panes. Next.js then refuses every form, to stop other sites sending forms in your name.

While `npm run dev` is running, two cases are trusted without any setting:

- a page open at an address on your own machine, such as `localhost:3000`, whatever address a tunnel reports. This covers GitHub Codespaces and VS Code port forwarding.
- a page whose address matches the Host header, when a proxy reports a different one.

A production server (`npm start`) trusts neither. For anything else, the terminal running the server prints the exact line to add. The value is always the address in the browser's address bar, without `https://`. It is never the address the server reports.

```bash
# In the terminal where the server runs, in the queueless folder
echo 'QUEUELESS_ALLOWED_ORIGINS=preview.example.org' >> .env.local
npm run dev
```

Restart the server after changing it.

### In GitHub Codespaces

`npm run dev` works with no setting. Opening the forwarded address that ends in `.app.github.dev` also works with no setting, because GitHub passes that address on to the server.

A production build opened at `localhost:3000` through port forwarding needs that address trusted:

```bash
# In the Codespace terminal, in the queueless folder
echo 'QUEUELESS_ALLOWED_ORIGINS=localhost:3000' >> .env.local
npm run build
npm start
```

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

What the tests cover:

- Every journey for a person and for staff, run twice: once with JavaScript and once with it switched off.
- What must never be shown: each made-up person's name, phone, address, reason for the request, referrer, worker and date of birth are searched for in the HTML of every page they can open.
- What must never be stored: the service's database file is read byte by byte for the same details, and for the words of messages that were passed on and deleted.
- Signing in: wrong details, the lock after 5 wrong dates of birth, made-up and expired cookies, the 20 minute time-out, and signing out.
- Automated accessibility checks (axe-core, WCAG 2.2 A and AA) on every page and every error state, pages at 320 pixels wide, the skip link, and focus moving to the error summary.
- The house style of every line of wording and every page in `content/pages`.
- The Wording page, the staff passcode lock, and a copy of the app set up as a private provider with demo mode off.
- Security headers, the content security policy, and cross-site posts being refused.

Automated accessibility checks find only some problems. They are not a substitute for testing with people who use assistive technology.

The same checks run on GitHub for every pull request, on Node.js 22 and 24. See `.github/workflows/checks.yml`.

## How it is built

- **Next.js 16** (App Router) with React 19 and TypeScript. Pages are rendered on the server for each request.
- **GOV.UK Frontend 6.6**, compiled from `styles/main.scss` with the organisation's colour and a system typeface. `npm run styles` builds it, and runs before `dev` and `build`.
- **Every page and every form works with JavaScript switched off.** Forms are ordinary HTML forms posted to server actions. A form with a mistake goes back to its page with the errors and what was typed, carried in a short-lived encrypted cookie, never in the web address.
- **Two SQLite databases.** `lib/store.ts` is Queueless's own store. `lib/case-system/store.ts` is the demo case system. Deleted rows are overwritten, so a message that has been passed on cannot be read back from the file.
- **The connector**, in `lib/connector.ts`, is the only thing that moves data between them. It copies the allowed fields, passes messages back and asks the case system side to send texts. A real council would replace `lib/case-system/adapter.ts` with one for its own case system.
- **No third parties.** No analytics, no trackers, no fonts or scripts from other sites.

```
app/                Pages, form actions (app/actions), route handlers and the generated stylesheets
components/         GOV.UK components in React, the page frames and the small client scripts
content/            Wording, presets, longer pages, case system notes and the made-up people
lib/                Sign-in, the stores, the connector, wording and house style checks
lib/case-system/    The demo case system: its store, its actions and its side of the connector
styles/             The Sass that builds the public and private-provider looks
proxy.ts            Runs before every page: the locks, the time-out and the content security policy
tests/              Unit tests (Vitest)
e2e/                Browser tests (Playwright)
```

`AGENTS.md` lists the rules to follow when changing the code.

## Data protection by design

- **Least data.** Queueless copies 10 fields. `/staff/connection` lists them, says why each is needed, and lists what is never copied.
- **No date of birth stored.** It is turned into a keyed hash (HMAC-SHA256) with the server's secret key.
- **Messages pass through.** What a person writes goes into an outbox, is handed to the case system and is deleted within seconds. Queueless keeps only the kind of message and the date.
- **Closed requests are deleted** 28 days after they close.
- **Texts carry nothing private**: no name, reference number or reason, so a text that reaches the wrong phone tells the stranger nothing.
- **Guessing is limited**: 5 wrong dates of birth for a reference, or 10 wrong tries from one address, and that reference or address waits an hour.
- **Only essential cookies**, so there is no cookie banner. `/cookies` lists them.

## Putting it on a server

**Not tested.** It has only been run on a development machine and in GitHub's checks. What a host needs:

- Node.js 22 or newer.
- A disk that survives restarts, for the database. Set `QUEUELESS_DB` to a file on that disk.
- `SESSION_SECRET` set to at least 32 random characters, the same on every restart.
- HTTPS in front of it, with the proxy setting `X-Forwarded-For` and `X-Forwarded-Proto`.
- One copy only. The database is a single file and the brakes on guessing are held in memory.

```bash
# On the server
npm ci
npm run build
npm start
```

It listens on the port in the `PORT` setting, or 3000.

## Before real use

- **Research.** Nobody who is waiting, no carer and nobody on a duty team has used it yet.
- **The case system.** Nothing real is connected. `/staff/connection` sets out what is needed from Civica, OLM or System C, and what is known about each.
- **Data protection.** It needs a data protection impact assessment, an agreement with the case system supplier and a privacy notice checked by the data protection officer.
- **Staff accounts.** One shared passcode is enough for a pilot at most. Real use needs named accounts, ideally through the council's own sign-in.
- **Text messages.** They are simulated. A public body could use GOV.UK Notify.
- **Security testing.** Nobody independent has tested it.
- **Accessibility.** It needs an audit and testing with disabled people.
- **Typical waits.** The line about how long most people wait is a placeholder. It should come from the team's own figures, updated every month.
- **Hosting.** No hosting, backups, monitoring or support arrangement.
- **Licence.** No open source licence has been chosen for this code yet.

## Credits

GOV.UK Frontend is © Crown copyright and released under the MIT licence. Its notice is kept at the top of the compiled stylesheet. This service does not use the GOV.UK typeface, crown, logotype or images.

## Keeping it up to date

Dependabot, set up in `.github/dependabot.yml`, opens a pull request each week when there are updates. Merge them once the checks pass.
