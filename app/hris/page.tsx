import { HrisHome } from '@/components/hris/home'
import { requireHrisUser } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisUser()
  return <HrisHome me={u.id} name={u.name} isAdmin={u.role === 'admin'} />
}
