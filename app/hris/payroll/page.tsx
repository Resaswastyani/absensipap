import { PayrollPage } from '@/components/hris/payroll'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('payroll')
  return <PayrollPage />
}
