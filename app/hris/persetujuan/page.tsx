import { RequestsPage } from '@/components/hris/requests'
import { requireHrisUser } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisUser()
  return <RequestsPage scope="inbox" me={u.id} isAdmin={u.role === 'admin'} />
}
