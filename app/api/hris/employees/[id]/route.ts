import { z } from 'zod'
import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { pool, query, queryOne } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'
import { PROFILE_COLUMNS, profileSchema, salarySchema } from '@/lib/server/hris/employees'
import { getBalance } from '@/lib/server/hris/leave'
import { nowJakarta } from '@/lib/server/time'
import { canMenu } from '@/lib/server/auth'

type P = { id: string }

/** Profil pegawai: admin semua; pegawai hanya miliknya (tanpa data gaji). */
export const GET = route<P>('any', async ({ user, params }) => {
  const id = params.id === 'me' ? user.id : parseId(params.id)
  const isAdmin = canMenu(user, 'pegawai')
  if (!isAdmin && id !== user.id) throw new ApiError(403, 'Anda tidak memiliki akses.')
  const u = await queryOne<Record<string, unknown>>(
    `SELECT u.id, u.nik, u.name, u.email, u.phone, u.role, u.is_active, u.hris_only, u.position, u.department_id, d.name AS department,
            u.shift_id, s.name AS shift_name, u.created_at
       FROM users u LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN shifts s ON s.id = u.shift_id WHERE u.id = ?`,
    [id],
  )
  if (!u) throw new ApiError(404, 'Pegawai tidak ditemukan.')
  const p = await queryOne<Record<string, unknown>>(
    `SELECT p.*, b.name AS branch_name, j.name AS jabatan, lv.name AS level, g.name AS grade, sk.name AS status_kerja,
            sd.name AS sub_divisi, dp.name AS departemen, bk.name AS bank, a.name AS atasan_name
       FROM employee_profiles p
       LEFT JOIN hr_branches b ON b.id = p.branch_id LEFT JOIN hr_lookups j ON j.id = p.jabatan_id
       LEFT JOIN hr_lookups lv ON lv.id = p.level_id LEFT JOIN hr_lookups g ON g.id = p.grade_id
       LEFT JOIN hr_lookups sk ON sk.id = p.status_pekerjaan_id LEFT JOIN hr_lookups sd ON sd.id = p.sub_divisi_id
       LEFT JOIN hr_lookups dp ON dp.id = p.departemen_id LEFT JOIN hr_lookups bk ON bk.id = p.bank_id
       LEFT JOIN users a ON a.id = p.atasan_id WHERE p.user_id = ?`,
    [id],
  )
  const year = Number(nowJakarta().date.slice(0, 4))
  const [balance, subordinates, assets, loans] = await Promise.all([
    getBalance(id, year),
    query('SELECT u.id, u.name, u.position FROM employee_profiles p JOIN users u ON u.id = p.user_id WHERE p.atasan_id = ? AND u.is_active = 1 ORDER BY u.name', [id]),
    query('SELECT a.id, a.code, a.name, a.condition_status FROM assets a WHERE a.holder_id = ? ORDER BY a.code', [id]),
    query("SELECT id, principal, tenor, installment, paid_count, start_period, status FROM loans WHERE user_id = ? ORDER BY id DESC", [id]),
  ])
  let salary = null
  if (isAdmin) {
    const s = await queryOne<{ base_salary: number; overtime_rate: number | null; bpjs_enabled: number; in_payroll: number; bpjs_kes_base: number | null; bpjs_tk_base: number | null; components: unknown }>(
      'SELECT base_salary, overtime_rate, bpjs_enabled, in_payroll, bpjs_kes_base, bpjs_tk_base, components FROM employee_salaries WHERE user_id = ?', [id])
    salary = s ? { ...s, bpjs_enabled: Boolean(s.bpjs_enabled), in_payroll: Boolean(s.in_payroll), components: parseJson(s.components, []) } : null
  }
  return ok({ user: u, profile: p ? { ...p, personal: parseJson(p.personal, {}) } : null, salary, balance, subordinates, assets, loans })
})

const putSchema = z.object({ profile: profileSchema, salary: salarySchema.optional().nullable() })

export const PUT = route<P>({ menu: 'pegawai' }, async ({ req, user, ip, params }) => {
  const id = parseId(params.id)
  const b = await parseBody(req, putSchema)
  const p = b.profile
  if (p.atasan_id === id) throw new ApiError(422, 'Atasan tidak boleh diri sendiri.')
  const exists = await queryOne<{ id: number; role: string }>('SELECT id, role FROM users WHERE id = ?', [id])
  if (!exists) throw new ApiError(404, 'Pegawai tidak ditemukan.')

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    // Jabatan dari master → teks posisi di akun absensi
    let position: string | null = null
    if (p.jabatan_id) {
      const [[j]] = await conn.query<import('mysql2').RowDataPacket[]>('SELECT name FROM hr_lookups WHERE id = ?', [p.jabatan_id])
      position = j?.name ?? null
    }
    await conn.execute(
      `UPDATE users SET name = ?, email = ?, phone = ?, department_id = ?, shift_id = ?, position = COALESCE(?, position) WHERE id = ?`,
      [p.name, p.email, p.phone, p.department_id, p.shift_id, position, id],
    )
    if (p.ikut_absensi !== undefined && exists.role === 'employee') {
      await conn.execute('UPDATE users SET hris_only = ? WHERE id = ?', [p.ikut_absensi ? 0 : 1, id])
    }
    const vals = PROFILE_COLUMNS.map((c) => p[c] ?? null)
    await conn.execute(
      `INSERT INTO employee_profiles (user_id, ${PROFILE_COLUMNS.join(', ')}, personal) VALUES (?, ${PROFILE_COLUMNS.map(() => '?').join(', ')}, ?)
       ON DUPLICATE KEY UPDATE ${PROFILE_COLUMNS.map((c) => `${c} = VALUES(${c})`).join(', ')}, personal = VALUES(personal)`,
      [id, ...vals, JSON.stringify(p.personal ?? {})],
    )
    if (b.salary) {
      const s = b.salary
      await conn.execute(
        `INSERT INTO employee_salaries (user_id, base_salary, overtime_rate, bpjs_enabled, in_payroll, bpjs_kes_base, bpjs_tk_base, components) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE base_salary = VALUES(base_salary), overtime_rate = VALUES(overtime_rate),
           bpjs_enabled = VALUES(bpjs_enabled), in_payroll = VALUES(in_payroll), bpjs_kes_base = VALUES(bpjs_kes_base), bpjs_tk_base = VALUES(bpjs_tk_base), components = VALUES(components)`,
        [id, s.base_salary, s.overtime_rate ?? null, s.bpjs_enabled ? 1 : 0, s.in_payroll ? 1 : 0, s.bpjs_kes_base || null, s.bpjs_tk_base || null, JSON.stringify(s.components)],
      )
    }
    await conn.commit()
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
  // Jangan simpan data pribadi/gaji di audit log
  await audit(user.id, 'hris_profile_update', 'user', id, { salary: Boolean(b.salary) }, ip)
  return ok({ id })
})
