import 'server-only'
import { z } from 'zod'
import { HR_MENU_KEYS } from '@/lib/hris/menus'
import { execute } from '../db'

export const roleSchema = z.object({
  name: z.string().trim().min(1, 'Nama role wajib diisi.').max(80),
  description: z.string().trim().max(255).optional().nullable().transform((v) => v || null),
  menus: z.array(z.enum(HR_MENU_KEYS as [string, ...string[]])).max(HR_MENU_KEYS.length),
  user_ids: z.array(z.coerce.number().int().positive()).max(1000).default([]),
})

export async function saveRoleUsers(roleId: number, userIds: number[]) {
  await execute('UPDATE users SET hr_role_id = NULL WHERE hr_role_id = ?', [roleId])
  if (userIds.length) {
    // Hanya akun pegawai aktif; administrator sudah punya semua akses
    await execute(`UPDATE users SET hr_role_id = ? WHERE role = 'employee' AND is_active = 1 AND id IN (${userIds.map(() => '?').join(',')})`, [roleId, ...userIds])
  }
}
