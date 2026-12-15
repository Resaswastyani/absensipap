import { EmployeeDirectory } from '@/components/hris/employees'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisAdmin()
  return <EmployeeDirectory />
}
