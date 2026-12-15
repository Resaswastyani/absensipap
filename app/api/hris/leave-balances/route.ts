import { z } from 'zod'
import { ApiError, audit, ok, parseBody, route } from '@/lib/server/api'
import { execute, query } from '@/lib/server/db'
import { getBalance } from '@/lib/server/hris/leave'
import { nowJakarta } from '@/lib/server/time'
import { canMenu } from '@/lib/server/auth'

/** Monitoring saldo cuti (admin: semua pegawai; pegawai: milik sendiri). */
export const GET = route('any', async ({ req, user }) => {
  const year = Number(req.nextUrl.searchParams.get('year')) || Number(nowJakarta().date.slice(0, 4))
  if (!canMenu(user, 'pegawai') || req.nextUrl.searchParams.get('mine')) return ok([{ user_id: user.id, name: user.name, ...(await getBalance(user.id, year)) }])
  const users = await query<{ id: number; name: string; nik: string; department: string | null; join_date: string | null }>(
    `SELECT u.id, u.name, u.nik, d.name AS department, p.join_date FROM users u LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN employee_profiles p ON p.user_id = u.id WHERE u.is_active = 1 AND (u.role = 'employee' OR u.can_attend = 1) ORDER BY u.name`,
  )
  const rows = []
  for (const u of users) rows.push({ user_id: u.id, name: u.name, nik: u.nik, department: u.department, join_date: u.join_date, ...(await getBalance(u.id, year)) })
  return ok(rows)
})

const adjustSchema = z.object({
  user_id: z.number().int().positive(),
  year: z.number().int().min(2000).max(2100),
  quota: z.number().min(0).max(365),
  adjustment: z.number().min(-365).max(365),
  used: z.number().min(0).max(365).optional(),
  note: z.string().trim().max(160).optional().nullable(),
})

export const PUT = route({ menu: 'pegawai' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, adjustSchema)
  await getBalance(b.user_id, b.year)
  const r = await execute(
    `UPDATE leave_balances SET quota = ?, adjustment = ?, used = COALESCE(?, used), note = ? WHERE user_id = ? AND year = ?`,
    [b.quota, b.adjustment, b.used ?? null, b.note ?? null, b.user_id, b.year],
  )
  if (!r.affectedRows) throw new ApiError(404, 'Saldo tidak ditemukan.')
  await audit(user.id, 'hris_leave_balance_update', 'user', b.user_id, b, ip)
  return ok({ ok: true })
})
