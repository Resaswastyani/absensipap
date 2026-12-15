import { MyPayslips } from '@/components/hris/payroll'
import { requireHrisUser } from '@/lib/server/auth'

export default async function Page() {
  const u = await requireHrisUser()
  return <MyPayslips name={u.name} nik={u.nik} department={u.department} />
}
