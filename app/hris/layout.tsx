import type { Metadata } from 'next'
import { HrisShell } from '@/components/hris/shell'
import { requireHrisUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'PAP People · HRIS' }

export default async function HrisLayout({ children }: { children: React.ReactNode }) {
  const user = await requireHrisUser()
  return (
    <HrisShell user={{ id: user.id, name: user.name, role: user.role, menus: user.hr_menus, subtitle: user.position || (user.role === 'admin' ? 'HR / Administrator' : 'Pegawai') }}>
      {children}
    </HrisShell>
  )
}
