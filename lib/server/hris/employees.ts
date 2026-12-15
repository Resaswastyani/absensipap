import 'server-only'
import { z } from 'zod'

const optStr = (max: number) => z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null))
const optId = z.coerce.number().int().positive().optional().nullable().catch(null).transform((v) => v ?? null)
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal('')).transform((v) => (v ? v : null))

export const profileSchema = z.object({
  // akun (tabel users)
  name: z.string().trim().min(2, 'Nama wajib diisi.').max(120),
  email: z.union([z.string().trim().toLowerCase().email('Email tidak valid.').max(150), z.literal('')]).optional().nullable().transform((v) => v || null),
  phone: z.string().trim().max(30).regex(/^[0-9+\-\s]*$/, 'Nomor telepon tidak valid.').optional().nullable().transform((v) => v || null),
  department_id: optId,
  shift_id: optId,
  ikut_absensi: z.boolean().optional(),
  // profil HR
  finger_id: optStr(30), gender: z.enum(['L', 'P']).optional().nullable().or(z.literal('')).transform((v) => v || null),
  birth_place: optStr(80), birth_date: optDate, marital_status: optStr(30), ptkp_status: optStr(10),
  branch_id: optId, departemen_id: optId, sub_divisi_id: optId, jabatan_id: optId, level_id: optId, grade_id: optId,
  status_pekerjaan_id: optId, atasan_id: optId,
  join_date: optDate, permanent_date: optDate, contract_end: optDate, resign_date: optDate,
  bank_id: optId, bank_account: optStr(40), bank_account_name: optStr(120),
  npwp: optStr(30), bpjs_kesehatan: optStr(30), bpjs_ketenagakerjaan: optStr(30),
  personal: z.record(z.string().max(40), z.union([z.string().max(500), z.number()]).nullable()).optional().default({}),
})

export const salarySchema = z.object({
  base_salary: z.coerce.number().min(0).max(1e12),
  overtime_rate: z.coerce.number().min(0).max(1e10).optional().nullable().catch(null),
  bpjs_enabled: z.boolean().default(true),
  in_payroll: z.boolean().default(true),
  bpjs_kes_base: z.coerce.number().min(0).max(1e12).optional().nullable().catch(null),
  bpjs_tk_base: z.coerce.number().min(0).max(1e12).optional().nullable().catch(null),
  components: z.array(z.object({
    code: z.string().max(30).optional(), name: z.string().trim().min(1).max(100),
    kind: z.enum(['pendapatan', 'potongan']), amount: z.coerce.number().min(0).max(1e12), taxable: z.boolean().default(true),
  })).max(40).default([]),
})

export const PROFILE_COLUMNS = [
  'finger_id', 'gender', 'birth_place', 'birth_date', 'marital_status', 'ptkp_status', 'branch_id', 'departemen_id',
  'sub_divisi_id', 'jabatan_id', 'level_id', 'grade_id', 'status_pekerjaan_id', 'atasan_id', 'join_date', 'permanent_date',
  'contract_end', 'resign_date', 'bank_id', 'bank_account', 'bank_account_name', 'npwp', 'bpjs_kesehatan', 'bpjs_ketenagakerjaan',
] as const
