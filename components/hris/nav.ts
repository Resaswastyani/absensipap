import {
  ArrowLeftRight, BadgeCheck, Banknote, BarChart3, BookOpen, Boxes, Building2, Calculator, CalendarCheck2, CalendarClock, CalendarDays,
  CalendarOff, CalendarRange, Car, ChartLine, ClipboardList, Clock, Coins, DoorOpen, FileCheck2, FileClock, FilePenLine, FilePlus2,
  FileSpreadsheet, FileUp, Fingerprint, Gift, HandCoins, HardDrive, History, Hourglass, House, IdCard, Inbox, Landmark, Layers, Lock,
  LogOut, MapPin, MapPinned, Megaphone, Package, Palmtree, Percent, Plane, Receipt, ReceiptText, Repeat, Settings2, ShieldCheck,
  SlidersHorizontal, Stethoscope, Store, Tags, Timer, TimerReset, Trash2, TrendingDown, TrendingUp, TriangleAlert, Upload, UserCheck,
  UserPlus, UserRound, Users, UserSearch, UsersRound, UtensilsCrossed, Wallet, Workflow,
} from 'lucide-react'
import type { HrMenu } from '@/lib/hris/menus'

type Icon = typeof House
/** menu: hak akses HR yang dibutuhkan; adminOnly: hanya administrator. Tanpa keduanya: semua pegawai. */
export type HrisNavItem = { href: string; label: string; icon?: Icon; exact?: boolean; badge?: 'inbox'; menu?: HrMenu; adminOnly?: boolean }
export type HrisSection = { label?: string; items: HrisNavItem[] }
/** Modul PAP People: satu ikon di rel kiri, isinya tampil di panel menu per bagian. */
export type HrisModule = { key: string; label: string; short: string; icon: Icon; description: string; sections: HrisSection[] }

const T = (type: string, label: string, icon: Icon): HrisNavItem => ({ href: `/hris/transaksi?type=${type}`, label, icon, menu: 'transaksi' })
const L = (r: string, label: string, icon: Icon): HrisNavItem => ({ href: `/hris/laporan?r=${r}`, label, icon, menu: 'laporan' })

