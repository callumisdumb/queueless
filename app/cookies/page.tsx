import { PageFromFile, fileTitle } from '@/components/page-from-file'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, fileTitle('cookies', t)) }
}

/** The words are in content/pages/cookies.md. */
export default async function CookiesPage() {
  const { t } = await setup()
  return <PageFromFile name="cookies" t={t} />
}
