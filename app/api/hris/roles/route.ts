import { audit, ok, parseBody, route } from '@/lib/server/api'
import { execute, query } from '@/lib/server/db'
import { parseMenus } from '@/lib/hris/menus'
import { roleSchema, saveRoleUsers } from '@/lib/server/hris/roles'

/** Daftar role HRIS beserta pegawai pemegangnya. Hanya administrator. */
export const GET = route(['admin'], async () => {
  const roles = await query<{ id: number; name: string; description: string | null; menus: unknown }>('SELECT id, name, description, menus FROM hr_roles ORDER BY name')
  const users = await query<{ id: number; name: string; nik: string; hr_role_id: number }>(
    "SELECT id, name, nik, hr_role_id FROM users WHERE hr_role_id IS NOT NULL AND role = 'employee' ORDER BY name")
  return ok(roles.map((r) => ({ ...r, menus: parseMenus(r.menus), users: users.filter((u) => u.hr_role_id === r.id).map(({ id, name, nik }) => ({ id, name, nik })) })))
})

export const POST = route(['admin'], async ({ req, user, ip }) => {
  const b = await parseBody(req, roleSchema)
  const r = await execute('INSERT INTO hr_roles (name, description, menus) VALUES (?, ?, ?)', [b.name, b.description, JSON.stringify(b.menus)])
  await saveRoleUsers(r.insertId, b.user_ids)
  await audit(user.id, 'hris_role_create', 'hr_role', r.insertId, { name: b.name, menus: b.menus, pegawai: b.user_ids.length }, ip)
  return ok({ id: r.insertId }, { status: 201 })
})
