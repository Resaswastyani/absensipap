import {
  BadgeCheck, BarChart3, Briefcase, Building2, CalendarDays, Car, ClipboardList, Fingerprint, GraduationCap, HandCoins, House, Inbox,
  MonitorCheck, Package, Palmtree, ReceiptText, Settings2, Store, UserRound, UserSearch, Users, UtensilsCrossed, Wallet,
} from 'lucide-react'
import type { HrMenu } from '@/lib/hris/menus'

/** menu: hak akses HR yang dibutuhkan; adminOnly: hanya administrator. Tanpa keduanya: semua pegawai. */
export type HrisNavItem = { href: string; label: string; icon?: typeof House; exact?: boolean; badge?: 'inbox'; menu?: HrMenu; adminOnly?: boolean }
/** Grup bergaya Altius: judul dengan submenu yang bisa dibuka-tutup. Grup "flat" selalu terbuka (menu pribadi). */
export type HrisNavGroup = { label: string; icon: typeof House; items: HrisNavItem[]; flat?: boolean }

const T = (type: string, label: string): HrisNavItem => ({ href: `/hris/transaksi?type=${type}`, label, menu: 'transaksi' })
const L = (r: string, label: string): HrisNavItem => ({ href: `/hris/laporan?r=${r}`, label, menu: 'laporan' })

