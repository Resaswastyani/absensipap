/** Label aktivitas untuk log (dipakai di klien & server). */

export type ActivityRow = {
  action: string; entity: string | null; entity_id: number | null; method: string | null; path: string | null; detail: string | null
}

export const ACTION_LABEL: Record<string, string> = {
  login: 'Login', login_failed: 'Login gagal', logout: 'Logout', change_password: 'Ganti kata sandi', profile_update: 'Ubah profil',
  check_in: 'Check-in absensi', check_out: 'Check-out absensi',
  leave_create: 'Buat pengajuan', leave_cancel: 'Batalkan pengajuan', leave_approve: 'Setujui pengajuan', leave_reject: 'Tolak pengajuan',
  employee_create: 'Tambah karyawan', employee_update: 'Ubah karyawan', employee_delete: 'Hapus karyawan', employee_deactivate: 'Nonaktifkan karyawan', employee_salary: 'Ubah gaji karyawan',
  password_reset: 'Atur ulang kata sandi', attendance_correct: 'Koreksi absensi', attendance_export: 'Ekspor rekap absensi',
  location_create: 'Tambah lokasi', location_update: 'Ubah lokasi', location_delete: 'Hapus lokasi',
  shift_create: 'Tambah shift', shift_update: 'Ubah shift', shift_delete: 'Hapus shift',
  department_create: 'Tambah divisi', department_update: 'Ubah divisi', department_delete: 'Hapus divisi',
  hris_request_create: 'Buat pengajuan HR', hris_request_cancel: 'Batalkan pengajuan HR', hris_request_decide: 'Putuskan pengajuan',
  hris_employee_create: 'Tambah pegawai', hris_profile_update: 'Ubah data pegawai', hris_candidate_hire: 'Rekrut calon pegawai',
  hris_leave_balance_update: 'Ubah saldo cuti', hris_nip_generate: 'Buat NIP',
  hris_payroll_compute: 'Hitung payroll', hris_payroll_status: 'Ubah status payroll', hris_payroll_delete: 'Hapus payroll',
  hris_payroll_settings: 'Ubah pengaturan payroll', hris_payroll_members: 'Ubah peserta payroll',
  hris_payslip_export: 'Ekspor slip gaji (Excel)', report_print: 'Cetak laporan (PDF)', hris_payslip_print: 'Cetak slip gaji (PDF)',
  hris_role_create: 'Tambah role menu', hris_role_update: 'Ubah role menu', hris_role_delete: 'Hapus role menu',
  hris_roster_update: 'Ubah roster shift', trash_restore: 'Pulihkan dari tempat sampah', trash_purge: 'Hapus permanen',
  export: 'Ekspor / unduh data',
}

