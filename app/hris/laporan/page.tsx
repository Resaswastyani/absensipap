import { ReportsPage } from '@/components/hris/reports'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('laporan')
  return <ReportsPage />
}
