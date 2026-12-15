import { RolesPage } from '@/components/hris/roles'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisAdmin()
  return <RolesPage />
}
