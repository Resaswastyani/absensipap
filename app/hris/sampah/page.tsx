import { TrashPage } from '@/components/hris/system'
import { requireHrisAdmin } from '@/lib/server/auth'

export const metadata = { title: 'Tempat sampah' }

export default async function Page() {
  await requireHrisAdmin()
  return <TrashPage />
}
