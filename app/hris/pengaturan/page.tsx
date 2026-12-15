import { SettingsPage } from '@/components/hris/admin-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('pengaturan')
  return <SettingsPage />
}
