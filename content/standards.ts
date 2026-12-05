import type { CheckState } from './systems'

/** Sources for everything on the Standards page were checked on 5 December 2026. */
export const CHECKED_ON = '5 December 2026'

export const STATE_LABEL: Record<CheckState, string> = { yes: 'In this version', part: 'Partly', todo: 'Before live use' }

/** The twelve criteria of the Digital Scotland Service Standard, and where this version stands on each. */
export const SERVICE_STANDARD: [title: string, state: CheckState, note: string][] = [
  ['Understand users and their needs', 'todo', 'No research yet. It needs sessions with people who are waiting, unpaid carers and duty staff.'],
  ['Solve a whole problem for users', 'part', 'Covers the wait from a request to support starting, including a decision not to fund. Reviews and hospital discharge are not covered yet.'],
  [
    'Design and deliver a joined-up experience, making sure everyone can use your service',
    'part',
    'A web tracker, a phone number on every screen and text messages, which are pretend in this version. People who are not online still need a letter and phone route.',
  ],
  ['Help users succeed first time', 'yes', 'Plain English, one main action per screen, and errors that say how to fix the problem. Every page and form works with JavaScript switched off.'],
  ['Have a multidisciplinary team', 'todo', 'One builder so far. It needs social work, design, security and data protection people.'],
  [
    "Create a secure service which protects users' privacy and data",
    'part',
    'Staff pages can be locked behind a passcode, every form checks where it was sent from, and a strict content security policy is set. Pages you have left are taken out of the browser, and signing out clears the rest. A person can still open a request with the reference alone, and the reference is short. Live use needs a second check for the public, named staff accounts, a data protection impact assessment and security testing.',
  ],
  ['Define what success looks like and publish performance data', 'part', 'The queue adds up the waiting counts Public Health Scotland publishes. Success measures are still to agree.'],
  [
    'Choose the right tools and technology',
    'part',
    'Built on Next.js, an open source framework with long-term support, rendering pages on the server. Data sits in one SQLite file behind a small module, ready to swap for a managed database. The Link page sets out how it would sit beside Eclipse, CareFirst or Liquidlogic. Hosting is still open.',
  ],
  [
    'Use and contribute to shared digital practices, processes, components, standards, patterns and platforms',
    'todo',
    'Plan: GOV.UK Notify for texts, which councils, the NHS and their suppliers can use, and MyCare.scot for sign-in once it opens to social care.',
  ],
  ['Make new source code open', 'part', 'The code is in a GitHub repository. No open licence has been chosen yet.'],
  ['Operate a reliable service', 'part', 'Automated tests run on every change sent to GitHub. There is no hosting, monitoring or support arrangement yet.'],
  ['Ensure sponsor acceptance', 'todo', 'It needs a named sponsor in a partnership.'],
]

export const ASSURANCE: [title: string, state: CheckState, text: string, url: string, label: string][] = [
  [
    'Works without JavaScript',
    'yes',
    'The GOV.UK Service Manual says every government service must follow progressive enhancement. Each page here arrives as complete HTML and each form submits without JavaScript. Part of the test suite runs with JavaScript switched off to prove it.',
    'https://www.gov.uk/service-manual/making-software/progressive-enhancement',
    'Service Manual guidance',
  ],
  [
    'Accessibility regulations',
    'part',
    'Built to WCAG 2.2 level AA, the standard the Public Sector Bodies Accessibility Regulations 2018 set. Automated axe-core checks run on every screen in light and dark as part of the test suite, along with a check that each screen fits a 320 pixel wide display and a journey made with the keyboard alone. Still needed: testing with screen readers and by disabled people, and the accessibility statement each partnership must publish.',
    'https://www.gov.uk/guidance/accessibility-requirements-for-public-sector-websites-and-apps',
    'GOV.UK guidance',
  ],
  [
    'Data protection',
    'todo',
    'Nothing real is held here: the people are made up. Before any real data it needs a data protection impact assessment, a privacy notice, a data processing agreement and retention periods agreed with each partnership. Linking to a case system adds a data flow, so the impact assessment has to cover it. The Link page lists the fields that would cross.',
    '',
    '',
  ],
  [
    'Supplier cyber security',
    'todo',
    'Scottish public bodies are asked to check suppliers with a risk-based assurance questionnaire and to look at certification such as Cyber Essentials. Queueless has not been through either.',
    'https://www.gov.scot/publications/scottish-public-sector-supplier-cyber-security-guidance-note-2/pages/1/',
    'Scottish Government guidance',
  ],
  [
    'NHS assurance',
    'todo',
    'NHS England assesses digital tools for the NHS and adult social care there on clinical safety, data protection, technical security, interoperability, and usability and accessibility. It is an English standard, used here as a checklist. NHS National Services Scotland issues its own supplier assurance guidance, so check the current version with the health board.',
    'https://transform.england.nhs.uk/key-tools-and-info/digital-technology-assessment-criteria-dtac',
    'NHS England criteria',
  ],
  [
    'Who decides',
    'yes',
    'Queueless makes no decisions about people and uses no AI. Workers set the priority and record the assessed risk. The page shows what the chosen policy means before anything is saved.',
    '',
    '',
  ],
  [
    'Complaints',
    'yes',
    'The person page explains the two-stage complaints procedure the Scottish Public Services Ombudsman sets for councils: five working days for a first answer, 20 for an investigation.',
    'https://spso.org.uk/the-model-complaints-handling-procedures',
    'Ombudsman model procedure',
  ],
  [
    'Record keeping',
    'part',
    'Every change is stamped with who and when, and marked when the person can see it. Each outcome keeps the policy it was decided under. The case system stays the record, and what people tell Queueless is listed for staff to copy across. Retention rules for each partnership are still to add.',
    '',
    '',
  ],
]
