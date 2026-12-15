import 'server-only'
import { z } from 'zod'
import type { HrMenu } from '@/lib/hris/menus'
import { REQUEST_TYPE_MAP } from '@/lib/hris/types'

const str = (max: number) => z.string().trim().max(max)
const optStr = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null))
const optId = z.coerce.number().int().positive().optional().nullable().catch(null).transform((v) => v ?? null)
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal('')).transform((v) => (v ? v : null))
const flag = z.union([z.boolean(), z.number(), z.string()]).optional().transform((v) => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0))
const num = (min: number, max: number) => z.coerce.number().min(min).max(max)

export type MasterEntity = {
  table: string
  label: string
  schema: z.ZodType<Record<string, unknown>>
  list: string
  order: string
  filters?: Record<string, string> // query param → kolom
  ownerColumn?: string // diisi user.id saat create
  menu: HrMenu // menu HR yang boleh mengelola
  readMenus?: HrMenu[] // menu lain yang boleh membaca
}

export const MASTER: Record<string, MasterEntity> = {
  lookups: {
    table: 'hr_lookups', label: 'Data master', menu: 'master', readMenus: ['pegawai', 'aset', 'rekrutmen'],
    schema: z.object({
      category: str(40).min(1), code: optStr(40), name: str(150).min(1, 'Nama wajib diisi.'),
      parent_id: optId, sort: num(0, 9999).default(0), is_active: flag.default(1),
    }),
    list: 'SELECT id, category, code, name, parent_id, sort, is_active FROM hr_lookups',
    order: 'category, sort, name',
    filters: { category: 'category' },
  },
  branches: {
    table: 'hr_branches', label: 'Kantor', menu: 'master',
    schema: z.object({
      code: str(30).min(1, 'Kode wajib diisi.'), name: str(150).min(1, 'Nama wajib diisi.'), parent_id: optId,
      address: optStr(255), phone: optStr(40), email: optStr(150), office_location_id: optId, is_active: flag.default(1),
    }),
    list: `SELECT b.id, b.code, b.name, b.parent_id, p.name AS parent_name, b.address, b.phone, b.email, b.office_location_id,
             l.name AS location_name, b.is_active, (SELECT COUNT(*) FROM employee_profiles e WHERE e.branch_id = b.id) AS employees
             FROM hr_branches b LEFT JOIN hr_branches p ON p.id = b.parent_id LEFT JOIN office_locations l ON l.id = b.office_location_id`,
    order: 'b.code',
  },
  holidays: {
    table: 'holidays', label: 'Hari libur', menu: 'master',
    schema: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'), name: str(150).min(1, 'Keterangan wajib diisi.'), cuts_leave: flag.default(0) }),
    list: 'SELECT id, date, name, cuts_leave FROM holidays',
    order: 'date',
    filters: { year: 'YEAR(date)' },
  },
  leave_policies: {
    table: 'leave_policies', label: 'Kebijakan cuti', menu: 'pengaturan',
    schema: z.object({
      branch_id: optId, level_id: optId, years_from: num(0, 99).default(0), years_to: num(0, 99).default(99),
      quota: num(0, 365), note: optStr(120),
    }),
    list: `SELECT p.id, p.branch_id, b.name AS branch_name, p.level_id, l.name AS level_name, p.years_from, p.years_to, p.quota, p.note
             FROM leave_policies p LEFT JOIN hr_branches b ON b.id = p.branch_id LEFT JOIN hr_lookups l ON l.id = p.level_id`,
    order: 'p.years_from, p.id',
  },
  approval_rules: {
    table: 'hr_approval_rules', label: 'Aturan approval', menu: 'pengaturan',
    schema: z.object({
      request_type: str(40).refine((v) => v === '*' || Boolean(REQUEST_TYPE_MAP[v]), 'Jenis pengajuan tidak valid.'),
      step: num(1, 5), approver_kind: z.enum(['atasan', 'atasan2', 'user', 'admin']), approver_user_id: optId,
      branch_id: optId, department_id: optId, note: optStr(120),
    }).refine((v) => v.approver_kind !== 'user' || v.approver_user_id, { message: 'Pilih pegawai penyetuju.' }),
    list: `SELECT r.id, r.request_type, r.step, r.approver_kind, r.approver_user_id, u.name AS approver_name, r.branch_id, b.name AS branch_name,
             r.department_id, d.name AS department_name, r.note
             FROM hr_approval_rules r LEFT JOIN users u ON u.id = r.approver_user_id LEFT JOIN hr_branches b ON b.id = r.branch_id
             LEFT JOIN departments d ON d.id = r.department_id`,
    order: "(r.request_type = '*') DESC, r.request_type, r.step",
  },
  announcements: {
    table: 'announcements', label: 'Pengumuman', menu: 'master',
    schema: z.object({ title: str(160).min(1, 'Judul wajib diisi.'), body: str(5000).min(1, 'Isi wajib diisi.'), pinned: flag.default(0), publish_from: optDate, publish_to: optDate }),
    list: 'SELECT a.id, a.title, a.body, a.pinned, a.publish_from, a.publish_to, a.created_at, u.name AS author FROM announcements a LEFT JOIN users u ON u.id = a.created_by',
    order: 'a.pinned DESC, a.created_at DESC',
    ownerColumn: 'created_by',
  },
  salary_components: {
    table: 'salary_components', label: 'Komponen gaji', menu: 'pengaturan', readMenus: ['pegawai', 'payroll'],
    schema: z.object({ code: str(30).min(1).transform((v) => v.toUpperCase().replace(/\s+/g, '_')), name: str(100).min(1), kind: z.enum(['pendapatan', 'potongan']), taxable: flag.default(1), is_active: flag.default(1), sort: num(0, 999).default(0) }),
    list: 'SELECT id, code, name, kind, taxable, is_active, sort FROM salary_components',
    order: 'kind, sort, name',
  },
  assets: {
    table: 'assets', label: 'Aset', menu: 'aset',
    schema: z.object({
      code: str(40).min(1, 'Kode aset wajib diisi.'), name: str(150).min(1, 'Nama aset wajib diisi.'), category_id: optId, serial_no: optStr(80),
      purchase_date: optDate, value: z.coerce.number().min(0).max(1e13).optional().nullable().catch(null),
      condition_status: z.enum(['baik', 'perlu_perbaikan', 'rusak', 'hilang']).default('baik'), holder_id: optId, branch_id: optId, note: optStr(255),
    }),
    list: `SELECT a.id, a.code, a.name, a.category_id, c.name AS category, a.serial_no, a.purchase_date, a.value, a.condition_status,
             a.holder_id, u.name AS holder_name, a.branch_id, b.name AS branch_name, a.note
             FROM assets a LEFT JOIN hr_lookups c ON c.id = a.category_id LEFT JOIN users u ON u.id = a.holder_id LEFT JOIN hr_branches b ON b.id = a.branch_id`,
    order: 'a.code',
    filters: { holder: 'a.holder_id' },
  },
  candidates: {
    table: 'candidates', label: 'Kandidat', menu: 'rekrutmen',
    schema: z.object({
      name: str(120).min(1, 'Nama wajib diisi.'), email: optStr(150), phone: optStr(40), position: optStr(120), source: optStr(60),
      stage: z.enum(['baru', 'seleksi', 'interview', 'tawaran', 'diterima', 'ditolak']).default('baru'),
      score: z.coerce.number().int().min(0).max(100).optional().nullable().catch(null), notes: optStr(4000), requisition_id: optId,
    }),
    list: `SELECT c.id, c.name, c.email, c.phone, c.position, c.source, c.stage, c.score, c.notes, c.requisition_id, r.request_no AS requisition_no,
             c.hired_user_id, c.created_at, c.updated_at FROM candidates c LEFT JOIN hr_requests r ON r.id = c.requisition_id`,
    order: 'c.updated_at DESC',
    filters: { stage: 'c.stage' },
  },
  adjustments: {
    table: 'payroll_adjustments', label: 'Pendapatan/potongan tambahan', menu: 'payroll',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), period: z.string().regex(/^\d{4}-\d{2}$/, 'Periode tidak valid.'),
      kind: z.enum(['pendapatan', 'potongan']), name: str(120).min(1, 'Nama wajib diisi.'), amount: z.coerce.number().min(1).max(1e12), taxable: flag.default(1),
    }),
    list: 'SELECT a.id, a.user_id, u.name AS user_name, u.nik, a.period, a.kind, a.name, a.amount, a.taxable FROM payroll_adjustments a JOIN users u ON u.id = a.user_id',
    order: 'u.name, a.id',
    filters: { period: 'a.period', kind: 'a.kind' },
  },
  bonuses: {
    table: 'payroll_bonuses', label: 'Bonus', menu: 'payroll',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Periode tidak valid.'),
      amount: z.coerce.number().min(1, 'Nominal wajib diisi.').max(1e12), note: optStr(160),
    }),
    list: `SELECT b.id, b.user_id, u.name AS user_name, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, d.name AS department,
             b.period, b.amount, b.note FROM payroll_bonuses b JOIN users u ON u.id = b.user_id LEFT JOIN departments d ON d.id = u.department_id
             LEFT JOIN employee_profiles p ON p.user_id = u.id`,
    order: 'u.name',
    filters: { period: 'b.period' },
  },
  canteens: {
    table: 'canteens', label: 'Kantin', menu: 'kantin',
    schema: z.object({ name: str(120).min(1, 'Nama wajib diisi.'), location: optStr(160), price: z.coerce.number().min(0).max(1e12).default(0), is_active: flag.default(1) }),
    list: 'SELECT c.id, c.name, c.location, c.price, c.is_active, (SELECT COUNT(*) FROM canteen_meals m WHERE m.canteen_id = c.id) AS meals FROM canteens c',
    order: 'c.is_active DESC, c.name',
  },
  canteen_meals: {
    table: 'canteen_meals', label: 'Makan kantin', menu: 'kantin',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), canteen_id: optId, date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'),
      qty: num(1, 20).default(1), amount: z.coerce.number().min(0).max(1e12).default(0), note: optStr(160),
    }),
    list: `SELECT m.id, m.user_id, u.name AS user_name, u.nik, m.canteen_id, c.name AS canteen_name, m.date, m.qty, m.amount, m.note
             FROM canteen_meals m JOIN users u ON u.id = m.user_id LEFT JOIN canteens c ON c.id = m.canteen_id`,
    order: 'm.date DESC, u.name',
    filters: { month: "DATE_FORMAT(m.date, '%Y-%m')", canteen: 'm.canteen_id' },
  },
  travel_allowances: {
    table: 'travel_allowances', label: 'Uang jalan', menu: 'uang_jalan',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'),
      route: str(200).min(1, 'Rute / tujuan wajib diisi.'), vehicle: optStr(80),
      distance_km: z.coerce.number().min(0).max(100000).optional().nullable().catch(null), amount: z.coerce.number().min(1, 'Nominal wajib diisi.').max(1e12),
      status: z.enum(['belum_dibayar', 'dibayar']).default('belum_dibayar'), note: optStr(255),
    }),
    list: `SELECT t.id, t.user_id, u.name AS user_name, u.nik, t.date, t.route, t.vehicle, t.distance_km, t.amount, t.status, t.note
             FROM travel_allowances t JOIN users u ON u.id = t.user_id`,
    order: 't.date DESC, u.name',
    filters: { month: "DATE_FORMAT(t.date, '%Y-%m')", status: 't.status' },
  },
  stores: {
    table: 'stores', label: 'Toko / outlet', menu: 'kunjungan',
    schema: z.object({
      code: str(40).min(1, 'Kode wajib diisi.'), name: str(150).min(1, 'Nama wajib diisi.'), address: optStr(255), owner: optStr(120), phone: optStr(40),
      sales_id: optId, is_active: flag.default(1),
    }),
    list: `SELECT s.id, s.code, s.name, s.address, s.owner, s.phone, s.sales_id, u.name AS sales_name, s.is_active,
             (SELECT MAX(v.date) FROM store_visits v WHERE v.store_id = s.id) AS last_visit FROM stores s LEFT JOIN users u ON u.id = s.sales_id`,
    order: 's.is_active DESC, s.code',
  },
  store_visits: {
    table: 'store_visits', label: 'Kunjungan', menu: 'kunjungan',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), store_id: z.coerce.number().int().positive('Pilih toko.'),
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'),
      time_in: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable().or(z.literal('')).transform((v) => v || null),
      time_out: z.string().regex(/^\d{2}:\d{2}$/).optional().nullable().or(z.literal('')).transform((v) => v || null),
      result: z.enum(['kunjungan', 'order', 'penagihan', 'tutup', 'lainnya']).default('kunjungan'), note: optStr(255),
    }),
    list: `SELECT v.id, v.user_id, u.name AS user_name, v.store_id, CONCAT(s.code, ' · ', s.name) AS store_name, v.date,
             TIME_FORMAT(v.time_in, '%H:%i') AS time_in, TIME_FORMAT(v.time_out, '%H:%i') AS time_out, v.result, v.note
             FROM store_visits v JOIN users u ON u.id = v.user_id JOIN stores s ON s.id = v.store_id`,
    order: 'v.date DESC, v.time_in DESC',
    filters: { month: "DATE_FORMAT(v.date, '%Y-%m')", store: 'v.store_id' },
  },
  trainings: {
    table: 'trainings', label: 'Pembelajaran', menu: 'pembelajaran',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), title: str(200).min(1, 'Judul wajib diisi.'), provider: optStr(150), category: optStr(80),
      start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'), end_date: optDate, hours: z.coerce.number().min(0).max(10000).optional().nullable().catch(null),
      status: z.enum(['rencana', 'berjalan', 'selesai', 'batal']).default('rencana'),
      score: z.coerce.number().min(0).max(100).optional().nullable().catch(null), certificate_no: optStr(80),
      cost: z.coerce.number().min(0).max(1e12).optional().nullable().catch(null), note: optStr(255),
    }),
    list: `SELECT t.id, t.user_id, u.name AS user_name, u.nik, d.name AS department, t.title, t.provider, t.category, t.start_date, t.end_date, t.hours,
             t.status, t.score, t.certificate_no, t.cost, t.note FROM trainings t JOIN users u ON u.id = t.user_id LEFT JOIN departments d ON d.id = u.department_id`,
    order: 't.start_date DESC, u.name',
    filters: { year: 'YEAR(t.start_date)', status: 't.status', user: 't.user_id' },
  },
  claim_quotas: {
    table: 'claim_quotas', label: 'Saldo klaim', menu: 'pengaturan', readMenus: ['transaksi'],
    schema: z.object({
      year: num(2000, 2100), category: str(150).min(1, 'Pilih kategori.'), level_id: optId,
      amount: z.coerce.number().min(0).max(1e12), note: optStr(160),
    }),
    list: 'SELECT q.id, q.year, q.category, q.level_id, l.name AS level_name, q.amount, q.note FROM claim_quotas q LEFT JOIN hr_lookups l ON l.id = q.level_id',
    order: 'q.category, l.name',
    filters: { year: 'q.year' },
  },
  dispensations: {
    table: 'work_dispensations', label: 'Dispensasi jam kerja', menu: 'master',
    schema: z.object({
      name: str(150).min(1, 'Keterangan wajib diisi.'), date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'), date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'),
      extra_minutes: num(0, 600), user_id: optId, department_id: optId,
    }).refine((v) => v.date_to >= v.date_from, { message: 'Tanggal selesai harus setelah tanggal mulai.' }),
    list: `SELECT w.id, w.name, w.date_from, w.date_to, w.extra_minutes, w.user_id, u.name AS user_name, w.department_id, d.name AS department_name
             FROM work_dispensations w LEFT JOIN users u ON u.id = w.user_id LEFT JOIN departments d ON d.id = w.department_id`,
    order: 'w.date_from DESC',
  },
  wfo: {
    table: 'wfo_schedules', label: 'Jadwal WFO', menu: 'master',
    schema: z.object({ user_id: z.coerce.number().int().positive('Pilih pegawai.'), date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'), date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'), location_id: optId, note: optStr(255) })
      .refine((v) => v.date_to >= v.date_from, { message: 'Tanggal selesai harus setelah tanggal mulai.' }),
    list: `SELECT w.id, w.user_id, u.name AS user_name, u.nik, w.date_from, w.date_to, w.location_id, l.name AS location_name, w.note
             FROM wfo_schedules w JOIN users u ON u.id = w.user_id LEFT JOIN office_locations l ON l.id = w.location_id`,
    order: 'w.date_from DESC, u.name',
  },
  shifts: {
    table: 'shifts', label: 'Jam kerja', menu: 'master',
    schema: z.object({
      name: str(60).min(1, 'Nama wajib diisi.'), start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Jam tidak valid.'), end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Jam tidak valid.'), late_tolerance_minutes: num(0, 240).default(0),
      break_start: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional().nullable().or(z.literal('')).transform((v) => v || null),
      break_end: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional().nullable().or(z.literal('')).transform((v) => v || null),
      is_off: flag.default(0), work_days: z.string().regex(/^[1-7](,[1-7])*$/, 'Hari kerja tidak valid.').default('1,2,3,4,5'),
    }),
    list: `SELECT s.id, s.name, TIME_FORMAT(s.start_time, '%H:%i') AS start_time, TIME_FORMAT(s.end_time, '%H:%i') AS end_time, s.late_tolerance_minutes,
             TIME_FORMAT(s.break_start, '%H:%i') AS break_start, TIME_FORMAT(s.break_end, '%H:%i') AS break_end, s.is_off, s.work_days, s.is_default,
             (SELECT COUNT(*) FROM users u WHERE u.shift_id = s.id AND u.is_active = 1) AS members FROM shifts s`,
    order: 's.is_default DESC, s.start_time',
  },
  devices: {
    table: 'attendance_devices', label: 'Mesin absensi', menu: 'fingerspot',
    schema: z.object({ serial: str(40).min(1, 'Nomor seri wajib diisi.').regex(/^[A-Za-z0-9]+$/, 'Nomor seri hanya huruf/angka.'), name: optStr(120), location: optStr(160) }),
    list: 'SELECT id, serial, name, location, last_ip, last_seen, last_path, hits FROM attendance_devices',
    order: 'last_seen DESC, serial',
  },
}
