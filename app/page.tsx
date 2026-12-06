import { ContactDetails } from '@/components/contact'
import { Bullets, Details, P, StartButton, Table, WarningText } from '@/components/govuk'
import { PublicShell } from '@/components/shell'
import { SEEDS, refOf } from '@/content/demo'
import { setup } from '@/lib/page'
import { showRef } from '@/lib/refs'
import { demoMode } from '@/lib/service'
import type { T } from '@/lib/wording'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: t('service.name') }
}

/** A few of the made-up people, so anyone trying the prototype can see each kind of page. */
const TRY = [
  ['K7MR4QX', 'demo.shows.waiting'],
  ['HB2T9WN', 'demo.shows.booked'],
  ['PX4D7GK', 'demo.shows.received'],
  ['CZ9F3HS', 'demo.shows.closed'],
] as const

function TestDetails({ t }: { t: T }) {
  const rows = TRY.map(([stem, shows]) => {
    const seed = SEEDS.find((s) => s.stem === stem)!
    const [y, m, d] = seed.dob.split('-').map(Number)
    return [<span className="app-reference" key="r">{showRef(refOf(stem))}</span>, `${d} ${m} ${y}`, t(shows)]
  })
  return (
    <Details summary={t('demo.summary')}>
      <p className="govuk-body">{t('demo.intro')}</p>
      <Table head={[t('demo.ref'), t('demo.dob'), t('demo.shows')]} rows={rows} />
    </Details>
  )
}

export default async function StartPage() {
  const { t } = await setup()
  return (
    <PublicShell>
      <div className="govuk-grid-row">
        <div className="govuk-grid-column-two-thirds">
          <h1 className="govuk-heading-xl">{t('service.name')}</h1>
          <P text={t('start.intro')} />
          <Bullets text={t('start.intro.list')} />
          <P text={t('start.tell')} />
          <Bullets text={t('start.tell.list')} />
          <StartButton href="/check">{t('start.button')}</StartButton>
          {demoMode() ? <TestDetails t={t} /> : null}

          <h2 className="govuk-heading-m">{t('start.before.title')}</h2>
          <P text={t('start.before.need')} />
          <Bullets text={t('start.before.list')} />
          <P text={t('start.someoneElse')} />

          <h2 className="govuk-heading-m">{t('start.notShown.title')}</h2>
          <P text={t('start.notShown.body')} />

          <h2 className="govuk-heading-m">{t('start.other.title')}</h2>
          <P text={t('start.other.body')} />
          <ContactDetails t={t} />
          <WarningText text={t('urgent')} />
        </div>
      </div>
    </PublicShell>
  )
}
