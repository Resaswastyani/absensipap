import { z } from 'zod'
import { audit, ok, parseBody, route } from '@/lib/server/api'
import { execute } from '@/lib/server/db'
import { getSettings } from '@/lib/server/hris/payroll'

export const GET = route({ menu: 'pengaturan' }, async () => ok(await getSettings()))

const pct = z.coerce.number().min(0).max(100)
const schema = z.object({
  bpjs_kes_company: pct, bpjs_kes_employee: pct, bpjs_kes_max: z.coerce.number().min(0),
  jht_company: pct, jht_employee: pct, jkk_company: pct, jkm_company: pct,
  jp_company: pct, jp_employee: pct, jp_max: z.coerce.number().min(0),
  cutoff_day: z.coerce.number().int().min(0).max(31), work_days: z.coerce.number().int().min(1).max(31),
  overtime_divisor: z.coerce.number().min(1).max(400), umr: z.coerce.number().min(0),
})

export const PUT = route({ menu: 'pengaturan' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, schema)
  await execute('INSERT INTO payroll_settings (id, data) VALUES (1, ?) ON DUPLICATE KEY UPDATE data = VALUES(data)', [JSON.stringify(b)])
  await audit(user.id, 'hris_payroll_settings', 'payroll_settings', 1, b, ip)
  return ok(b)
})
