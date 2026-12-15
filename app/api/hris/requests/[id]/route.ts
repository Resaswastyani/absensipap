import { z } from 'zod'
import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { query, queryOne } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'
import { getBalance } from '@/lib/server/hris/leave'
import { cancelRequest, decideRequest } from '@/lib/server/hris/requests'
import { canMenu } from '@/lib/server/auth'

type P = { id: string }

export const GET = route<P>('any', async ({ user, params }) => {
  const id = parseId(params.id)
  const r = await queryOne<Record<string, unknown> & { user_id: number; created_by: number; type: string; start_date: string | null }>(
    `SELECT r.*, u.name AS user_name, u.nik, u.position, d.name AS department, c.name AS created_by_name
       FROM hr_requests r JOIN users u ON u.id = r.user_id LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN users c ON c.id = r.created_by WHERE r.id = ?`,
    [id],
  )
  if (!r) throw new ApiError(404, 'Pengajuan tidak ditemukan.')
  const steps = await query<{ approver_id: number | null }>(
    `SELECT s.step, s.approver_id, s.approver_label, s.status, s.note, s.decided_at, u.name AS decided_by_name
       FROM hr_request_steps s LEFT JOIN users u ON u.id = s.decided_by WHERE s.request_id = ? ORDER BY s.step`,
    [id],
  )
  const involved = canMenu(user, 'transaksi') || r.user_id === user.id || r.created_by === user.id || steps.some((s) => s.approver_id === user.id)
  if (!involved) throw new ApiError(403, 'Anda tidak memiliki akses.')
  const balance = r.type === 'cuti' && r.start_date ? await getBalance(r.user_id, Number(r.start_date.slice(0, 4))) : null
  return ok({ ...r, payload: parseJson(r.payload, {}), steps, balance })
})

const actionSchema = z.object({
  action: z.enum(['approve', 'reject', 'cancel']),
  note: z.string().trim().max(255).optional().nullable().transform((v) => v || null),
})

export const POST = route<P>('any', async ({ req, user, ip, params }) => {
  const id = parseId(params.id)
  const b = await parseBody(req, actionSchema)
  if (b.action === 'cancel') {
    await cancelRequest(user, id)
    await audit(user.id, 'hris_request_cancel', 'hr_request', id, null, ip)
    return ok({ status: 'dibatalkan' })
  }
  const res = await decideRequest(user, id, b.action, b.note)
  await audit(user.id, `hris_request_${b.action}`, 'hr_request', id, { note: b.note, status: res.status }, ip)
  return ok(res)
})
