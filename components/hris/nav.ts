import {
  BadgeCheck, BarChart3, Briefcase, Building2, CalendarDays, ClipboardList, FileText, HandCoins, House, Inbox, Package,
  Palmtree, ReceiptText, Settings2, UserRound, UserSearch, Users, Wallet,
} from 'lucide-react'

export type HrisNavItem = { href: string; label: string; icon: typeof House; exact?: boolean; badge?: 'inbox' }
export type HrisNavGroup = { label: string; items: HrisNavItem[]; adminOnly?: boolean }

export const HRIS_NAV: HrisNavGroup[] = [
  {
    label: 'Saya',
    items: [
      { href: '/hris', label: 'Beranda', icon: House, exact: true },
      { href: '/hris/pengajuan', label: 'Pengajuan saya', icon: ClipboardList },
      { href: '/hris/persetujuan', label: 'Persetujuan', icon: Inbox, badge: 'inbox' },
      { href: '/hris/cuti', label: 'Saldo cuti', icon: Palmtree },
      { href: '/hris/slip-gaji', label: 'Slip gaji', icon: ReceiptText },
      { href: '/hris/profil', label: 'Profil HR', icon: UserRound },
    ],
  },
  {
    label: 'Kepegawaian', adminOnly: true,
    items: [
      { href: '/hris/pegawai', label: 'Pegawai', icon: Users },
      { href: '/hris/transaksi', label: 'Semua transaksi', icon: FileText },
      { href: '/hris/jadwal', label: 'Jadwal & roster', icon: CalendarDays },
      { href: '/hris/rekrutmen', label: 'Rekrutmen', icon: UserSearch },
      { href: '/hris/aset', label: 'Aset', icon: Package },
    ],
  },
  {
    label: 'Remunerasi', adminOnly: true,
    items: [
      { href: '/hris/payroll', label: 'Payroll', icon: Wallet },
      { href: '/hris/pinjaman', label: 'Pinjaman', icon: HandCoins },
    ],
  },
  {
    label: 'Organisasi', adminOnly: true,
    items: [
      { href: '/hris/laporan', label: 'Laporan', icon: BarChart3 },
      { href: '/hris/master', label: 'Data master', icon: Building2 },
      { href: '/hris/pengaturan', label: 'Pengaturan HR', icon: Settings2 },
    ],
  },
]

export const HRIS_MOBILE: HrisNavItem[] = [
  { href: '/hris', label: 'Beranda', icon: House, exact: true },
  { href: '/hris/pengajuan', label: 'Pengajuan', icon: ClipboardList },
  { href: '/hris/persetujuan', label: 'Approval', icon: BadgeCheck, badge: 'inbox' },
  { href: '/hris/cuti', label: 'Cuti', icon: Palmtree },
]

export const HRIS_BRIEFCASE = Briefcase
