import { ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { nowJakarta } from '@/lib/server/time'

/** Monitoring saldo klaim: plafon per kategori (sesuai level) dibanding klaim yang disetujui setahun. */
export const GET = route({ menu: 'transaksi' }, async ({ req }) => {
  const year = Number(req.nextUrl.searchParams.get('year')) || Number(nowJakarta().date.slice(0, 4))
  const quotas = await query<{ category: string; level_id: number | null; amount: number }>('SELECT category, level_id, amount FROM claim_quotas WHERE year = ?', [year])
  const people = await query<{ id: number; nik: string; name: string; department: string | null; level_id: number | null }>(
    `SELECT u.id, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, u.name, d.name AS department, p.level_id
       FROM users u LEFT JOIN employee_profiles p ON p.user_id = u.id LEFT JOIN departments d ON d.id = u.department_id
      WHERE u.is_active = 1 AND u.role = 'employee' ORDER BY nik`,
  )
  const used = await query<{ user_id: number; category: string; total: number; pending: number }>(
    `SELECT user_id, JSON_UNQUOTE(JSON_EXTRACT(payload, '$.kategori')) AS category,
            SUM(IF(status = 'disetujui', amount, 0)) AS total, SUM(IF(status = 'menunggu', amount, 0)) AS pending
       FROM hr_requests WHERE type = 'klaim' AND YEAR(COALESCE(start_date, created_at)) = ? GROUP BY user_id, category`,
    [year],
  )
  const categories = [...new Set([...quotas.map((q) => q.category), ...used.map((u) => u.category).filter(Boolean)])].sort()
  const rows = people.map((p) => ({
    ...p,
    items: categories.map((c) => {
      const q = quotas.find((x) => x.category === c && x.level_id === p.level_id) ?? quotas.find((x) => x.category === c && x.level_id == null)
      const u = used.find((x) => x.user_id === p.id && x.category === c)
      const quota = q ? Number(q.amount) : null
      const usedAmt = Number(u?.total ?? 0)
      return { category: c, quota, used: usedAmt, pending: Number(u?.pending ?? 0), remaining: quota == null ? null : quota - usedAmt }
    }),
  }))
  return ok({ year, categories, rows })
})
