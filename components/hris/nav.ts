import {
  BadgeCheck, BarChart3, Briefcase, Building2, CalendarDays, Car, ClipboardList, FileText, Gift, HandCoins, House, Inbox, Package,
  Palmtree, ReceiptText, Settings2, ShieldCheck, Store, UserRound, UserSearch, Users, UtensilsCrossed, Wallet,
} from 'lucide-react'
import type { HrMenu } from '@/lib/hris/menus'

/** menu: hak akses HR yang dibutuhkan; adminOnly: hanya administrator. Tanpa keduanya: semua pegawai. */
export type HrisNavItem = { href: string; label: string; icon: typeof House; exact?: boolean; badge?: 'inbox'; menu?: HrMenu; adminOnly?: boolean }
export type HrisNavGroup = { label: string; items: HrisNavItem[] }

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
    label: 'Kepegawaian',
    items: [
      { href: '/hris/pegawai', label: 'Pegawai', icon: Users, menu: 'pegawai' },
      { href: '/hris/transaksi', label: 'Semua transaksi', icon: FileText, menu: 'transaksi' },
      { href: '/hris/jadwal', label: 'Jadwal & roster', icon: CalendarDays, menu: 'jadwal' },
      { href: '/hris/rekrutmen', label: 'Rekrutmen', icon: UserSearch, menu: 'rekrutmen' },
      { href: '/hris/aset', label: 'Aset', icon: Package, menu: 'aset' },
    ],
  },
  {
    label: 'Remunerasi',
    items: [
      { href: '/hris/payroll', label: 'Payroll', icon: Wallet, menu: 'payroll' },
      { href: '/hris/bonus', label: 'Bonus', icon: Gift, menu: 'payroll' },
      { href: '/hris/pinjaman', label: 'Pinjaman', icon: HandCoins, menu: 'pinjaman' },
    ],
  },
  {
    label: 'Operasional',
    items: [
      { href: '/hris/kantin', label: 'Kantin', icon: UtensilsCrossed, menu: 'kantin' },
      { href: '/hris/uang-jalan', label: 'Uang jalan', icon: Car, menu: 'uang_jalan' },
      { href: '/hris/kunjungan', label: 'Kunjungan & toko', icon: Store, menu: 'kunjungan' },
    ],
  },
  {
    label: 'Organisasi',
    items: [
      { href: '/hris/laporan', label: 'Laporan', icon: BarChart3, menu: 'laporan' },
      { href: '/hris/master', label: 'Data master', icon: Building2, menu: 'master' },
      { href: '/hris/pengaturan', label: 'Pengaturan HR', icon: Settings2, menu: 'pengaturan' },
      { href: '/hris/role', label: 'Role & hak akses', icon: ShieldCheck, adminOnly: true },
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
