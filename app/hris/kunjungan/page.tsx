import { VisitsPage } from '@/components/hris/ops-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('kunjungan')
  return <VisitsPage />
}
