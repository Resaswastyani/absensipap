import { RecruitmentPage } from '@/components/hris/admin-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('rekrutmen')
  return <RecruitmentPage />
}
