import { RecruitmentPage } from '@/components/hris/admin-pages'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisAdmin()
  return <RecruitmentPage />
}
