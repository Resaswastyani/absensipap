import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { execute, queryOne } from '@/lib/server/db'
import { canMenu, type CurrentUser } from '@/lib/server/auth'
import { MASTER } from '@/lib/server/hris/master'
import { softDelete } from '@/lib/server/trash'

type P = { entity: string; id: string }

function entityOf(name: string, user: CurrentUser, read = false) {
  const e = Object.hasOwn(MASTER, name) ? MASTER[name] : undefined
  if (!e) throw new ApiError(404, 'Data tidak ditemukan.')
  if (!canMenu(user, e.menu) && !(read && e.readMenus?.some((m) => canMenu(user, m)))) throw new ApiError(403, 'Anda tidak memiliki akses.')
  return e
}

export const PUT = route<P>('any', async ({ req, user, ip, params }) => {
  const e = entityOf(params.entity, user)
  const id = parseId(params.id)
  const data = await parseBody(req, e.schema)
  if (e.ownerColumn) delete data[e.ownerColumn]
  if (params.entity === 'branches' && data.parent_id === id) throw new ApiError(422, 'Induk tidak boleh dirinya sendiri.')
  const cols = Object.keys(data)
  const r = await execute(`UPDATE ${e.table} SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [
    ...cols.map((c) => data[c] as string | number | null), id,
  ])
  if (!r.affectedRows) throw new ApiError(404, 'Data tidak ditemukan.')
  await audit(user.id, `hris_${params.entity}_update`, e.table, id, data, ip)
  return ok({ id })
})

export const DELETE = route<P>('any', async ({ user, ip, params }) => {
  const e = entityOf(params.entity, user)
  const id = parseId(params.id)
  const cat = e.table === 'hr_lookups' ? (await queryOne<{ category: string }>('SELECT category FROM hr_lookups WHERE id = ?', [id]))?.category : null
  if (!(await softDelete({ table: e.table, id, kind: cat ? `Master ${cat.replace(/_/g, ' ')}` : e.label, userId: user.id }))) throw new ApiError(404, 'Data tidak ditemukan.')
  await audit(user.id, `hris_${params.entity}_delete`, e.table, id, null, ip)
  return ok({ id })
})