/** Nama sumber daya dari jalur API (untuk log otomatis). */
const RESOURCE: [RegExp, string][] = [
  [/^hris\/requests.*\/decide/, 'keputusan pengajuan'], [/^hris\/requests/, 'pengajuan'], [/^hris\/employees/, 'data pegawai'],
  [/^hris\/master\/([a-z_]+)/, 'master $1'], [/^hris\/payroll/, 'payroll'], [/^hris\/salaries/, 'gaji pegawai'],
  [/^hris\/leave/, 'saldo cuti'], [/^hris\/roster/, 'roster shift'], [/^hris\/roles/, 'role menu'], [/^hris\/nip/, 'NIP'],
  [/^hris\/upload/, 'unggah data'], [/^hris\/candidates|^hris\/recruit/, 'calon pegawai'], [/^hris\/loans/, 'pinjaman'],
  [/^hris\/assets/, 'aset'], [/^hris\/trainings/, 'pelatihan'], [/^hris\/claim/, 'saldo klaim'], [/^hris\/settings/, 'pengaturan'],
  [/^hris\/reports/, 'laporan'], [/^hris\/payslips/, 'slip gaji'], [/^hris\/trash/, 'tempat sampah'],
  [/^admin\/employees/, 'karyawan'], [/^admin\/attendance/, 'absensi'], [/^admin\/departments/, 'divisi'], [/^admin\/locations/, 'lokasi'],
  [/^admin\/shifts/, 'shift'], [/^attendance/, 'absensi'], [/^leave/, 'izin/cuti'], [/^auth/, 'akun'], [/^profile/, 'profil'],
]
export function resourceLabel(entity: string | null): string {
  if (!entity) return 'data'
  if (ENTITY[entity]) return ENTITY[entity]
  for (const [re, l] of RESOURCE) { const m = entity.match(re); if (m) return l.replace('$1', (m[1] ?? '').replace(/_/g, ' ')) }
  return entity.replace(/^(hris|admin)\//, '').replace(/[/_-]+/g, ' ')
}

/** Nama Indonesia untuk entitas master HRIS. */
const ENTITY: Record<string, string> = {lookups: "data master", branches: "kantor", holidays: "hari libur", leave_policies: "kebijakan cuti", approval_rules: "aturan approval", announcements: "pengumuman", salary_components: "komponen gaji", assets: "aset", candidates: "kandidat", adjustments: "pendapatan/potongan tambahan", bonuses: "bonus", canteens: "kantin", canteen_meals: "makan kantin", travel_allowances: "uang jalan", stores: "toko / outlet", store_visits: "kunjungan", trainings: "pembelajaran", claim_quotas: "saldo klaim", dispensations: "dispensasi jam kerja", wfo: "jadwal WFO", shifts: "jam kerja", devices: "mesin absensi", employee: "pegawai", payroll: "payroll", role: "role menu", loans: "pinjaman", loan: "pinjaman"}
const ent = (k: string) => ENTITY[k] ?? k.replace(/_/g, ' ')

const VERB: Record<string, string> = { api_post: 'Tambah/kirim', api_put: 'Ubah', api_patch: 'Ubah', api_delete: 'Hapus' }

export function activityTitle(r: ActivityRow): string {
  if (ACTION_LABEL[r.action]) {
    if (r.action === 'export') {
      try { const d = r.detail ? JSON.parse(r.detail) : null; if (d?.type) return `Ekspor ${String(d.type).replace(/_/g, ' ')}${d.format ? ` (${String(d.format).toUpperCase()})` : ''}` } catch { /* abaikan */ }
      return `Ekspor ${resourceLabel(r.entity)}`
    }
    return ACTION_LABEL[r.action]
  }
  if (VERB[r.action]) return `${VERB[r.action]} ${resourceLabel(r.entity)}`
  if (/^hris_.+_delete$/.test(r.action)) return `Hapus ${ent(r.action.slice(5, -7))}`
  if (/^hris_.+_(create|update)$/.test(r.action)) return `${r.action.endsWith('create') ? 'Tambah' : 'Ubah'} ${ent(r.action.slice(5).replace(/_(create|update)$/, ''))}`
  return r.action.replace(/_/g, ' ')
}

/** Kategori untuk filter. */
export function activityCategory(r: ActivityRow): string {
  const a = r.action
  if (a === 'login' || a === 'logout' || a === 'login_failed' || a === 'change_password' || a === 'password_reset') return 'Akun & login'
  if (a === 'check_in' || a === 'check_out' || a.startsWith('attendance')) return 'Absensi'
  if (a === 'export' || a.includes('export') || a.includes('print')) return 'Ekspor & cetak'
  if (a.startsWith('trash_')) return 'Tempat sampah'
  if (a.endsWith('_delete') || a === 'api_delete' || a.endsWith('_deactivate')) return 'Hapus'
  if (a.endsWith('_create') || a === 'api_post') return 'Tambah / kirim'
  if (a.includes('decide') || a.includes('approve') || a.includes('reject')) return 'Persetujuan'
  return 'Ubah'
}

export const DEVICE_TYPE_LABEL: Record<string, string> = { mobile: 'HP', tablet: 'Tablet', desktop: 'Komputer', bot: 'Bot', unknown: 'Tidak diketahui' }
