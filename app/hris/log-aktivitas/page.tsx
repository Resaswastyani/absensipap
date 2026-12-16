import { ActivityLog } from '@/components/hris/system'
import { requireHrisAdmin } from '@/lib/server/auth'

export const metadata = { title: 'Log aktivitas' }

export default async function Page() {
  await requireHrisAdmin()
  return <ActivityLog />
}
