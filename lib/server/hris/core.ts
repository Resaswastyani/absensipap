import 'server-only'
import { query, queryOne } from '../db'
import { addDays } from '../time'

/** MariaDB menyimpan JSON sebagai LONGTEXT → mysql2 mengembalikan string. */
export function parseJson<T = Record<string, unknown>>(v: unknown, fallback: T): T {
  if (v == null) return fallback
  if (typeof v === 'string') {
    try { return JSON.parse(v) as T } catch { return fallback }
  }
  return v as T
}

export async function holidaysBetween(start: string, end: string) {
  const rows = await query<{ date: string; cuts_leave: number }>('SELECT date, cuts_leave FROM holidays WHERE date BETWEEN ? AND ?', [start, end])
  return new Map(rows.map((r) => [r.date, Boolean(r.cuts_leave)]))
}

/** Hari kerja pengguna (1=Senin … 7=Minggu) dari shift-nya; default Senin–Jumat. */
export async function workDaysOf(userId: number) {
  const row = await queryOne<{ work_days: string | null }>(
    `SELECT COALESCE(s.work_days, d.work_days) AS work_days
       FROM users u LEFT JOIN shifts s ON s.id = u.shift_id
       LEFT JOIN shifts d ON d.is_default = 1
      WHERE u.id = ? LIMIT 1`,
    [userId],
  )
  const set = new Set((row?.work_days || '1,2,3,4,5').split(',').map((x) => Number(x.trim())).filter(Boolean))
  return set.size ? set : new Set([1, 2, 3, 4, 5])
}

const isoDow = (date: string) => { const d = new Date(`${date}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d }

/** Daftar hari kerja di rentang (tanpa hari libur nasional & hari non-kerja). */
export async function workingDates(userId: number, start: string, end: string) {
  const [days, holidays] = await Promise.all([workDaysOf(userId), holidaysBetween(start, end)])
  const out: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (days.has(isoDow(d)) && !holidays.has(d)) out.push(d)
    if (out.length > 400) break
  }
  return out
}

export type EmployeeCtx = { id: number; name: string; role: string; atasan_id: number | null; department_id: number | null; branch_id: number | null; is_active: number }

export async function employeeCtx(userId: number) {
  return queryOne<EmployeeCtx>(
    `SELECT u.id, u.name, u.role, u.is_active, u.department_id, p.atasan_id, p.branch_id
       FROM users u LEFT JOIN employee_profiles p ON p.user_id = u.id WHERE u.id = ?`,
    [userId],
  )
}

export function rupiah(n: number) {
  return 'Rp ' + Math.round(n).toLocaleString('id-ID')
}
