import { requireUser } from '@/server/auth'
import { MODEL_TABS, Page } from '@/ui/base'
import { AdviceForm } from '@/ui/advice'
export const metadata = { title: 'Wat moet ik gebruiken?' }
export default async function Advice() {
  await requireUser()
  return <Page title="Wat moet ik gebruiken?" intro="Beschrijf je probleem. De app zoekt in de catalogus welke modellen passen en laat zien waarom, met de actuele prijzen en metingen." tabs={MODEL_TABS}><AdviceForm /></Page>
}
