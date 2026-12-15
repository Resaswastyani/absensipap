import { DispensationPage } from '@/components/hris/more-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('master')
  return <DispensationPage />
}
