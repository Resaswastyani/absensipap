import { RequestsPage } from '@/components/hris/requests'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisAdmin()
  return <RequestsPage scope="all" me={u.id} isAdmin />
}