// Urutan & nama mengikuti menu Altius (HR_ADMIN) agar pengguna tidak perlu belajar ulang.
export const HRIS_NAV: HrisNavGroup[] = [
  {
    label: 'Saya', icon: House, flat: true,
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
    label: 'HRIS', icon: Users,
    items: [
      { href: '/hris/pegawai', label: 'Daftar Pegawai', menu: 'pegawai' },
      T('perubahan_data', 'Perubahan Data Pegawai'),
    ],
  },
  {
    label: 'Rekrutmen', icon: UserSearch,
    items: [
      { href: '/hris/pegawai/baru', label: 'Tambah Data Pegawai', menu: 'pegawai' },
      T('ptk', 'Permintaan Tenaga Kerja'),
      { href: '/hris/rekrutmen', label: 'Data Calon Pegawai', menu: 'rekrutmen' },
      { href: '/hris/rekrutmen?stage=interview', label: 'Proses Wawancara', menu: 'rekrutmen' },
      { href: '/hris/transaksi?type=ptk&status=disetujui&month=', label: 'Proses Permintaan Tenaga Kerja', menu: 'transaksi' },
      { href: '/hris/nip', label: 'Hasilkan Nomor Induk Pegawai', menu: 'pegawai' },
      { href: '/hris/upload?jenis=pegawai', label: 'Upload Data Pegawai', menu: 'pegawai' },
    ],
  },
  {
    label: 'Transaksi', icon: ClipboardList,
    items: [
      { href: '/hris/transaksi', label: 'Semua Transaksi', menu: 'transaksi' },
      T('koreksi_absensi', 'Pengajuan Absensi'), T('cuti', 'Pengajuan Cuti'), T('izin', 'Pengajuan Izin'),
      T('izin_keluar', 'Pengajuan Keluar Kantor'), T('lembur', 'Pengajuan Lembur'), T('sp_lembur', 'Surat Perintah Lembur'),
      T('klaim', 'Pengajuan Klaim'), T('estimasi_dinas', 'Pengajuan Estimasi Dinas'), T('dinas', 'Pengajuan Dinas'),
      T('sp', 'Pengajuan Surat Peringatan'), T('perubahan_status', 'Perubahan Status Pegawai'), T('resign', 'Pengajuan Pengunduran Diri'),
      T('mainpower', 'Pengajuan Man Power'), T('shift', 'Pengajuan Shift'), T('roster', 'Pengajuan Roster'),
      { href: '/hris/upload?jenis=lembur', label: 'Upload Pengajuan SPL', menu: 'transaksi' },
      { href: '/hris/upload?jenis=shift', label: 'Upload Pengajuan Shift', menu: 'jadwal' },
    ],
  },
  {
    label: 'Remunerasi', icon: Wallet,
    items: [
      { href: '/hris/gaji', label: 'Daftar Gaji Pegawai', menu: 'payroll' },
      { href: '/hris/payroll?tab=tambahan&jenis=pendapatan', label: 'Pendapatan Tambahan Pegawai', menu: 'payroll' },
      { href: '/hris/payroll?tab=tambahan&jenis=potongan', label: 'Potongan Tambahan Pegawai', menu: 'payroll' },
      { href: '/hris/payroll', label: 'Proses Payroll', menu: 'payroll' },
      { href: '/hris/laporan?r=pph21', label: 'Proses PPh21', menu: 'payroll' },
      { href: '/hris/laporan?r=bpjs', label: 'Proses BPJS', menu: 'payroll' },
      { href: '/hris/payroll?kind=thr', label: 'Proses THR', menu: 'payroll' },
      { href: '/hris/bonus', label: 'Proses Bonus', menu: 'payroll' },
      { href: '/hris/transaksi?type=kunci_payroll&month=', label: 'Kunci Proses Payroll', menu: 'payroll' },
    ],
  },
  {
    label: 'Pinjaman Pegawai', icon: HandCoins,
    items: [{ href: '/hris/pinjaman', label: 'Pengajuan Pinjaman', menu: 'pinjaman' }],
  },
  {
    label: 'Management Assets', icon: Package,
    items: [
      { href: '/hris/aset', label: 'Daftar Assets', menu: 'aset' },
      { href: '/hris/transaksi?type=aset&month=', label: 'Serah / Terima Assets', menu: 'transaksi' },
    ],
  },
  {
    label: 'Roster', icon: CalendarDays,
    items: [{ href: '/hris/jadwal', label: 'Roster Pegawai', menu: 'jadwal' }],
  },
  {
    label: 'Kantin', icon: UtensilsCrossed,
    items: [
      { href: '/hris/kantin', label: 'Kunjungan Kantin', menu: 'kantin' },
      { href: '/hris/kantin?tab=kantin', label: 'Daftar Lokasi Kantin', menu: 'kantin' },
    ],
  },
  {
    label: 'Driver', icon: Car,
    items: [{ href: '/hris/uang-jalan', label: 'Uang Jalan', menu: 'uang_jalan' }],
  },
  {
    label: 'Pembelajaran', icon: GraduationCap,
    items: [
      { href: '/hris/pembelajaran', label: 'Riwayat Pembelajaran', menu: 'pembelajaran' },
      { href: '/hris/pembelajaran?tab=pantau', label: 'Pantau Pembelajaran Pegawai', menu: 'pembelajaran' },
    ],
  },
  {
    label: 'Kunjungan', icon: Store,
    items: [
      { href: '/hris/kunjungan', label: 'Pengajuan Kunjungan', menu: 'kunjungan' },
      { href: '/hris/kunjungan?tab=toko', label: 'Daftar Lokasi Kunjungan', menu: 'kunjungan' },
    ],
  },
  {
    label: 'Monitoring', icon: MonitorCheck,
    items: [
      { href: '/hris/cuti', label: 'Monitoring Saldo Cuti', menu: 'pegawai' },
      { href: '/hris/saldo-klaim', label: 'Monitoring Saldo Klaim', menu: 'transaksi' },
      { href: '/hris/transaksi?type=mainpower&month=', label: 'Monitoring Man Power', menu: 'transaksi' },
    ],
  },
  {
    label: 'Laporan', icon: BarChart3,
    items: [
      L('payroll', 'Rekap Payroll'), L('rekap_absensi', 'Laporan Absensi Pegawai'), L('lap_cuti', 'Laporan Cuti Pegawai'),
      L('lap_izin', 'Laporan Izin Pegawai'), L('lap_izin_keluar', 'Laporan Izin Keluar Kantor'), L('lap_klaim', 'Laporan Klaim Pegawai'),
      L('lap_dinas', 'Laporan Dinas Pegawai'), L('kunjungan', 'Laporan Kunjungan Pegawai'), L('lembur', 'Laporan Lembur Pegawai'),
      L('lap_sp', 'Laporan Surat Peringatan'), L('lap_status', 'Laporan Perubahan Status'), L('lap_resign', 'Laporan Pengunduran Diri'),
      L('pendapatan', 'Laporan Pendapatan Tambahan'), L('shift', 'Laporan Shift Karyawan'),
      { href: '/hris/upload?jenis=absensi', label: 'Upload Absensi', menu: 'transaksi' },
      { href: '/hris/upload?jenis=shift', label: 'Upload Shift 1 Bulan', menu: 'jadwal' },
    ],
  },
  {
    label: 'Mesin Fingerspot', icon: Fingerprint,
    items: [
      { href: '/hris/fingerspot', label: 'Monitoring Absensi Fingerspot', menu: 'fingerspot' },
      { href: '/hris/fingerspot?tab=mesin', label: 'Master Fingerspot', menu: 'fingerspot' },
    ],
  },
  {
    label: 'Approval', icon: BadgeCheck,
    items: [{ href: '/hris/transaksi?status=menunggu&month=', label: 'Persetujuan Tertunda', menu: 'transaksi' }],
  },
  {
    label: 'Master Data', icon: Building2,
    items: [
      { href: '/hris/master?tab=pengumuman', label: 'Pengumuman', menu: 'master' },
      { href: '/hris/master?tab=lookup&cat=jenis_biaya_dinas', label: 'Master Estimasi Dinas', menu: 'master' },
      { href: '/hris/master?tab=kantor', label: 'Master Kantor', menu: 'master' },
      { href: '/hris/master?tab=lookup', label: 'Master Data', menu: 'master' },
      { href: '/hris/dispensasi', label: 'Dispensasi Jam Kerja', menu: 'master' },
      { href: '/hris/jam-kerja', label: 'Master Jam Kerja', menu: 'master' },
      { href: '/hris/master?tab=libur', label: 'Master Hari Libur', menu: 'master' },
      { href: '/hris/wfo', label: 'Master WFO', menu: 'master' },
      { href: '/hris/gaji?tab=setup', label: 'Master Setup User Payroll', menu: 'payroll' },
    ],
  },
  {
    label: 'Pengaturan', icon: Settings2,
    items: [
      { href: '/hris/pengaturan?tab=payroll', label: 'Pengaturan Payroll', menu: 'pengaturan' },
      { href: '/hris/pengaturan?tab=approval', label: 'Pengaturan Approval', menu: 'pengaturan' },
      { href: '/hris/pengaturan?tab=cuti', label: 'Pengaturan Saldo Cuti', menu: 'pengaturan' },
      { href: '/hris/saldo-klaim?tab=atur', label: 'Pengaturan Saldo Klaim', menu: 'pengaturan' },
      { href: '/hris/pengaturan?tab=komponen', label: 'Komponen Gaji', menu: 'pengaturan' },
      { href: '/hris/role', label: 'Pengaturan Role Menu', adminOnly: true },
      { href: '/hris/log-aktivitas', label: 'Log Aktivitas', adminOnly: true },
      { href: '/hris/sampah', label: 'Tempat Sampah', adminOnly: true },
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