export const HRIS_MODULES: HrisModule[] = [
  {
    key: 'saya', label: 'Ruang saya', short: 'Saya', icon: House, description: 'Pengajuan, cuti, dan slip gaji Anda',
    sections: [{
      items: [
        { href: '/hris', label: 'Beranda', icon: House, exact: true },
        { href: '/hris/pengajuan', label: 'Pengajuan saya', icon: ClipboardList },
        { href: '/hris/persetujuan', label: 'Perlu persetujuan', icon: Inbox, badge: 'inbox' },
        { href: '/hris/cuti', label: 'Saldo cuti', icon: Palmtree },
        { href: '/hris/slip-gaji', label: 'Slip gaji', icon: ReceiptText },
        { href: '/hris/profil', label: 'Profil saya', icon: UserRound },
      ],
    }],
  },
  {
    key: 'pegawai', label: 'Pegawai', short: 'Pegawai', icon: Users, description: 'Data, rekrutmen, pengembangan, dan aset',
    sections: [
      {
        label: 'Data pegawai',
        items: [
          { href: '/hris/pegawai', label: 'Direktori pegawai', icon: UsersRound, menu: 'pegawai' },
          { href: '/hris/pegawai/baru', label: 'Tambah pegawai', icon: UserPlus, menu: 'pegawai' },
          T('perubahan_data', 'Perubahan data', FilePenLine),
          { href: '/hris/nip', label: 'Nomor induk (NIP)', icon: IdCard, menu: 'pegawai' },
          { href: '/hris/upload?jenis=pegawai', label: 'Impor data pegawai', icon: FileUp, menu: 'pegawai' },
        ],
      },
      {
        label: 'Rekrutmen',
        items: [
          { href: '/hris/rekrutmen', label: 'Kandidat', icon: UserSearch, menu: 'rekrutmen' },
          { href: '/hris/rekrutmen?stage=interview', label: 'Jadwal wawancara', icon: CalendarCheck2, menu: 'rekrutmen' },
          T('ptk', 'Permintaan tenaga kerja', FilePlus2),
          { href: '/hris/transaksi?type=ptk&status=disetujui&month=', label: 'PTK disetujui', icon: FileCheck2, menu: 'transaksi' },
        ],
      },
      {
        label: 'Pengembangan & aset',
        items: [
          { href: '/hris/pembelajaran', label: 'Pembelajaran', icon: BookOpen, menu: 'pembelajaran' },
          { href: '/hris/pembelajaran?tab=pantau', label: 'Pantau pembelajaran', icon: ChartLine, menu: 'pembelajaran' },
          { href: '/hris/aset', label: 'Inventaris aset', icon: Package, menu: 'aset' },
          { href: '/hris/transaksi?type=aset&month=', label: 'Serah terima aset', icon: ArrowLeftRight, menu: 'transaksi' },
        ],
      },
    ],
  },
  {
    key: 'kehadiran', label: 'Kehadiran', short: 'Hadir', icon: CalendarClock, description: 'Jadwal kerja, mesin absen, dan lapangan',
    sections: [
      {
        label: 'Jadwal kerja',
        items: [
          { href: '/hris/jadwal', label: 'Roster pegawai', icon: CalendarDays, menu: 'jadwal' },
          { href: '/hris/jam-kerja', label: 'Jam kerja', icon: Clock, menu: 'master' },
          { href: '/hris/dispensasi', label: 'Dispensasi jam kerja', icon: TimerReset, menu: 'master' },
          { href: '/hris/wfo', label: 'Aturan WFO', icon: Building2, menu: 'master' },
          { href: '/hris/master?tab=libur', label: 'Hari libur', icon: CalendarOff, menu: 'master' },
        ],
      },
      {
        label: 'Mesin & lapangan',
        items: [
          { href: '/hris/fingerspot', label: 'Log Fingerspot', icon: Fingerprint, menu: 'fingerspot' },
          { href: '/hris/fingerspot?tab=mesin', label: 'Daftar mesin', icon: HardDrive, menu: 'fingerspot' },
          { href: '/hris/kunjungan', label: 'Kunjungan', icon: MapPinned, menu: 'kunjungan' },
          { href: '/hris/kunjungan?tab=toko', label: 'Lokasi kunjungan', icon: Store, menu: 'kunjungan' },
          { href: '/hris/kantin', label: 'Kantin', icon: UtensilsCrossed, menu: 'kantin' },
          { href: '/hris/kantin?tab=kantin', label: 'Lokasi kantin', icon: MapPin, menu: 'kantin' },
        ],
      },
      {
        label: 'Impor',
        items: [
          { href: '/hris/upload?jenis=absensi', label: 'Impor absensi', icon: Upload, menu: 'transaksi' },
          { href: '/hris/upload?jenis=shift', label: 'Impor shift bulanan', icon: FileSpreadsheet, menu: 'jadwal' },
        ],
      },
    ],
  },
  {
    key: 'pengajuan', label: 'Pengajuan HR', short: 'Ajuan', icon: ClipboardList, description: 'Semua pengajuan pegawai dan persetujuannya',
    sections: [
      {
        items: [
          { href: '/hris/transaksi', label: 'Semua pengajuan', icon: Layers, menu: 'transaksi' },
          { href: '/hris/transaksi?status=menunggu&month=', label: 'Menunggu persetujuan', icon: Hourglass, menu: 'transaksi' },
        ],
      },
      {
        label: 'Waktu & kehadiran',
        items: [
          T('koreksi_absensi', 'Koreksi absensi', Fingerprint), T('cuti', 'Cuti', Palmtree), T('izin', 'Izin / sakit', Stethoscope),
          T('izin_keluar', 'Keluar kantor', DoorOpen), T('lembur', 'Lembur', Timer), T('sp_lembur', 'Surat perintah lembur', FileClock),
          T('shift', 'Tukar shift', Repeat), T('roster', 'Roster', CalendarRange),
        ],
      },
      { label: 'Biaya & dinas', items: [T('klaim', 'Klaim / reimburse', Receipt), T('estimasi_dinas', 'Estimasi dinas', Calculator), T('dinas', 'Perjalanan dinas', Plane)] },
      {
        label: 'Kepegawaian',
        items: [
          T('sp', 'Surat peringatan', TriangleAlert), T('perubahan_status', 'Perubahan status', BadgeCheck),
          T('resign', 'Pengunduran diri', LogOut), T('mainpower', 'Man power', UsersRound),
        ],
      },
      {
        label: 'Pantauan & impor',
        items: [
          { href: '/hris/cuti', label: 'Saldo cuti pegawai', icon: Palmtree, menu: 'pegawai' },
          { href: '/hris/saldo-klaim', label: 'Saldo klaim pegawai', icon: Coins, menu: 'transaksi' },
          { href: '/hris/transaksi?type=mainpower&month=', label: 'Pantau man power', icon: ChartLine, menu: 'transaksi' },
          { href: '/hris/upload?jenis=lembur', label: 'Impor SPL', icon: Upload, menu: 'transaksi' },
          { href: '/hris/upload?jenis=shift', label: 'Impor pengajuan shift', icon: FileSpreadsheet, menu: 'jadwal' },
        ],
      },
    ],
  },
  {
    key: 'gaji', label: 'Penggajian', short: 'Gaji', icon: Wallet, description: 'Payroll, pajak, BPJS, dan pinjaman',
    sections: [
      {
        label: 'Payroll',
        items: [
          { href: '/hris/payroll', label: 'Proses payroll', icon: Calculator, menu: 'payroll' },
          { href: '/hris/gaji', label: 'Gaji pegawai', icon: Banknote, menu: 'payroll' },
          { href: '/hris/payroll?tab=tambahan&jenis=pendapatan', label: 'Pendapatan tambahan', icon: TrendingUp, menu: 'payroll' },
          { href: '/hris/payroll?tab=tambahan&jenis=potongan', label: 'Potongan tambahan', icon: TrendingDown, menu: 'payroll' },
          { href: '/hris/payroll?kind=thr', label: 'THR', icon: Gift, menu: 'payroll' },
          { href: '/hris/bonus', label: 'Bonus', icon: Coins, menu: 'payroll' },
          { href: '/hris/transaksi?type=kunci_payroll&month=', label: 'Penguncian payroll', icon: Lock, menu: 'payroll' },
        ],
      },
      {
        label: 'Pajak & BPJS',
        items: [
          { href: '/hris/laporan?r=pph21', label: 'PPh 21', icon: Landmark, menu: 'payroll' },
          { href: '/hris/laporan?r=bpjs', label: 'BPJS', icon: ShieldCheck, menu: 'payroll' },
        ],
      },
      {
        label: 'Lainnya',
        items: [
          { href: '/hris/pinjaman', label: 'Pinjaman pegawai', icon: HandCoins, menu: 'pinjaman' },
          { href: '/hris/uang-jalan', label: 'Uang jalan driver', icon: Car, menu: 'uang_jalan' },
          { href: '/hris/gaji?tab=setup', label: 'Peserta payroll', icon: UserCheck, menu: 'payroll' },
        ],
      },
    ],
  },
  {
    key: 'laporan', label: 'Laporan', short: 'Laporan', icon: BarChart3, description: 'Rekap siap unduh Excel & PDF',
    sections: [
      {
        label: 'Kehadiran',
        items: [
          L('absensi_harian', 'Absensi harian', CalendarCheck2), L('rekap_absensi', 'Rekap absensi', BarChart3), L('shift', 'Shift pegawai', Repeat),
          L('lembur', 'Lembur', Timer), L('kunjungan', 'Kunjungan', MapPinned),
        ],
      },
      {
        label: 'Pengajuan',
        items: [
          L('lap_cuti', 'Cuti', Palmtree), L('lap_izin', 'Izin', Stethoscope), L('lap_izin_keluar', 'Keluar kantor', DoorOpen),
          L('lap_klaim', 'Klaim', Receipt), L('lap_dinas', 'Dinas', Plane),
        ],
      },
      { label: 'Kepegawaian', items: [L('lap_sp', 'Surat peringatan', TriangleAlert), L('lap_status', 'Perubahan status', BadgeCheck), L('lap_resign', 'Pengunduran diri', LogOut)] },
      { label: 'Keuangan', items: [L('payroll', 'Rekap payroll', Wallet), L('pendapatan', 'Pendapatan & potongan', Percent)] },
    ],
  },
  {
    key: 'atur', label: 'Pengaturan', short: 'Atur', icon: Settings2, description: 'Data induk, aturan, dan sistem',
    sections: [
      {
        label: 'Data induk',
        items: [
          { href: '/hris/master?tab=pengumuman', label: 'Pengumuman', icon: Megaphone, menu: 'master' },
          { href: '/hris/master?tab=kantor', label: 'Kantor & cabang', icon: Building2, menu: 'master' },
          { href: '/hris/master?tab=lookup', label: 'Jabatan, level & status', icon: Tags, menu: 'master' },
          { href: '/hris/master?tab=lookup&cat=jenis_biaya_dinas', label: 'Jenis biaya dinas', icon: Boxes, menu: 'master' },
        ],
      },
      {
        label: 'Aturan',
        items: [
          { href: '/hris/pengaturan?tab=approval', label: 'Alur persetujuan', icon: Workflow, menu: 'pengaturan' },
          { href: '/hris/pengaturan?tab=cuti', label: 'Jatah cuti', icon: Palmtree, menu: 'pengaturan' },
          { href: '/hris/saldo-klaim?tab=atur', label: 'Jatah klaim', icon: Coins, menu: 'pengaturan' },
          { href: '/hris/pengaturan?tab=payroll', label: 'Parameter payroll', icon: SlidersHorizontal, menu: 'pengaturan' },
          { href: '/hris/pengaturan?tab=komponen', label: 'Komponen gaji', icon: Layers, menu: 'pengaturan' },
        ],
      },
      {
        label: 'Sistem',
        items: [
          { href: '/hris/role', label: 'Hak akses menu', icon: ShieldCheck, adminOnly: true },
          { href: '/hris/log-aktivitas', label: 'Log aktivitas', icon: History, adminOnly: true },
          { href: '/hris/sampah', label: 'Tempat sampah', icon: Trash2, adminOnly: true },
        ],
      },
    ],
  },
]

export const HRIS_MOBILE: HrisNavItem[] = [
  { href: '/hris', label: 'Beranda', icon: House, exact: true },
  { href: '/hris/pengajuan', label: 'Pengajuan', icon: ClipboardList },
  { href: '/hris/persetujuan', label: 'Setujui', icon: Inbox, badge: 'inbox' },
  { href: '/hris/slip-gaji', label: 'Slip', icon: ReceiptText },
]
