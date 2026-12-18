import {
  BarChart3, CalendarClock, ClipboardList, House, Inbox, Palmtree, ReceiptText, Settings2, Users, Wallet,
} from 'lucide-react'
import type { HrMenu } from '@/lib/hris/menus'

/** menu: hak akses HR yang dibutuhkan; adminOnly: hanya administrator. Tanpa keduanya: semua pegawai. */
export type HrisNavItem = { href: string; label: string; icon?: typeof House; exact?: boolean; badge?: 'inbox'; menu?: HrMenu; adminOnly?: boolean }
export type HrisSection = { label?: string; items: HrisNavItem[] }
/** Modul PAP People: satu ikon di rel kiri, isinya tampil di panel menu per bagian. */
export type HrisModule = { key: string; label: string; short: string; icon: typeof House; description: string; sections: HrisSection[] }

const T = (type: string, label: string): HrisNavItem => ({ href: `/hris/transaksi?type=${type}`, label, menu: 'transaksi' })
const L = (r: string, label: string): HrisNavItem => ({ href: `/hris/laporan?r=${r}`, label, menu: 'laporan' })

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
        { href: '/hris/profil', label: 'Profil saya', icon: Users },
      ],
    }],
  },
  {
    key: 'pegawai', label: 'Pegawai', short: 'Pegawai', icon: Users, description: 'Data, rekrutmen, pengembangan, dan aset',
    sections: [
      {
        label: 'Data pegawai',
        items: [
          { href: '/hris/pegawai', label: 'Direktori pegawai', menu: 'pegawai' },
          { href: '/hris/pegawai/baru', label: 'Tambah pegawai', menu: 'pegawai' },
          T('perubahan_data', 'Perubahan data'),
          { href: '/hris/nip', label: 'Nomor induk (NIP)', menu: 'pegawai' },
          { href: '/hris/upload?jenis=pegawai', label: 'Impor data pegawai', menu: 'pegawai' },
        ],
      },
      {
        label: 'Rekrutmen',
        items: [
          { href: '/hris/rekrutmen', label: 'Kandidat', menu: 'rekrutmen' },
          { href: '/hris/rekrutmen?stage=interview', label: 'Jadwal wawancara', menu: 'rekrutmen' },
          T('ptk', 'Permintaan tenaga kerja'),
          { href: '/hris/transaksi?type=ptk&status=disetujui&month=', label: 'PTK disetujui', menu: 'transaksi' },
        ],
      },
      {
        label: 'Pengembangan & aset',
        items: [
          { href: '/hris/pembelajaran', label: 'Pembelajaran', menu: 'pembelajaran' },
          { href: '/hris/pembelajaran?tab=pantau', label: 'Pantau pembelajaran', menu: 'pembelajaran' },
          { href: '/hris/aset', label: 'Inventaris aset', menu: 'aset' },
          { href: '/hris/transaksi?type=aset&month=', label: 'Serah terima aset', menu: 'transaksi' },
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
          { href: '/hris/jadwal', label: 'Roster pegawai', menu: 'jadwal' },
          { href: '/hris/jam-kerja', label: 'Jam kerja', menu: 'master' },
          { href: '/hris/dispensasi', label: 'Dispensasi jam kerja', menu: 'master' },
          { href: '/hris/wfo', label: 'Aturan WFO', menu: 'master' },
          { href: '/hris/master?tab=libur', label: 'Hari libur', menu: 'master' },
        ],
      },
      {
        label: 'Mesin & lapangan',
        items: [
          { href: '/hris/fingerspot', label: 'Log Fingerspot', menu: 'fingerspot' },
          { href: '/hris/fingerspot?tab=mesin', label: 'Daftar mesin', menu: 'fingerspot' },
          { href: '/hris/kunjungan', label: 'Kunjungan', menu: 'kunjungan' },
          { href: '/hris/kunjungan?tab=toko', label: 'Lokasi kunjungan', menu: 'kunjungan' },
          { href: '/hris/kantin', label: 'Kantin', menu: 'kantin' },
          { href: '/hris/kantin?tab=kantin', label: 'Lokasi kantin', menu: 'kantin' },
        ],
      },
      {
        label: 'Impor',
        items: [
          { href: '/hris/upload?jenis=absensi', label: 'Impor absensi', menu: 'transaksi' },
          { href: '/hris/upload?jenis=shift', label: 'Impor shift bulanan', menu: 'jadwal' },
        ],
      },
    ],
  },
  {
    key: 'pengajuan', label: 'Pengajuan HR', short: 'Ajuan', icon: ClipboardList, description: 'Semua pengajuan pegawai dan persetujuannya',
    sections: [
      {
        items: [
          { href: '/hris/transaksi', label: 'Semua pengajuan', menu: 'transaksi' },
          { href: '/hris/transaksi?status=menunggu&month=', label: 'Menunggu persetujuan', menu: 'transaksi' },
        ],
      },
      {
        label: 'Waktu & kehadiran',
        items: [
          T('koreksi_absensi', 'Koreksi absensi'), T('cuti', 'Cuti'), T('izin', 'Izin / sakit'), T('izin_keluar', 'Keluar kantor'),
          T('lembur', 'Lembur'), T('sp_lembur', 'Surat perintah lembur'), T('shift', 'Tukar shift'), T('roster', 'Roster'),
        ],
      },
      { label: 'Biaya & dinas', items: [T('klaim', 'Klaim / reimburse'), T('estimasi_dinas', 'Estimasi dinas'), T('dinas', 'Perjalanan dinas')] },
      {
        label: 'Kepegawaian',
        items: [T('sp', 'Surat peringatan'), T('perubahan_status', 'Perubahan status'), T('resign', 'Pengunduran diri'), T('mainpower', 'Man power')],
      },
      {
        label: 'Pantauan & impor',
        items: [
          { href: '/hris/cuti', label: 'Saldo cuti pegawai', menu: 'pegawai' },
          { href: '/hris/saldo-klaim', label: 'Saldo klaim pegawai', menu: 'transaksi' },
          { href: '/hris/transaksi?type=mainpower&month=', label: 'Pantau man power', menu: 'transaksi' },
          { href: '/hris/upload?jenis=lembur', label: 'Impor SPL', menu: 'transaksi' },
          { href: '/hris/upload?jenis=shift', label: 'Impor pengajuan shift', menu: 'jadwal' },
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
          { href: '/hris/payroll', label: 'Proses payroll', menu: 'payroll' },
          { href: '/hris/gaji', label: 'Gaji pegawai', menu: 'payroll' },
          { href: '/hris/payroll?tab=tambahan&jenis=pendapatan', label: 'Pendapatan tambahan', menu: 'payroll' },
          { href: '/hris/payroll?tab=tambahan&jenis=potongan', label: 'Potongan tambahan', menu: 'payroll' },
          { href: '/hris/payroll?kind=thr', label: 'THR', menu: 'payroll' },
          { href: '/hris/bonus', label: 'Bonus', menu: 'payroll' },
          { href: '/hris/transaksi?type=kunci_payroll&month=', label: 'Penguncian payroll', menu: 'payroll' },
        ],
      },
      {
        label: 'Pajak & BPJS',
        items: [
          { href: '/hris/laporan?r=pph21', label: 'PPh 21', menu: 'payroll' },
          { href: '/hris/laporan?r=bpjs', label: 'BPJS', menu: 'payroll' },
        ],
      },
      {
        label: 'Lainnya',
        items: [
          { href: '/hris/pinjaman', label: 'Pinjaman pegawai', menu: 'pinjaman' },
          { href: '/hris/uang-jalan', label: 'Uang jalan driver', menu: 'uang_jalan' },
          { href: '/hris/gaji?tab=setup', label: 'Peserta payroll', menu: 'payroll' },
        ],
      },
    ],
  },
  {
    key: 'laporan', label: 'Laporan', short: 'Laporan', icon: BarChart3, description: 'Rekap siap unduh Excel & PDF',
    sections: [
      { label: 'Kehadiran', items: [L('absensi_harian', 'Absensi harian'), L('rekap_absensi', 'Rekap absensi'), L('shift', 'Shift pegawai'), L('lembur', 'Lembur'), L('kunjungan', 'Kunjungan')] },
      { label: 'Pengajuan', items: [L('lap_cuti', 'Cuti'), L('lap_izin', 'Izin'), L('lap_izin_keluar', 'Keluar kantor'), L('lap_klaim', 'Klaim'), L('lap_dinas', 'Dinas')] },
      { label: 'Kepegawaian', items: [L('lap_sp', 'Surat peringatan'), L('lap_status', 'Perubahan status'), L('lap_resign', 'Pengunduran diri')] },
      { label: 'Keuangan', items: [L('payroll', 'Rekap payroll'), L('pendapatan', 'Pendapatan & potongan')] },
    ],
  },
  {
    key: 'atur', label: 'Pengaturan', short: 'Atur', icon: Settings2, description: 'Data induk, aturan, dan sistem',
    sections: [
      {
        label: 'Data induk',
        items: [
          { href: '/hris/master?tab=pengumuman', label: 'Pengumuman', menu: 'master' },
          { href: '/hris/master?tab=kantor', label: 'Kantor & cabang', menu: 'master' },
          { href: '/hris/master?tab=lookup', label: 'Jabatan, level & status', menu: 'master' },
          { href: '/hris/master?tab=lookup&cat=jenis_biaya_dinas', label: 'Jenis biaya dinas', menu: 'master' },
        ],
      },
      {
        label: 'Aturan',
        items: [
          { href: '/hris/pengaturan?tab=approval', label: 'Alur persetujuan', menu: 'pengaturan' },
          { href: '/hris/pengaturan?tab=cuti', label: 'Jatah cuti', menu: 'pengaturan' },
          { href: '/hris/saldo-klaim?tab=atur', label: 'Jatah klaim', menu: 'pengaturan' },
          { href: '/hris/pengaturan?tab=payroll', label: 'Parameter payroll', menu: 'pengaturan' },
          { href: '/hris/pengaturan?tab=komponen', label: 'Komponen gaji', menu: 'pengaturan' },
        ],
      },
      {
        label: 'Sistem',
        items: [
          { href: '/hris/role', label: 'Hak akses menu', adminOnly: true },
          { href: '/hris/log-aktivitas', label: 'Log aktivitas', adminOnly: true },
          { href: '/hris/sampah', label: 'Tempat sampah', adminOnly: true },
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
