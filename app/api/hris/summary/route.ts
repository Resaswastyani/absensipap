import { ok, route } from '@/lib/server/api'
import { query, queryOne } from '@/lib/server/db'
import { getBalance } from '@/lib/server/hris/leave'
import { addDays, nowJakarta } from '@/lib/server/time'

/** Ringkasan beranda HRIS. */
export const GET = route('any', async ({ user }) => {
  const today = nowJakarta().date
  const year = Number(today.slice(0, 4))
  const isAdmin = user.role === 'admin'

  const [balance, myPending, inbox, announcements, holidays] = await Promise.all([
    getBalance(user.id, year),
    queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM hr_requests WHERE user_id = ? AND status = 'menunggu'", [user.id]),
    queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM hr_requests r WHERE r.status = 'menunggu' AND r.user_id <> ? AND EXISTS (
         SELECT 1 FROM hr_request_steps s WHERE s.request_id = r.id AND s.step = r.current_step
           AND (s.approver_id = ?${isAdmin ? ' OR s.approver_id IS NULL' : ''}))`,
      [user.id, user.id],
    ),
    query(
      `SELECT a.id, a.title, a.body, a.pinned, a.created_at, u.name AS author FROM announcements a LEFT JOIN users u ON u.id = a.created_by
        WHERE (a.publish_from IS NULL OR a.publish_from <= ?) AND (a.publish_to IS NULL OR a.publish_to >= ?)
        ORDER BY a.pinned DESC, a.created_at DESC LIMIT 5`,
      [today, today],
    ),
    query('SELECT date, name, cuts_leave FROM holidays WHERE date >= ? ORDER BY date LIMIT 4', [today]),
  ])
  const recent = await query(
    `SELECT id, request_no, type, status, summary, start_date, end_date, created_at FROM hr_requests
      WHERE user_id = ? ORDER BY created_at DESC LIMIT 5`,
    [user.id],
  )

  let org = null
  if (isAdmin) {
    const in30 = addDays(today, 30)
    const [headcount, byStatus, contracts, birthdays, onLeave, pendingAll, byType] = await Promise.all([
      queryOne<{ total: number; l: number; p: number }>(
        `SELECT COUNT(*) AS total, SUM(p.gender = 'L') AS l, SUM(p.gender = 'P') AS p FROM users u
           LEFT JOIN employee_profiles p ON p.user_id = u.id WHERE u.is_active = 1 AND (u.role = 'employee' OR u.can_attend = 1)`),
      query(
        `SELECT COALESCE(l.name, 'Belum diisi') AS name, COUNT(*) AS n FROM users u LEFT JOIN employee_profiles p ON p.user_id = u.id
           LEFT JOIN hr_lookups l ON l.id = p.status_pekerjaan_id WHERE u.is_active = 1 AND (u.role = 'employee' OR u.can_attend = 1)
          GROUP BY name ORDER BY n DESC`),
      query(
        `SELECT u.id, u.name, p.contract_end FROM employee_profiles p JOIN users u ON u.id = p.user_id
          WHERE u.is_active = 1 AND p.contract_end BETWEEN ? AND ? ORDER BY p.contract_end LIMIT 8`, [today, in30]),
      query(
        `SELECT u.id, u.name, p.birth_date FROM employee_profiles p JOIN users u ON u.id = p.user_id
          WHERE u.is_active = 1 AND p.birth_date IS NOT NULL
            AND DATE_FORMAT(p.birth_date, '%m-%d') BETWEEN DATE_FORMAT(?, '%m-%d') AND DATE_FORMAT(?, '%m-%d')
          ORDER BY DATE_FORMAT(p.birth_date, '%m-%d') LIMIT 8`, [today, addDays(today, 14)]),
      query(
        `SELECT r.id, u.name, r.type, r.start_date, r.end_date, r.summary FROM hr_requests r JOIN users u ON u.id = r.user_id
          WHERE r.status = 'disetujui' AND r.type IN ('cuti','izin','dinas','estimasi_dinas') AND ? BETWEEN r.start_date AND r.end_date
          ORDER BY u.name LIMIT 12`, [today]),
      queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM hr_requests WHERE status = 'menunggu'"),
      query(
        `SELECT type, COUNT(*) AS n FROM hr_requests WHERE created_at >= DATE_SUB(?, INTERVAL 30 DAY) GROUP BY type ORDER BY n DESC`, [today]),
    ])
    org = { headcount, byStatus, contracts, birthdays, onLeave, pendingAll: Number(pendingAll?.n ?? 0), byType }
  }
  return ok({ today, balance, myPending: Number(myPending?.n ?? 0), inbox: Number(inbox?.n ?? 0), announcements, holidays, recent, org })
})
