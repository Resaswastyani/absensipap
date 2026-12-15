import { z } from 'zod'
import { ApiError, audit, ok, parseBody, route } from '@/lib/server/api'
import { pool, query } from '@/lib/server/db'
import { addDays, monthRange, nowJakarta } from '@/lib/server/time'
import { canMenu } from '@/lib/server/auth'

/** Jadwal kerja per bulan (roster). Admin: semua; pegawai: milik sendiri. */
export const GET = route('any', async ({ req, user }) => {
  const month = req.nextUrl.searchParams.get('month') ?? nowJakarta().date.slice(0, 7)
  if (!/^\d{4}-\d{2}$/.test(month)) throw new ApiError(400, 'Bulan tidak valid.')
  const { start, end } = monthRange(month)
  const isAdmin = canMenu(user, 'jadwal')
  const dept = Number(req.nextUrl.searchParams.get('department')) || null
  const users = await query<{ id: number }>(
    `SELECT u.id, u.name, u.nik, d.name AS department, s.name AS default_shift FROM users u
       LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN shifts s ON s.id = u.shift_id
      WHERE u.is_active = 1 AND (u.role = 'employee' OR u.can_attend = 1) ${isAdmin ? (dept ? 'AND u.department_id = ?' : '') : 'AND u.id = ?'}
      ORDER BY u.name`,
    isAdmin ? (dept ? [dept] : []) : [user.id],
  )
  const ids = users.map((u) => u.id)
  const cells = ids.length
    ? await query(
        `SELECT a.user_id, a.date, a.shift_id, a.is_off, a.source, s.name AS shift_name, s.start_time, s.end_time FROM shift_assignments a
           LEFT JOIN shifts s ON s.id = a.shift_id WHERE a.date BETWEEN ? AND ? AND a.user_id IN (${ids.map(() => '?').join(',')})`,
        [start, end, ...ids],
      )
    : []
  const holidays = await query('SELECT date, name FROM holidays WHERE date BETWEEN ? AND ?', [start, end])
  return ok({ month, start, end, users, cells, holidays })
})

const schema = z.object({
  user_ids: z.array(z.number().int().positive()).min(1, 'Pilih pegawai.').max(500),
  start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mode: z.enum(['shift', 'off', 'wfh', 'clear']),
  shift_id: z.number().int().positive().optional().nullable(),
  weekdays: z.array(z.number().int().min(1).max(7)).optional(),
})

export const PUT = route({ menu: 'jadwal' }, async ({ req, user, ip }) => {
  const b = await parseBody(req, schema)
  if (b.end < b.start) throw new ApiError(422, 'Tanggal selesai tidak boleh sebelum tanggal mulai.')
  if ((Date.parse(b.end) - Date.parse(b.start)) / 86400000 > 92) throw new ApiError(422, 'Maksimal 3 bulan sekali atur.')
  if (b.mode === 'shift' && !b.shift_id) throw new ApiError(422, 'Pilih shift.')
  const days = new Set(b.weekdays?.length ? b.weekdays : [1, 2, 3, 4, 5, 6, 7])
  const conn = await pool.getConnection()
  let n = 0
  try {
    await conn.beginTransaction()
    for (let d = b.start; d <= b.end; d = addDays(d, 1)) {
      const dow = new Date(`${d}T00:00:00Z`).getUTCDay() || 7
      if (!days.has(dow)) continue
      for (const uid of b.user_ids) {
        if (b.mode === 'clear') await conn.execute('DELETE FROM shift_assignments WHERE user_id = ? AND date = ?', [uid, d])
        else await conn.execute(
          `INSERT INTO shift_assignments (user_id, date, shift_id, is_off, source) VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE shift_id = VALUES(shift_id), is_off = VALUES(is_off), source = VALUES(source)`,
          [uid, d, b.mode === 'shift' ? b.shift_id! : null, b.mode === 'off' ? 1 : 0, b.mode === 'wfh' ? 'WFH' : b.mode === 'off' ? 'OFF' : 'Roster'],
        )
        n++
      }
    }
    await conn.commit()
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
  await audit(user.id, 'hris_roster_update', 'shift_assignments', null, { ...b, cells: n }, ip)
  return ok({ updated: n })
})
