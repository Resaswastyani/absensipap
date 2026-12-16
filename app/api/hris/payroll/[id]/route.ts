import { z } from 'zod'
import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { execute, query, queryOne } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'
import { setRunStatus } from '@/lib/server/hris/payroll'
import { softDelete } from '@/lib/server/trash'

type P = { id: string }

export const GET = route<P>({ menu: 'payroll' }, async ({ params }) => {
  const id = parseId(params.id)
  const run = await queryOne<{ totals: unknown }>('SELECT * FROM payroll_runs WHERE id = ?', [id])
  if (!run) throw new ApiError(404, 'Payroll tidak ditemukan.')
  const items = await query<{ details: unknown }>(
    `SELECT i.id, i.user_id, u.name, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, d.name AS department, i.gross, i.deductions, i.bpjs_employee, i.bpjs_company, i.pph21, i.thp, i.details
       FROM payroll_items i JOIN users u ON u.id = i.user_id LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN employee_profiles p ON p.user_id = u.id
      WHERE i.run_id = ? ORDER BY nik`,
    [id],
  )
  return ok({ run: { ...run, totals: parseJson(run.totals, null) }, items: items.map((i) => ({ ...i, details: parseJson(i.details, {}) })) })
})

const schema = z.object({
  status: z.enum(['draft', 'final', 'terkunci']).optional(),
  pay_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
})

export const PATCH = route<P>({ menu: 'payroll' }, async ({ req, user, ip, params }) => {
  const id = parseId(params.id)
  const b = await parseBody(req, schema)
  if (b.pay_date !== undefined) await execute('UPDATE payroll_runs SET pay_date = ? WHERE id = ?', [b.pay_date, id])
  if (b.status) await setRunStatus(id, b.status)
  await audit(user.id, 'hris_payroll_status', 'payroll_run', id, b, ip)
  return ok({ id })
})

export const DELETE = route<P>({ menu: 'payroll' }, async ({ user, ip, params }) => {
  const id = parseId(params.id)
  const run = await queryOne<{ period: string; kind: string }>('SELECT period, kind FROM payroll_runs WHERE id = ?', [id])
  if (!run || !(await softDelete({ table: 'payroll_runs', id, kind: 'Payroll', label: `${run.kind.toUpperCase()} ${run.period}`, userId: user.id, where: "status = 'draft'" }))) throw new ApiError(409, 'Hanya payroll draft yang dapat dihapus.')
  await audit(user.id, 'hris_payroll_delete', 'payroll_run', id, null, ip)
  return ok({ id })
})
