import { z } from 'zod'
import { audit, ok, parseBody, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'
import { computePayroll } from '@/lib/server/hris/payroll'

export const GET = route({ menu: 'payroll' }, async () => {
  const rows = await query<{ totals: unknown }>(
    `SELECT r.id, r.period, r.kind, r.status, r.pay_date, r.totals, r.created_at, r.updated_at, u.name AS created_by_name
       FROM payroll_runs r LEFT JOIN users u ON u.id = r.created_by ORDER BY r.period DESC, r.kind LIMIT 120`,
  )
  return ok(rows.map((r) => ({ ...r, totals: parseJson(r.totals, null) })))
})

const schema = z.object({ period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Periode tidak valid.'), kind: z.enum(['gaji', 'thr', 'bonus']).default('gaji') })

/** Hitung / hitung ulang payroll (draft). */
export const POST = route({ menu: 'payroll' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, schema)
  const res = await computePayroll(b.period, b.kind, user.id)
  await audit(user.id, 'hris_payroll_compute', 'payroll_run', res.runId, { period: b.period, kind: b.kind, pegawai: res.totals.pegawai }, ip)
  return ok(res)
})
