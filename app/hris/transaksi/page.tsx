import { RequestsPage } from '@/components/hris/requests'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisMenu('transaksi')
  return <RequestsPage scope="all" me={u.id} isAdmin />
}
