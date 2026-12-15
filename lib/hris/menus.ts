// Menu HR yang bisa diberikan ke role (hak akses). Admin selalu punya semuanya.
export const HR_MENUS = [
  { key: 'pegawai', label: 'Pegawai', group: 'Kepegawaian', hint: 'Termasuk data gaji, saldo cuti semua pegawai' },
  { key: 'transaksi', label: 'Semua transaksi', group: 'Kepegawaian', hint: 'Melihat & memutus semua pengajuan, membuat pengajuan khusus HR' },
  { key: 'jadwal', label: 'Jadwal & roster', group: 'Kepegawaian' },
  { key: 'rekrutmen', label: 'Rekrutmen', group: 'Kepegawaian' },
  { key: 'aset', label: 'Aset', group: 'Kepegawaian' },
  { key: 'payroll', label: 'Payroll, bonus & kunci gaji', group: 'Remunerasi' },
  { key: 'pinjaman', label: 'Pinjaman', group: 'Remunerasi' },
  { key: 'kantin', label: 'Kantin', group: 'Operasional' },
  { key: 'uang_jalan', label: 'Uang jalan', group: 'Operasional' },
  { key: 'kunjungan', label: 'Kunjungan & toko', group: 'Operasional' },
  { key: 'pembelajaran', label: 'Pembelajaran', group: 'Operasional' },
  { key: 'laporan', label: 'Laporan', group: 'Organisasi' },
  { key: 'fingerspot', label: 'Mesin absensi', group: 'Organisasi' },
  { key: 'master', label: 'Data master', group: 'Organisasi' },
  { key: 'pengaturan', label: 'Pengaturan HR', group: 'Organisasi' },
] as const

export type HrMenu = (typeof HR_MENUS)[number]['key']
export const HR_MENU_KEYS = HR_MENUS.map((m) => m.key) as HrMenu[]

export function parseMenus(raw: unknown): HrMenu[] {
  let v: unknown = raw
  if (typeof raw === 'string') { try { v = JSON.parse(raw) } catch { v = [] } }
  return Array.isArray(v) ? (v.filter((m) => HR_MENU_KEYS.includes(m as HrMenu)) as HrMenu[]) : []
}
