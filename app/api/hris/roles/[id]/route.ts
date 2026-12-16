import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { execute } from '@/lib/server/db'
import { roleSchema, saveRoleUsers } from '@/lib/server/hris/roles'
import { softDelete } from '@/lib/server/trash'

type P = { id: string }

export const PUT = route<P>(['admin'], async ({ req, user, ip, params }) => {
  const id = parseId(params.id)
  const b = await parseBody(req, roleSchema)
  const r = await execute('UPDATE hr_roles SET name = ?, description = ?, menus = ? WHERE id = ?', [b.name, b.description, JSON.stringify(b.menus), id])
  if (!r.affectedRows) throw new ApiError(404, 'Role tidak ditemukan.')
  await saveRoleUsers(id, b.user_ids)
  await audit(user.id, 'hris_role_update', 'hr_role', id, { name: b.name, menus: b.menus, pegawai: b.user_ids.length }, ip)
  return ok({ id })
})

export const DELETE = route<P>(['admin'], async ({ user, ip, params }) => {
  const id = parseId(params.id)
  if (!(await softDelete({ table: 'hr_roles', id, kind: 'Role menu', userId: user.id, alsoNull: [{ table: 'users', column: 'hr_role_id' }] }))) throw new ApiError(404, 'Role tidak ditemukan.')
  await audit(user.id, 'hris_role_delete', 'hr_role', id, null, ip)
  return ok({ id })
})
