import { ReportsPage } from '@/components/hris/reports'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisAdmin()
  return <ReportsPage />
}
