import type { Band, PolicyKey } from '@/lib/types'

export interface Policy {
  name: string
  /** The risk bands this partnership funds support for. */
  funded: Band[]
  fundedText: string
  /** Shown to a person assessed at moderate risk, where the published rules offer something. */
  moderateNote: string
  /** One line for staff. */
  staff: string
  /** Anything that could not be confirmed. */
  caveat: string
  detail: string
  sources: [label: string, url: string][]
}

/**
 * Published eligibility rules of the three Ayrshire partnerships, checked on 5 December 2026.
 * Check the sources again before relying on these: thresholds change with each budget.
 */
export const POLICIES: Record<PolicyKey, Policy> = {
  north: {
    name: 'North Ayrshire',
    funded: ['critical'],
    fundedText: 'critical risk only',
    moderateNote: '',
    staff: 'Funded support for people assessed at critical risk only, since 1 April 2026.',
    caveat: '',
    detail:
      'The Integration Joint Board voted on 13 March 2026 to move to a Critical Only threshold for funded social care support, and it took effect on 1 April 2026. The partnership describes critical risk as someone who could come to serious harm, be severely neglected or stop being able to live safely and independently, now or very soon.',
    sources: [
      ['Board decision, March 2026', 'https://www.nahscp.org/news/ijb-sets-budget-for-2026-27'],
      ['How critical risk is described', 'https://www.nahscp.org/news/share-your-views-1'],
    ],
  },
  east: {
    name: 'East Ayrshire',
    funded: ['critical', 'substantial'],
    fundedText: 'critical or substantial risk',
    moderateNote: 'You may be offered short-term support to stop things getting worse.',
    staff: 'Funded services for people at critical or substantial risk. Others are helped to find other support.',
    caveat: '',
    detail:
      'The partnership follows the national eligibility framework and provides social care services for people at critical or substantial risk. People at moderate or low risk are helped to find other support, and moderate risk may get short-term help. A financial assessment decides whether someone pays towards support.',
    sources: [
      [
        'Eligibility criteria page',
        'https://www.east-ayrshire.gov.uk/SocialCareAndHealth/Support-available-in-East-Ayrshire/Care-and-support-at-home/CommunityCareEligibilityCriteria.aspx',
      ],
    ],
  },
  south: {
    name: 'South Ayrshire',
    funded: ['critical'],
    fundedText: 'critical risk',
    moderateNote: '',
    staff: 'Formal services follow the Fair Access to Services and Eligibility criteria. Set here to critical risk.',
    caveat: 'The full policy was not found online, so confirm the threshold with the partnership.',
    detail:
      'The partnership says formal services follow its Fair Access to Services and Eligibility criteria. Its learning disability page says services go to people in the critical risk category, and its carer page says funded support is for carers assessed at a critical level.',
    sources: [
      ['Adult social work page', 'https://hscp.south-ayrshire.gov.uk/AdultSocialWork'],
      ['Learning disability page', 'https://hscp.south-ayrshire.gov.uk/article/79684/Learning-Disabilities-Social-Work'],
      ['Carer support page', 'https://hscp.south-ayrshire.gov.uk/AdultCarerSupport'],
    ],
  },
}

export const POLICY_ORDER: PolicyKey[] = ['north', 'east', 'south']
export const isPolicyKey = (k: unknown): k is PolicyKey => k === 'north' || k === 'east' || k === 'south'
