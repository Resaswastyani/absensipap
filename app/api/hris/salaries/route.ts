import { z } from 'zod'
import { audit, ok, parseBody, route } from '@/lib/server/api'
import { execute, query } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'

/** Daftar gaji pegawai (struktur gaji) & keanggotaan payroll bulanan. */
export const GET = route({ menu: 'payroll' }, async () => {
  const rows = await query<{ components: unknown }>(
    `SELECT u.id AS user_id, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, u.name, d.name AS department,
            j.name AS jabatan, sk.name AS status_kerja, s.user_id IS NOT NULL AS has_salary, s.base_salary, s.components, s.bpjs_enabled,
            s.in_payroll, s.bpjs_kes_base, s.bpjs_tk_base, s.overtime_rate, p.ptkp_status, p.bank_account IS NOT NULL AND p.bank_account <> '' AS has_bank
       FROM users u LEFT JOIN employee_salaries s ON s.user_id = u.id LEFT JOIN employee_profiles p ON p.user_id = u.id
       LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN hr_lookups j ON j.id = p.jabatan_id LEFT JOIN hr_lookups sk ON sk.id = p.status_pekerjaan_id
      WHERE u.is_active = 1 AND u.role = 'employee' ORDER BY nik`,
  )
  return ok(rows.map((r) => {
    const comps = parseJson<{ amount: number; kind?: string }[]>(r.components, [])
    const { components: _c, ...rest } = r
    return { ...rest, tunjangan: comps.filter((c) => (c.kind ?? 'pendapatan') === 'pendapatan').reduce((t, c) => t + Number(c.amount || 0), 0) }
  }))
})

const schema = z.object({ user_ids: z.array(z.number().int().positive()).min(1).max(1000), in_payroll: z.boolean() })

/** Setup user payroll: masukkan / keluarkan pegawai dari payroll bulanan. */
export const PATCH = route({ menu: 'payroll' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, schema)
  const ph = b.user_ids.map(() => '?').join(',')
  // Pegawai tanpa struktur gaji dibuatkan struktur kosong agar bisa ikut payroll
  if (b.in_payroll) await execute(`INSERT IGNORE INTO employee_salaries (user_id, base_salary, bpjs_enabled, in_payroll) SELECT id, 0, 0, 1 FROM users WHERE id IN (${ph})`, b.user_ids)
  await execute(`UPDATE employee_salaries SET in_payroll = ? WHERE user_id IN (${ph})`, [b.in_payroll ? 1 : 0, ...b.user_ids])
  await audit(user.id, 'hris_payroll_members', 'employee_salary', null, { jumlah: b.user_ids.length, in_payroll: b.in_payroll }, ip)
  return ok({ updated: b.user_ids.length })
})
