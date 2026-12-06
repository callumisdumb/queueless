import { PageFromFile, fileTitle } from '@/components/page-from-file'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, fileTitle('privacy', t)) }
}

/** The words are in content/pages/privacy.md. */
export default async function PrivacyPage() {
  const { t } = await setup()
  return <PageFromFile name="privacy" t={t} />
}
