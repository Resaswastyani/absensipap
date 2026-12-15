import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { execute } from '@/lib/server/db'
import { canMenu, type CurrentUser } from '@/lib/server/auth'
import { MASTER } from '@/lib/server/hris/master'

type P = { entity: string; id: string }

function entityOf(name: string, user: CurrentUser, read = false) {
  const e = MASTER[name]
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
  try {
    const r = await execute(`DELETE FROM ${e.table} WHERE id = ?`, [id])
    if (!r.affectedRows) throw new ApiError(404, 'Data tidak ditemukan.')
  } catch (err) {
    if ((err as { code?: string }).code === 'ER_ROW_IS_REFERENCED_2') throw new ApiError(409, 'Data masih dipakai, nonaktifkan saja.')
    throw err
  }
  await audit(user.id, `hris_${params.entity}_delete`, e.table, id, null, ip)
  return ok({ id })
})
