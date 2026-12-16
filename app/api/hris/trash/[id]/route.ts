import { ApiError, audit, ok, parseId, route } from '@/lib/server/api'
import { execute, queryOne } from '@/lib/server/db'
import { restoreTrash } from '@/lib/server/trash'

type P = { id: string }

/** Pulihkan data dari tempat sampah. */
export const POST = route<P>(['admin'], async ({ user, ip, params }) => {
  const id = parseId(params.id)
  const t = await queryOne<{ kind: string; label: string | null }>('SELECT kind, label FROM trash_bin WHERE id = ?', [id])
  const r = await restoreTrash(id)
  await audit(user.id, 'trash_restore', r.table, r.id, { kind: t?.kind ?? null }, ip)
  return ok(r)
})

/** Hapus permanen dari tempat sampah (tidak bisa dipulihkan lagi). */
export const DELETE = route<P>(['admin'], async ({ user, ip, params }) => {
  const id = parseId(params.id)
  const t = await queryOne<{ entity_table: string; entity_id: number; kind: string }>('SELECT entity_table, entity_id, kind FROM trash_bin WHERE id = ?', [id])
  if (!t) throw new ApiError(404, 'Data di tempat sampah tidak ditemukan.')
  await execute('DELETE FROM trash_bin WHERE id = ?', [id])
  await audit(user.id, 'trash_purge', t.entity_table, Number(t.entity_id), { kind: t.kind }, ip)
  return ok({ id })
})
