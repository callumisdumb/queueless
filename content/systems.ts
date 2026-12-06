/**
 * Case systems the connector could talk to, and what is known about connecting to each.
 * Supplier and council facts were checked on 5 December 2026 and the sources are listed with each one.
 * None of these is connected. In demo mode the demo case system stands in for all of them.
 */
export type SystemKey = 'eclipse' | 'carefirst' | 'liquidlogic'
export type Readiness = 'Likely' | 'Possible' | 'Unknown' | 'Not expected'

export interface KnownSystem {
  name: string
  by: string
  about: string
  sources: [label: string, url: string][]
  /** How each of the three connections might be done with this system. */
  routes: { status: [Readiness, string]; messages: [Readiness, string]; texts: [Readiness, string] }
}

export const SYSTEMS: Record<SystemKey, KnownSystem> = {
  eclipse: {
    name: 'Eclipse',
    by: 'Civica, formerly OLM Systems',
    about:
      'Civica says Eclipse connects to other systems through an open API. Its G-Cloud listings for Eclipse products show Swagger documentation, a test sandbox and data exports from a reporting database.',
    sources: [
      ['Civica product page', 'https://www.civica.com/en-gb/product-pages/civica-eclipse-case-management/'],
      ['G-Cloud listing, Eclipse Financial Management', 'https://www.applytosupply.digitalmarketplace.service.gov.uk/g-cloud/services/408596393662835'],
    ],
    routes: {
      status: ['Likely', 'Read the status fields through the Eclipse API, or from a report of open requests run from the reporting database.'],
      messages: ['Possible', 'Add each message to the record as a case note or form through the API. Access has to be agreed with Civica and proved in the test sandbox.'],
      texts: ['Possible', 'Send texts through GOV.UK Notify, using the phone number read at the moment of sending and never stored.'],
    },
  },
  carefirst: {
    name: 'CareFirst',
    by: 'OLM Systems, now owned by Civica',
    about:
      "No public API was found for CareFirst. Glasgow City Council's auditors report that OLM has turned its attention to Eclipse and told customers to plan a move. Devon has fed its dashboards from CareFirst through a data warehouse.",
    sources: [
      ['Glasgow internal audit', 'https://onlineservices.glasgow.gov.uk/councillorsandcommittees/viewSelectedDocument.asp?c=P62AFQDNUTDXT1DXNT'],
      ['Devon on its reporting', 'https://www.devon.gov.uk/accesstoinformation/information_request/social-care-case-management-systems-2/'],
    ],
    routes: {
      status: ['Possible', 'A file of open requests, made from the reporting database every hour or each morning and collected over a secure connection.'],
      messages: ['Not expected', 'No public API was found. Messages would go to a secure team inbox for a worker to add to the record.'],
      texts: ['Possible', 'The same as for Eclipse, if the file includes the phone number for sending only.'],
    },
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
    routes: {
      status: ['Likely', 'Read the status fields through the Liquidlogic APIs. Which functions they cover has to be checked against the specifications.'],
      messages: ['Unknown', 'Not checked yet. Ask System C whether a message can be added to the record through the APIs.'],
      texts: ['Possible', 'The same as for Eclipse.'],
    },
  },
}

export const SYSTEM_ORDER: SystemKey[] = ['eclipse', 'carefirst', 'liquidlogic']

/** What is known about the case systems the three Ayrshire councils use. */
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

/** Why each copied field is needed. The connection page lists these, and the tests check every copied field has a reason. */
export const FIELD_REASONS: Record<string, string> = {
  ref: 'To find the request. It is a random reference, not the case system ID.',
  dobCheck: 'To check the date of birth someone enters. It is a keyed hash: the date of birth itself is not stored.',
  receivedOn: 'To show when the request was made and how long the person has waited.',
  stage: 'To show how far the request has got.',
  stageOn: 'To show when each stage was reached.',
  visit: 'To show the date, time and kind of the assessment visit.',
  checkin: 'To ask whether the person still needs an assessment, and by when to answer.',
  closed: 'To show that a request is closed, and the kind of reason, from a short fixed list.',
  updatedOn: 'To show when the request last changed.',
  sent: 'To show the person which messages they have sent, by kind and date only.',
}

/** What the connector never copies, however the case system is set up. */
export const NEVER_COPIED = [
  'Name, address, phone number or email address',
  'Date of birth, except as a keyed hash',
  'The case system ID',
  'Why the person asked for help, or any health information',
  'Who referred them',
  'Priority, risk or urgency ratings',
  'The worker’s name',
  'Eligibility decisions, outcomes or care and support plans',
  'Case notes, assessments or any documents',
  'Anyone else on the record, such as carers or family',
]

/** Rules the service keeps to, so it shortens waits without pushing anyone off the list. */
export const GUARD_RAILS = [
  'Silence never closes a request. No answer to a check-in means a phone call, then a letter.',
  'Nobody is steered away from an assessment. The council has a duty to assess anyone who appears to need community care services.',
  'A worker confirms every closure, and the person is told why.',
  'The case system stays the record. Queueless shows status and passes messages on. It makes no decisions about people.',
  'Help offered while someone waits never changes their place on the list.',
]
