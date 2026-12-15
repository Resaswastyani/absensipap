import { PayrollPage } from '@/components/hris/payroll'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisAdmin()
  return <PayrollPage />
}
