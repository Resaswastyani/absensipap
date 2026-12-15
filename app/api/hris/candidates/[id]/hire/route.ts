import { randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { ApiError, audit, ok, parseBody, parseId, route } from '@/lib/server/api'
import { pool, queryOne } from '@/lib/server/db'
import { nowJakarta } from '@/lib/server/time'

type P = { id: string }

/** Usulan NIP berikutnya: PAP-YYMM-NNN. */
async function suggestNik() {
  const prefix = `PAP${nowJakarta().date.slice(2, 7).replace('-', '')}`
  const last = await queryOne<{ nik: string }>('SELECT nik FROM users WHERE nik LIKE ? ORDER BY nik DESC LIMIT 1', [`${prefix}%`])
  const seq = last ? Number(last.nik.slice(prefix.length)) + 1 : 1
  return `${prefix}${String(seq).padStart(3, '0')}`
}

export const GET = route<P>({ menu: 'rekrutmen' }, async () => ok({ nik: await suggestNik() }))

const schema = z.object({
  nik: z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9._-]+$/, 'NIP hanya huruf, angka, titik, strip.'),
  email: z.union([z.string().trim().toLowerCase().email('Email tidak valid.'), z.literal('')]).optional(),
  department_id: z.number().int().positive().nullable().optional(),
  join_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status_pekerjaan_id: z.number().int().positive().nullable().optional(),
})

/** Kandidat diterima → buat akun pegawai + profil. Kata sandi diatur IT lewat menu Karyawan. */
export const POST = route<P>({ menu: 'rekrutmen' }, async ({ req, user, ip, params }) => {
  const id = parseId(params.id)
  const b = await parseBody(req, schema)
  const c = await queryOne<{ name: string; phone: string | null; position: string | null; hired_user_id: number | null }>(
    'SELECT name, phone, position, hired_user_id FROM candidates WHERE id = ?', [id])
  if (!c) throw new ApiError(404, 'Kandidat tidak ditemukan.')
  if (c.hired_user_id) throw new ApiError(409, 'Kandidat sudah dibuatkan akun.')
  const hash = await bcrypt.hash(randomBytes(24).toString('base64url'), 12)
  const conn = await pool.getConnection()
  let userId = 0
  try {
    await conn.beginTransaction()
    const [r] = await conn.execute<import('mysql2').ResultSetHeader>(
      `INSERT INTO users (nik, name, email, role, department_id, position, phone, password_hash, must_change_password, is_active)
       VALUES (?, ?, ?, 'employee', ?, ?, ?, ?, 0, 1)`,
      [b.nik, c.name, b.email || null, b.department_id ?? null, c.position, c.phone, hash],
    )
    userId = r.insertId
    await conn.execute('INSERT INTO employee_profiles (user_id, join_date, status_pekerjaan_id) VALUES (?, ?, ?)', [userId, b.join_date, b.status_pekerjaan_id ?? null])
    await conn.execute("UPDATE candidates SET stage = 'diterima', hired_user_id = ? WHERE id = ?", [userId, id])
    await conn.commit()
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
  await audit(user.id, 'hris_candidate_hire', 'user', userId, { candidate: id, nik: b.nik }, ip)
  return ok({ user_id: userId }, { status: 201 })
})
