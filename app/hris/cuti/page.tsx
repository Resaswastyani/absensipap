import { LeavePage } from '@/components/hris/leave-roster'
import { requireHrisUser } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisUser()
  return <LeavePage isAdmin={u.role === 'admin'} />
}
