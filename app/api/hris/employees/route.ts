import { ok, route } from '@/lib/server/api'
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
