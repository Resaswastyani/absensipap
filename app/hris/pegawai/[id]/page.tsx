import { notFound } from 'next/navigation'
import { EmployeeProfile } from '@/components/hris/employees'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireHrisMenu('pegawai')
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  return <EmployeeProfile id={id} isAdmin />
}
