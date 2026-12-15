import { RosterPage } from '@/components/hris/leave-roster'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('jadwal')
  return <RosterPage isAdmin />
}
