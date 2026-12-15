import { EmployeeDirectory } from '@/components/hris/employees'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page() {
  await requireHrisMenu('pegawai')
  return <EmployeeDirectory />
}
