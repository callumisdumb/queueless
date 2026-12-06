# About this prototype

{service} is a prototype. It shows how a health and social care partnership could let people check their request for a social care assessment without phoning.

{org}, its team, its phone numbers and everyone in the service are made up. The phone numbers come from ranges Ofcom keeps for TV and radio drama, so they cannot ring anyone.

## What the service does

- shows how far a request has got and how long the person has waited
- shows the date and time of the assessment, once it is booked
- asks people on the waiting list if they still need an assessment
- lets people tell the team about a change, or that they no longer need an assessment
- sends a text when a request moves on, if the person agreed to texts

## What the service does not do

It does not manage care, hold case notes or make decisions about anyone. The council's case system, such as Eclipse, CareFirst or Liquidlogic, stays the record, and staff keep working in it.

## What people can see

People only see:

- their reference number
- the stage their request has reached, and the date of each stage
- how long they have waited
- the date, time and kind of their assessment
- whether we have asked if they still need an assessment
- the kind and date of each message they have sent

## What people never see

- their name, address or phone number
- why they asked for help, or who referred them
- any priority or risk rating
- the name of the worker
- any decision about eligibility, care or support
- case notes, or anything about anyone else

A reference number and a date of birth are weak proof of who someone is. A relative, or someone who found the letter, could know both. So the service only shows things that would do no harm if the wrong person saw them. The team gives out anything more detailed by phone, after checking who is calling.

## How it connects to the case system

1. The case system gives a status view of each request. The connector copies a short, fixed list of fields from it.
2. The connector turns the date of birth into a keyed hash on the way through. The service can check a date of birth someone enters, but it cannot tell anyone what the date is.
3. Messages from people go into an outbox and are passed to the case system. They are deleted from the service as soon as the case system has them.
4. Texts go to the phone number held in the case system. The service never stores phone numbers.

In this prototype, a demo case system stands in for the real one. Staff can use it to move requests on and see what people would see.

## Public bodies and private providers

A public body can run the service, such as a council or a health and social care partnership. So can a private provider, such as a registered care company. One setting, QUEUELESS_SECTOR, decides which.

- A public body gets the look of the GOV.UK Design System, with its own name, logo and colour. GOV.UK says services that are not on GOV.UK are welcome to use its patterns and code. They must not use the GOV.UK name, the crown, the GOV.UK typeface or its brand colours, or suggest they are an official government website.
- A private provider gets a look of its own, with its colour on the header and buttons. That way, nobody takes a company's service for a council's.
- Some wording changes too. For example, complaints about a private provider can go to the Care Inspectorate.

Both use the same GOV.UK Frontend code underneath. It is open source under the MIT licence, which lets anyone use it, including companies.

## Standards it follows

- [GOV.UK Design System](https://design-system.service.gov.uk/) components and patterns, through GOV.UK Frontend, without the GOV.UK brand
- the [GOV.UK style guide](https://www.gov.uk/guidance/style-guide) and the [NHS content style guide](https://service-manual.nhs.uk/content) for wording
- the [Digital Scotland Service Standard](https://www.gov.scot/publications/digital-scotland-service-standard/)
- version 2.2 of the Web Content Accessibility Guidelines, at level AA
- UK GDPR, the Data Protection Act 2018 and the Caldicott principles, by using the least information needed, for the shortest time

## Before it could be used for real

- research with people who are waiting for an assessment, and with carers
- a data protection impact assessment, and an agreement with the case system supplier
- a full accessibility audit and a penetration test
- named staff accounts, ideally through the council's own sign-in
- a real text message service, such as GOV.UK Notify, and real contact details
- a published figure for typical waiting times, updated every month
