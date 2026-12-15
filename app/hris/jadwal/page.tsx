import { RosterPage } from '@/components/hris/leave-roster'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisAdmin()
  return <RosterPage isAdmin />
}
