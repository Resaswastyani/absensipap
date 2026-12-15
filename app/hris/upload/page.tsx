import { UploadPage } from '@/components/hris/more-pages'
import { canMenu, requireHrisUser } from '@/lib/server/auth'
import { redirect } from 'next/navigation'

export default async function Page() {
  const u = await requireHrisUser()
  if (!(['pegawai', 'transaksi', 'jadwal'] as const).some((m) => canMenu(u, m))) redirect('/hris')
  return <UploadPage />
}
