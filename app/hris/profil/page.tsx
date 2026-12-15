import { EmployeeProfile } from '@/components/hris/employees'
import { requireHrisUser } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisUser()
  return <EmployeeProfile id="me" isAdmin={u.role === 'admin'} self />
}
