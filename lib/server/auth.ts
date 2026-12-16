import 'server-only'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { execute, queryOne } from './db'
import { parseMenus, type HrMenu } from '../hris/menus'
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession, verifySession, type Role } from '../session-token'

export type CurrentUser = {
  id: number
  nik: string
  name: string
  email: string | null
  role: Role
  position: string | null
  phone: string | null
  department_id: number | null
  department: string | null
  shift_id: number | null
  shift_name: string | null
  shift_start: string | null
  shift_end: string | null
  late_tolerance_minutes: number | null
  must_change_password: number
  can_attend: number
  /** Menu HR dari role HRIS (admin: semua). */
  hr_menus: HrMenu[]
}

/** Boleh membuka menu HR tertentu: admin, atau pegawai dengan role yang memuat menu itu. */
export function canMenu(user: Pick<CurrentUser, 'role' | 'hr_menus'>, menu: HrMenu) {
  return user.role === 'admin' || user.hr_menus.includes(menu)
}

/** Karyawan selalu bisa absen; admin hanya bila ditandai juga sebagai karyawan. */
export function canAttend(user: Pick<CurrentUser, 'role' | 'can_attend'>) {
  return user.role === 'employee' || Boolean(user.can_attend)
}

export async function createSessionCookie(user: { id: number; role: Role; token_version: number }) {
  const token = await signSession({ sub: String(user.id), role: user.role, tv: user.token_version })
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  })
}

/** Logout: cabut sesi ini di server (bukan hanya hapus cookie), lalu hapus cookie. */
export async function revokeCurrentSession() {
  const store = await cookies()
  const session = await verifySession(store.get(SESSION_COOKIE)?.value)
  if (session?.jti) {
    const exp = session.exp ?? Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
    await execute('INSERT IGNORE INTO revoked_sessions (jti, expires_at) VALUES (?, FROM_UNIXTIME(?))', [session.jti, exp])
    await execute('DELETE FROM revoked_sessions WHERE expires_at < NOW()')
  }
  store.delete(SESSION_COOKIE)
}

/** Membaca sesi dan memastikan pengguna masih aktif & token belum dicabut. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies()
  const session = await verifySession(store.get(SESSION_COOKIE)?.value)
  if (!session) return null
  const user = await queryOne<Omit<CurrentUser, 'hr_menus'> & { token_version: number; is_active: number; hr_menus_raw: unknown }>(
    `SELECT u.id, u.nik, u.name, u.email, u.role, u.position, u.phone, u.department_id, d.name AS department,
            u.shift_id, s.name AS shift_name, s.start_time AS shift_start, s.end_time AS shift_end,
            s.late_tolerance_minutes, u.must_change_password, u.can_attend, u.token_version, u.is_active, hr.menus AS hr_menus_raw
       FROM users u
       LEFT JOIN hr_roles hr ON hr.id = u.hr_role_id
       LEFT JOIN departments d ON d.id = u.department_id
       LEFT JOIN shifts s ON s.id = u.shift_id
      WHERE u.id = ? AND NOT EXISTS (SELECT 1 FROM revoked_sessions rs WHERE rs.jti = ?)`,
    [Number(session.sub), session.jti ?? ''],
  )
  if (!user || !user.is_active || user.token_version !== session.tv || user.role !== session.role) return null
  const { token_version: _tv, is_active: _active, hr_menus_raw, ...rest } = user
  return { ...rest, hr_menus: user.role === 'admin' ? [] : parseMenus(hr_menus_raw) }
}

/** Untuk server component/layout: alihkan ke login bila tidak berhak. */
export async function requirePageRole(role: Role) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  if (user.role !== role) redirect(user.role === 'admin' ? '/admin' : '/karyawan')
  return user
}

/** Halaman absen milik admin: hanya untuk admin yang juga karyawan. */
export async function requireAdminAttendee() {
  const user = await requirePageRole('admin')
  if (!canAttend(user)) redirect('/admin')
  return user
}

/** Area HRIS: semua pengguna yang login. */
export async function requireHrisUser() {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

/** Halaman HRIS untuk menu HR tertentu (admin atau role yang diberi menu itu). */
export async function requireHrisMenu(menu: HrMenu) {
  const user = await requireHrisUser()
  if (!canMenu(user, menu)) redirect('/hris')
  return user
}

/** Halaman HRIS khusus HR/admin. */
export async function requireHrisAdmin() {
  const user = await requireHrisUser()
  if (user.role !== 'admin') redirect('/hris')
  return user
}
