import { ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { canMenu } from '@/lib/server/auth'

export const GET = route('any', async ({ user }) => {
  const isAdmin = canMenu(user, 'pinjaman')
  const rows = await query(
    `SELECT l.id, l.user_id, u.name, u.nik, l.principal, l.tenor, l.installment, l.start_period, l.paid_count, l.status, l.created_at,
            r.request_no FROM loans l JOIN users u ON u.id = l.user_id LEFT JOIN hr_requests r ON r.id = l.request_id
      ${isAdmin ? '' : 'WHERE l.user_id = ?'} ORDER BY l.status = 'berjalan' DESC, l.created_at DESC LIMIT 500`,
    isAdmin ? [] : [user.id],
  )
  return ok(rows)
})
