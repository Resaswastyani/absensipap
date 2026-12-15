import 'server-only'
import { z } from 'zod'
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
}

export const MASTER: Record<string, MasterEntity> = {
  lookups: {
    table: 'hr_lookups', label: 'Data master',
    schema: z.object({
      category: str(40).min(1), code: optStr(40), name: str(150).min(1, 'Nama wajib diisi.'),
      parent_id: optId, sort: num(0, 9999).default(0), is_active: flag.default(1),
    }),
    list: 'SELECT id, category, code, name, parent_id, sort, is_active FROM hr_lookups',
    order: 'category, sort, name',
    filters: { category: 'category' },
  },
  branches: {
    table: 'hr_branches', label: 'Kantor',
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
    table: 'holidays', label: 'Hari libur',
    schema: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal tidak valid.'), name: str(150).min(1, 'Keterangan wajib diisi.'), cuts_leave: flag.default(0) }),
    list: 'SELECT id, date, name, cuts_leave FROM holidays',
    order: 'date',
    filters: { year: 'YEAR(date)' },
  },
  leave_policies: {
    table: 'leave_policies', label: 'Kebijakan cuti',
    schema: z.object({
      branch_id: optId, level_id: optId, years_from: num(0, 99).default(0), years_to: num(0, 99).default(99),
      quota: num(0, 365), note: optStr(120),
    }),
    list: `SELECT p.id, p.branch_id, b.name AS branch_name, p.level_id, l.name AS level_name, p.years_from, p.years_to, p.quota, p.note
             FROM leave_policies p LEFT JOIN hr_branches b ON b.id = p.branch_id LEFT JOIN hr_lookups l ON l.id = p.level_id`,
    order: 'p.years_from, p.id',
  },
  approval_rules: {
    table: 'hr_approval_rules', label: 'Aturan approval',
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
    table: 'announcements', label: 'Pengumuman',
    schema: z.object({ title: str(160).min(1, 'Judul wajib diisi.'), body: str(5000).min(1, 'Isi wajib diisi.'), pinned: flag.default(0), publish_from: optDate, publish_to: optDate }),
    list: 'SELECT a.id, a.title, a.body, a.pinned, a.publish_from, a.publish_to, a.created_at, u.name AS author FROM announcements a LEFT JOIN users u ON u.id = a.created_by',
    order: 'a.pinned DESC, a.created_at DESC',
    ownerColumn: 'created_by',
  },
  salary_components: {
    table: 'salary_components', label: 'Komponen gaji',
    schema: z.object({ code: str(30).min(1).transform((v) => v.toUpperCase().replace(/\s+/g, '_')), name: str(100).min(1), kind: z.enum(['pendapatan', 'potongan']), taxable: flag.default(1), is_active: flag.default(1), sort: num(0, 999).default(0) }),
    list: 'SELECT id, code, name, kind, taxable, is_active, sort FROM salary_components',
    order: 'kind, sort, name',
  },
  assets: {
    table: 'assets', label: 'Aset',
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
    table: 'candidates', label: 'Kandidat',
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
    table: 'payroll_adjustments', label: 'Pendapatan/potongan tambahan',
    schema: z.object({
      user_id: z.coerce.number().int().positive('Pilih pegawai.'), period: z.string().regex(/^\d{4}-\d{2}$/, 'Periode tidak valid.'),
      kind: z.enum(['pendapatan', 'potongan']), name: str(120).min(1, 'Nama wajib diisi.'), amount: z.coerce.number().min(1).max(1e12), taxable: flag.default(1),
    }),
    list: 'SELECT a.id, a.user_id, u.name AS user_name, u.nik, a.period, a.kind, a.name, a.amount, a.taxable FROM payroll_adjustments a JOIN users u ON u.id = a.user_id',
    order: 'u.name, a.id',
    filters: { period: 'a.period' },
  },
}
