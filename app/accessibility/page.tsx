import { PageFromFile, fileTitle } from '@/components/page-from-file'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, fileTitle('accessibility', t)) }
}

/** The words are in content/pages/accessibility.md. */
export default async function AccessibilityPage() {
  const { t } = await setup()
  return <PageFromFile name="accessibility" t={t} />
}
