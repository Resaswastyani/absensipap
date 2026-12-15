import 'server-only'
import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { ApiError } from '../api'
import { execute, query, queryOne } from '../db'

/** NIP format PAP/Altius: 5 digit berurutan (00001, 00002, ...). */
export async function nextNip() {
  const rows = await query<{ nip: string | null }>(
    `SELECT JSON_UNQUOTE(JSON_EXTRACT(personal, '$.nip_altius')) AS nip FROM employee_profiles WHERE JSON_EXTRACT(personal, '$.nip_altius') IS NOT NULL
     UNION ALL SELECT nik FROM users`,
  )
  let max = 0
  for (const r of rows) if (r.nip && /^\d{5}$/.test(r.nip)) max = Math.max(max, Number(r.nip))
  return String(max + 1).padStart(5, '0')
}

export async function setNip(userId: number, nip: string) {
  const clash = await queryOne<{ user_id: number }>(
    "SELECT user_id FROM employee_profiles WHERE JSON_UNQUOTE(JSON_EXTRACT(personal, '$.nip_altius')) = ? AND user_id <> ?", [nip, userId])
  if (clash) throw new ApiError(409, `NIP ${nip} sudah dipakai pegawai lain.`)
  await execute('INSERT IGNORE INTO employee_profiles (user_id) VALUES (?)', [userId])
  await execute("UPDATE employee_profiles SET personal = JSON_SET(COALESCE(personal, '{}'), '$.nip_altius', ?) WHERE user_id = ?", [nip, userId])
}

export type NewEmployee = {
  name: string; nip?: string | null; email?: string | null; phone?: string | null; department_id?: number | null; position?: string | null
  gender?: 'L' | 'P' | null; join_date?: string | null; jabatan_id?: number | null; level_id?: number | null; status_pekerjaan_id?: number | null
  branch_id?: number | null; atasan_id?: number | null
}

/** Pegawai baru dicatat sebagai pegawai khusus HRIS (belum bisa login); akun absensi diaktifkan dari aplikasi Absensi. */
export async function createEmployee(e: NewEmployee) {
  const nip = e.nip || (await nextNip())
  if (await queryOne('SELECT id FROM users WHERE nik = ?', [nip])) throw new ApiError(409, `NIK/NIP ${nip} sudah terdaftar.`)
  if (e.email && (await queryOne('SELECT id FROM users WHERE email = ?', [e.email]))) throw new ApiError(409, 'Email sudah dipakai akun lain.')
  const hash = await bcrypt.hash(randomBytes(24).toString('base64'), 10)
  const r = await execute(
    `INSERT INTO users (nik, email, name, password_hash, role, department_id, position, phone, is_active, must_change_password, hris_only)
     VALUES (?, ?, ?, ?, 'employee', ?, ?, ?, 1, 1, 1)`,
    [nip, e.email || null, e.name, hash, e.department_id ?? null, e.position ?? null, e.phone ?? null],
  )
  const id = r.insertId
  await execute(
    `INSERT INTO employee_profiles (user_id, gender, join_date, jabatan_id, level_id, status_pekerjaan_id, branch_id, atasan_id, personal)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, JSON_OBJECT('nip_altius', ?))`,
    [id, e.gender ?? null, e.join_date ?? null, e.jabatan_id ?? null, e.level_id ?? null, e.status_pekerjaan_id ?? null, e.branch_id ?? null, e.atasan_id ?? null, nip],
  )
  return { id, nip }
}

/** Cari pegawai dari NIP (NIP Altius) atau NIK akun. */
export async function userByNip(nip: string) {
  const v = nip.trim()
  if (!v) return null
  return queryOne<{ id: number; name: string }>(
    `SELECT u.id, u.name FROM users u LEFT JOIN employee_profiles p ON p.user_id = u.id
      WHERE u.is_active = 1 AND (u.nik = ? OR JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')) = ? OR (? REGEXP '^[0-9]+$' AND JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')) = LPAD(?, 5, '0')))
      LIMIT 1`,
    [v, v, v, v],
  )
}
