import { notFound } from 'next/navigation'
import { PayrollRunPage } from '@/components/hris/payroll'
import { requireHrisMenu } from '@/lib/server/auth'

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireHrisMenu('payroll')
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  return <PayrollRunPage id={id} />
}
