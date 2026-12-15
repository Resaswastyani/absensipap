import { ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'

/** Slip gaji milik sendiri (hanya payroll yang sudah final/terkunci). */
export const GET = route('any', async ({ user }) => {
  const rows = await query<{ details: unknown }>(
    `SELECT i.id, r.period, r.kind, r.pay_date, i.gross, i.deductions, i.bpjs_employee, i.pph21, i.thp, i.details
       FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id
      WHERE i.user_id = ? AND r.status IN ('final','terkunci') ORDER BY r.period DESC, r.kind LIMIT 36`,
    [user.id],
  )
  return ok(rows.map((r) => ({ ...r, details: parseJson(r.details, {}) })))
})
