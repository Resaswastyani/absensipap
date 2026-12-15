import { TravelPage } from '@/components/hris/ops-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('uang_jalan')
  return <TravelPage />
}
