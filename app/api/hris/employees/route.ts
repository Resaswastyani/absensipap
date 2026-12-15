import { z } from 'zod'
import { createEmployee } from '@/lib/server/hris/people'
import { audit, ok, parseBody, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'

/** Direktori pegawai lengkap untuk HR. */
export const GET = route({ menu: 'pegawai' }, async ({ req }) => {
  const sp = req.nextUrl.searchParams
  const where: string[] = []
  const vals: (string | number)[] = []
  const status = sp.get('status') ?? 'active'
  if (status === 'active') where.push('u.is_active = 1')
  if (status === 'inactive') where.push('u.is_active = 0')
  const q = sp.get('q')?.trim()
  if (q) { where.push('(u.name LIKE ? OR u.nik LIKE ? OR COALESCE(u.email, "") LIKE ?)'); vals.push(`%${q}%`, `%${q}%`, `%${q}%`) }
  for (const [param, col] of [['department', 'u.department_id'], ['branch', 'p.branch_id'], ['status_kerja', 'p.status_pekerjaan_id']] as const) {
    const v = Number(sp.get(param)); if (v) { where.push(`${col} = ?`); vals.push(v) }
  }
  const rows = await query(
    `SELECT u.id, u.nik, u.name, u.email, u.phone, u.role, u.is_active, u.hris_only, u.position, d.name AS department,
            p.finger_id, p.gender, p.join_date, p.contract_end, p.resign_date, p.birth_date,
            b.name AS branch, j.name AS jabatan, lv.name AS level, sk.name AS status_kerja, a.name AS atasan,
            (s.user_id IS NOT NULL AND s.base_salary > 0) AS has_salary
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN employee_profiles p ON p.user_id = u.id
       LEFT JOIN hr_branches b ON b.id = p.branch_id
       LEFT JOIN hr_lookups j ON j.id = p.jabatan_id
       LEFT JOIN hr_lookups lv ON lv.id = p.level_id
       LEFT JOIN hr_lookups sk ON sk.id = p.status_pekerjaan_id
       LEFT JOIN users a ON a.id = p.atasan_id
       LEFT JOIN employee_salaries s ON s.user_id = u.id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY u.name LIMIT 2000`,
    vals,
  )
  return ok(rows)
})

const createSchema = z.object({
  name: z.string().trim().min(2, 'Nama wajib diisi.').max(120),
  nip: z.string().trim().regex(/^[A-Za-z0-9.-]{1,30}$/, 'NIP tidak valid.').optional().nullable().or(z.literal('')).transform((v) => v || null),
  email: z.string().trim().email('Email tidak valid.').max(150).optional().nullable().or(z.literal('')).transform((v) => v || null),
  phone: z.string().trim().max(30).optional().nullable().transform((v) => v || null),
  position: z.string().trim().max(100).optional().nullable().transform((v) => v || null),
  gender: z.enum(['L', 'P']).optional().nullable().or(z.literal('')).transform((v) => v || null),
  join_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal('')).transform((v) => v || null),
  department_id: z.coerce.number().int().positive().optional().nullable().catch(null),
  jabatan_id: z.coerce.number().int().positive().optional().nullable().catch(null),
  level_id: z.coerce.number().int().positive().optional().nullable().catch(null),
  status_pekerjaan_id: z.coerce.number().int().positive().optional().nullable().catch(null),
  branch_id: z.coerce.number().int().positive().optional().nullable().catch(null),
  atasan_id: z.coerce.number().int().positive().optional().nullable().catch(null),
})

/** Tambah data pegawai (khusus HRIS; akun absensi diaktifkan dari aplikasi Absensi). */
export const POST = route({ menu: 'pegawai' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, createSchema)
  const r = await createEmployee(b)
  await audit(user.id, 'hris_employee_create', 'user', r.id, { nip: r.nip }, ip)
  return ok(r, { status: 201 })
})
