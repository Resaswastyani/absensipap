import { ClaimBalancePage } from '@/components/hris/more-pages'
import { canMenu, requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisMenu('transaksi')
  return <ClaimBalancePage canSetup={canMenu(u, 'pengaturan')} />
}
