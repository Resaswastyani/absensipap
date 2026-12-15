import { ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { HR_MENU_KEYS } from '@/lib/hris/menus'

/** Data referensi untuk form HRIS (lookup, cabang, divisi, shift, pegawai, aset). */
export const GET = route('any', async ({ user }) => {
  const isAdmin = user.role === 'admin' || user.hr_menus.length > 0
  const [lookups, branches, departments, shifts, employees, assets, locations] = await Promise.all([
    query<{ id: number; category: string; name: string; code: string | null; parent_id: number | null }>(
      'SELECT id, category, name, code, parent_id FROM hr_lookups WHERE is_active = 1 ORDER BY category, sort, name'),
    query('SELECT id, code, name FROM hr_branches WHERE is_active = 1 ORDER BY code'),
    query('SELECT id, name FROM departments ORDER BY name'),
    query('SELECT id, name, start_time, end_time, is_default FROM shifts ORDER BY is_default DESC, name'),
    query(
      `SELECT u.id, u.name, u.nik, u.position, d.name AS department FROM users u LEFT JOIN departments d ON d.id = u.department_id
        WHERE u.is_active = 1 ORDER BY u.name`),
    isAdmin
      ? query('SELECT id, code, name, holder_id FROM assets ORDER BY code')
      : query('SELECT id, code, name, holder_id FROM assets WHERE holder_id = ? OR holder_id IS NULL ORDER BY code', [user.id]),
    isAdmin ? query('SELECT id, name FROM office_locations ORDER BY name') : Promise.resolve([]),
  ])
  const grouped: Record<string, { id: number; name: string; code: string | null; parent_id: number | null }[]> = {}
  for (const l of lookups) (grouped[l.category] ??= []).push({ id: l.id, name: l.name, code: l.code, parent_id: l.parent_id })
  return ok({ lookups: grouped, branches, departments, shifts, employees, assets, locations, menus: user.role === 'admin' ? HR_MENU_KEYS : user.hr_menus })
})
