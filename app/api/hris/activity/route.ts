import { ApiError, ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { nowJakarta } from '@/lib/server/time'

const D = /^\d{4}-\d{2}-\d{2}$/

/**
 * Log aktivitas semua pengguna (khusus admin).
 * ?from=YYYY-MM-DD&to=YYYY-MM-DD (bawaan 7 hari terakhir), &user=ID, &type=mobile|tablet|desktop.
 * Detail (JSON) tidak berisi data pribadi/gaji — hanya ringkasan teknis.
 */
export const GET = route(['admin'], async ({ req }) => {
  const sp = req.nextUrl.searchParams
  const today = nowJakarta().date
  const week = new Date(Date.parse(`${today}T00:00:00Z`) - 6 * 86400000).toISOString().slice(0, 10)
  const from = sp.get('from') ?? week
  const to = sp.get('to') ?? today
  if (!D.test(from) || !D.test(to) || from > to) throw new ApiError(400, 'Rentang tanggal tidak valid.')
  if ((Date.parse(to) - Date.parse(from)) / 86400000 > 366) throw new ApiError(400, 'Rentang maksimal 1 tahun.')
  const where = ['l.created_at >= ?', 'l.created_at < DATE_ADD(?, INTERVAL 1 DAY)']
  const params: (string | number)[] = [from, to]
  const user = sp.get('user')
  if (user && /^\d+$/.test(user)) { where.push('l.user_id = ?'); params.push(Number(user)) }
  const type = sp.get('type')
  if (type && /^(mobile|tablet|desktop|bot|unknown)$/.test(type)) { where.push('l.device_type = ?'); params.push(type) }
  const rows = await query(`SELECT l.id, l.user_id, u.name AS user_name, u.role, l.action, l.entity, l.entity_id, l.detail, l.ip,
      l.method, l.path, l.device_type, l.device, l.os, l.browser, l.user_agent, l.created_at
    FROM audit_logs l LEFT JOIN users u ON u.id = l.user_id
    WHERE ${where.join(' AND ')} ORDER BY l.id DESC LIMIT 5000`, params)
  const users = await query(`SELECT DISTINCT u.id, u.name FROM audit_logs l JOIN users u ON u.id = l.user_id
    WHERE l.created_at >= ? AND l.created_at < DATE_ADD(?, INTERVAL 1 DAY) ORDER BY u.name`, [from, to])
  return ok({ rows, users, from, to, truncated: rows.length >= 5000 })
})
