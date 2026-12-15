import { NewEmployeePage } from '@/components/hris/more-pages'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('pegawai')
  return <NewEmployeePage />
}
