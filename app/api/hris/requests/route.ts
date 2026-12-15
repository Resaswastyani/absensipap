import { z } from 'zod'
import { ApiError, audit, ok, parseBody, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { createRequest } from '@/lib/server/hris/requests'
import { canMenu } from '@/lib/server/auth'

const LIST_COLUMNS = `r.id, r.request_no, r.type, r.user_id, u.name AS user_name, u.nik, d.name AS department, r.status,
  r.current_step, r.total_steps, r.start_date, r.end_date, r.amount, r.summary, r.created_at, r.decided_at,
  (SELECT COALESCE(s.approver_label, '') FROM hr_request_steps s WHERE s.request_id = r.id AND s.step = r.current_step) AS waiting_for`

export const GET = route('any', async ({ req, user }) => {
  const sp = req.nextUrl.searchParams
  const scope = sp.get('scope') ?? 'mine'
  const where: string[] = []
  const vals: (string | number)[] = []
  if (scope === 'mine') {
    where.push('(r.user_id = ? OR r.created_by = ?)'); vals.push(user.id, user.id)
  } else if (scope === 'inbox') {
    where.push(`r.status = 'menunggu' AND r.user_id <> ? AND EXISTS (SELECT 1 FROM hr_request_steps s WHERE s.request_id = r.id
      AND s.step = r.current_step AND (s.approver_id = ?${user.role === 'admin' ? ' OR s.approver_id IS NULL' : ''}))`)
    vals.push(user.id, user.id)
  } else if (scope === 'all') {
    if (!canMenu(user, 'transaksi')) throw new ApiError(403, 'Anda tidak memiliki akses.')
  } else throw new ApiError(400, 'Parameter tidak valid.')

  const type = sp.get('type'); if (type) { where.push('r.type = ?'); vals.push(type) }
  const status = sp.get('status'); if (status) { where.push('r.status = ?'); vals.push(status) }
  const userId = Number(sp.get('user_id')); if (userId) { where.push('r.user_id = ?'); vals.push(userId) }
  const month = sp.get('month')
  if (month && /^\d{4}-\d{2}$/.test(month)) {
    where.push("(DATE_FORMAT(r.created_at, '%Y-%m') = ? OR DATE_FORMAT(r.start_date, '%Y-%m') = ?)"); vals.push(month, month)
  }
  const q = sp.get('q')?.trim()
  if (q) { where.push('(u.name LIKE ? OR r.request_no LIKE ? OR u.nik LIKE ?)'); vals.push(`%${q}%`, `%${q}%`, `%${q}%`) }

  const rows = await query(
    `SELECT ${LIST_COLUMNS} FROM hr_requests r JOIN users u ON u.id = r.user_id LEFT JOIN departments d ON d.id = u.department_id
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY r.created_at DESC LIMIT 500`,
    vals,
  )
  return ok(rows)
})

const createSchema = z.object({
  type: z.string().min(1).max(40),
  user_id: z.coerce.number().int().positive().optional(),
  data: z.record(z.string(), z.unknown()),
})

export const POST = route('any', async ({ req, user, ip }) => {
  const b = await parseBody(req, createSchema)
  const res = await createRequest(user, b.type, b.user_id ?? user.id, b.data)
  await audit(user.id, 'hris_request_create', 'hr_request', res.id, { type: b.type, no: res.request_no, for: b.user_id ?? user.id }, ip)
  return ok(res, { status: 201 })
})
