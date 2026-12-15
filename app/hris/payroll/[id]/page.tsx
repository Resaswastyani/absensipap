import { notFound } from 'next/navigation'
import { PayrollRunPage } from '@/components/hris/payroll'
import { requireHrisAdmin } from '@/lib/server/auth'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireHrisAdmin()
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  return <PayrollRunPage id={id} />
}
