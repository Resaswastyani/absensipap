import { MasterPage } from '@/components/hris/admin-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('master')
  return <MasterPage />
}
