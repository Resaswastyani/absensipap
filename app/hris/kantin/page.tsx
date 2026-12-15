import { CanteenPage } from '@/components/hris/ops-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('kantin')
  return <CanteenPage />
}
