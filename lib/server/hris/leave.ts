import 'server-only'
import type { PoolConnection } from 'mysql2/promise'
import { execute, query, queryOne } from '../db'

/** Kuota cuti tahunan dari kebijakan (masa kerja & level), dibulatkan ke bawah. */
async function quotaFromPolicy(userId: number, year: number) {
  const emp = await queryOne<{ join_date: string | null; level_id: number | null; branch_id: number | null }>(
    'SELECT join_date, level_id, branch_id FROM employee_profiles WHERE user_id = ?',
    [userId],
  )
  const joined = emp?.join_date ? new Date(`${emp.join_date}T00:00:00Z`) : null
  const years = joined ? Math.floor((Date.UTC(year, 0, 1) - joined.getTime()) / (365.25 * 86400000)) : 1
  const policies = await query<{ quota: number; years_from: number; years_to: number; level_id: number | null; branch_id: number | null }>(
    'SELECT quota, years_from, years_to, level_id, branch_id FROM leave_policies ORDER BY (level_id IS NULL), (branch_id IS NULL), years_from DESC',
  )
  const match = policies.find((p) =>
    years >= p.years_from && years <= p.years_to &&
    (p.level_id == null || p.level_id === emp?.level_id) &&
    (p.branch_id == null || p.branch_id === emp?.branch_id))
  return match ? Number(match.quota) : 0
}

export async function getBalance(userId: number, year: number) {
  let row = await queryOne<{ quota: number; used: number; adjustment: number }>(
    'SELECT quota, used, adjustment FROM leave_balances WHERE user_id = ? AND year = ?',
    [userId, year],
  )
  if (!row) {
    const quota = await quotaFromPolicy(userId, year)
    await execute('INSERT IGNORE INTO leave_balances (user_id, year, quota) VALUES (?, ?, ?)', [userId, year, quota])
    row = { quota, used: 0, adjustment: 0 }
  }
  const quota = Number(row.quota), used = Number(row.used), adjustment = Number(row.adjustment)
  return { year, quota, used, adjustment, remaining: quota + adjustment - used }
}

export async function addUsed(conn: PoolConnection, userId: number, year: number, days: number) {
  await getBalance(userId, year)
  await conn.execute('UPDATE leave_balances SET used = used + ? WHERE user_id = ? AND year = ?', [days, userId, year])
}

export const isAnnualLeave = (tipe: string | undefined) => /tahunan/i.test(tipe ?? '')
