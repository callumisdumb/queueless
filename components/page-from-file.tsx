import { Markdown, parse, readPage, titleOf } from '@/components/markdown'
import { PublicShell } from '@/components/shell'
import { RETENTION_DAYS } from '@/lib/retention'
import { sector } from '@/lib/sector'
import type { T } from '@/lib/wording'

export type FilePage = 'privacy' | 'cookies' | 'accessibility' | 'about'

export function blocksFor(name: FilePage, t: T) {
  return parse(readPage(name, sector()), {
    team: t('team.name'),
    org: t('team.org'),
    phone: t('team.phone'),
    hours: t('team.hours'),
    email: t('team.email'),
    service: t('service.name'),
    retention: RETENTION_DAYS,
  })
}

export const fileTitle = (name: FilePage, t: T) => titleOf(blocksFor(name, t))

/** A page whose words live in content/pages, so they can be changed without touching code. */
export function PageFromFile({ name, t }: { name: FilePage; t: T }) {
  return (
    <PublicShell>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <Markdown blocks={blocksFor(name, t)} />
        </div>
      </div>
    </PublicShell>
  )
}
