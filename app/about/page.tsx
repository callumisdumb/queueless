import { PageFromFile, fileTitle } from '@/components/page-from-file'
import { pageTitle, setup } from '@/lib/page'

export const instant = false

export async function generateMetadata() {
  const { t } = await setup()
  return { title: pageTitle(t, fileTitle('about', t)) }
}

/** The words are in content/pages/about.md. */
export default async function AboutPage() {
  const { t } = await setup()
  return <PageFromFile name="about" t={t} />
}
