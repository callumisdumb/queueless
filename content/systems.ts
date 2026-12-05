import type { SystemKey } from '@/lib/types'

export type CheckState = 'yes' | 'part' | 'todo'

export interface CaseSystem {
  name: string
  by: string
  about: string
  sources: [label: string, url: string][]
  /** Steps two to four of the link. Step one, side by side, is the same for every system. */
  levels: [state: CheckState, label: string, text: string][]
}

/**
 * Case systems the link can sit beside. Supplier and council facts were checked on 5 December 2026.
 * Nothing here is connected: these notes say what each supplier publishes about connecting.
 */
export const SYSTEMS: Record<SystemKey, CaseSystem> = {
  eclipse: {
    name: 'Eclipse',
    by: 'Civica, formerly OLM Systems',
    about:
      'Civica says Eclipse connects to other systems through an open API. Its G-Cloud listings for Eclipse products show Swagger documentation, a test sandbox and data exports from a reporting database.',
    sources: [
      ['Civica product page', 'https://www.civica.com/en-gb/product-pages/civica-eclipse-case-management/'],
      ['G-Cloud listing, Eclipse Financial Management', 'https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/408596393662835'],
    ],
    levels: [
      ['part', 'Needs the IT team', 'A report of who is waiting, run from the reporting database each morning and left in a secure folder. Queueless reads it and texts anyone whose step has changed.'],
      ['part', 'Supplier says it can', 'Reading the waiting list through the Eclipse API as it changes. Access has to be agreed between the council and Civica, then proved in the test sandbox.'],
      ['todo', 'To confirm with Civica', 'Posting each item on the list above into the record as a case note. The listing says the API covers all levels of functionality. Nobody has tried it for Queueless.'],
    ],
  },
  carefirst: {
    name: 'CareFirst',
    by: 'OLM Systems, now owned by Civica',
    about:
      "No public API was found for CareFirst. Glasgow City Council's auditors report that OLM has turned its attention to Eclipse and told customers to plan a move. Devon has fed its dashboards from CareFirst through a data warehouse, so a daily file is the realistic link.",
    sources: [
      ['Glasgow internal audit', 'https://onlineservices.glasgow.gov.uk/councillorsandcommittees/viewSelectedDocument.asp?c=P62AFQDNUTDXT1DXNT'],
      ['Devon on its reporting', 'https://www.devon.gov.uk/accesstoinformation/information_request/social-care-case-management-systems-2/'],
    ],
    levels: [
      ['part', 'Needs the IT team', 'A report of who is waiting, run from the CareFirst reporting database each morning and left in a secure folder. Queueless reads it and texts anyone whose step has changed.'],
      ['todo', 'None found', 'No public API was found, so there is nothing to read as it changes.'],
      ['todo', 'Not expected', 'Stay on the list above until the move to a newer system.'],
    ],
  },
  liquidlogic: {
    name: 'Liquidlogic',
    by: 'System C',
    about:
      'System C says it provides a suite of APIs for the most common functions needed to connect other systems, each with a detailed specification. It also offers councils its own online portals for the public.',
    sources: [
      ['G-Cloud listing', 'https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/989003999633905'],
      ['System C on portals', 'https://systemc.com/resource-hub/blogs/how-can-automation-play-a-part-in-social-care-reform'],
    ],
    levels: [
      ['part', 'Needs the IT team', 'A report of who is waiting, run each morning and left in a secure folder. Queueless reads it and texts anyone whose step has changed.'],
      ['part', 'Supplier says it can', 'Reading the waiting list through the Liquidlogic APIs. Which functions they cover has to be checked against the specifications.'],
      ['todo', 'To confirm with System C', 'Posting each item on the list above into the record. Not checked yet.'],
    ],
  },
}

export const SYSTEM_ORDER: SystemKey[] = ['eclipse', 'carefirst', 'liquidlogic']
export const isSystemKey = (k: unknown): k is SystemKey => k === 'eclipse' || k === 'carefirst' || k === 'liquidlogic'
export const LEVELS = ['Side by side', 'A daily file in', 'A live read', 'Write-back']

export const AYRSHIRE: [name: string, text: string, url: string, label: string][] = [
  [
    'North Ayrshire',
    'Gave OLM Systems a contract in June 2021 for a cloud system to replace CareFirst. Its capital plan later put the go-live at the start of June 2025. The notice does not name the product.',
    'https://www.ukconstructionmedia.co.uk/opportunities/provision-support-and-maintenance-of-a-social-care-case-management-system/',
    'Contract award notice, republished copy',
  ],
  [
    'East Ayrshire',
    'Uses Liquidlogic, as named in its Chief Social Work Officer report for 2024 to 2025.',
    'https://docs.east-ayrshire.gov.uk/CRPADMMIN/2012%20AGENDAS/COUNCIL/28%20August%202025/Annual%20Report%20of%20the%20Chief%20Social%20Work%20Officer%202024-25.pdf',
    'Chief Social Work Officer report',
  ],
  [
    'South Ayrshire',
    'Published a contract award for a new social care case management system in May 2026. The supplier was not checked.',
    'https://www.find-tender.service.gov.uk/procurement/ocds-h6vhtk-069a37',
    'Find a Tender record',
  ],
]

export const GUARD_RAILS = [
  'Silence never closes a request. No reply to a check-in means a phone call.',
  'Nobody is steered away from an assessment. The council has a duty to assess anyone who appears to need community care services.',
  'A worker confirms every closure by phone, and the person is told.',
  'Help offered while someone waits never changes their place on the list.',
  'The case system stays the record. Queueless copies as little as it can and makes no decisions about people.',
]

export const HOW_IT_SHORTENS = [
  'People who no longer need an assessment can say so early, and a worker confirms it by phone.',
  'People who are getting worse are spotted and seen sooner, before a crisis.',
  'Fewer calls to the duty team asking where a request has got to.',
  'Visits start with the basics already known, and fewer are wasted at a locked door.',
  'A cancelled visit can go to someone who said they can come at short notice.',
  'The team can see which step holds people longest.',
]

export const COMES_IN = (system: string) => [
  `The ${system} ID. People are matched on it, never on a name`,
  'Name, phone number and area',
  'When the request was made, who raised it and a one-line reason',
  'Priority',
  'The step reached, the assessor and the visit time',
  'The outcome, and the date support starts',
]

export const GOES_BACK = [
  'Changes people report, in their own words',
  'Check-in answers',
  'Requests to cancel, and closures a worker confirmed by phone',
  'Get-ready answers',
  'A daily note of the texts sent. Not in this version',
]
