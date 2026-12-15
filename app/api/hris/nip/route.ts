import { z } from 'zod'
import { audit, ok, parseBody, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { nextNip, setNip } from '@/lib/server/hris/people'

/** NIP berikutnya dan pegawai aktif yang belum punya NIP. */
export const GET = route({ menu: 'pegawai' }, async () => {
  const pending = await query(
    `SELECT u.id, u.name, u.nik, d.name AS department, p.join_date FROM users u LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN employee_profiles p ON p.user_id = u.id
      WHERE u.is_active = 1 AND u.role = 'employee' AND (p.personal IS NULL OR JSON_EXTRACT(p.personal, '$.nip_altius') IS NULL)
      ORDER BY p.join_date IS NULL, p.join_date, u.name`,
  )
  return ok({ next: await nextNip(), pending })
})

const schema = z.object({ user_ids: z.array(z.number().int().positive()).min(1, 'Pilih pegawai.').max(200) })

/** Hasilkan NIP berurutan untuk pegawai terpilih. */
export const POST = route({ menu: 'pegawai' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, schema)
  const done: { user_id: number; nip: string }[] = []
  for (const id of b.user_ids) {
    const nip = await nextNip()
    await setNip(id, nip)
    done.push({ user_id: id, nip })
  }
  await audit(user.id, 'hris_nip_generate', 'user', null, { jumlah: done.length }, ip)
  return ok(done)
})
