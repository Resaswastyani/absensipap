import { z } from 'zod'
import { REQUEST_TYPE_MAP } from '@/lib/hris/types'
import { ApiError, audit, ok, parseBody, route } from '@/lib/server/api'
import { canMenu } from '@/lib/server/auth'
import { execute, queryOne } from '@/lib/server/db'
import { createEmployee, userByNip } from '@/lib/server/hris/people'
import { createRequest, validateRequest } from '@/lib/server/hris/requests'

const schema = z.object({
  jenis: z.enum(['pegawai', 'absensi', 'shift', 'lembur']),
  rows: z.array(z.record(z.string(), z.string().max(2000))).min(1, 'File kosong.').max(2000, 'Maksimal 2.000 baris per unggahan.'),
  simpan: z.boolean().default(false),
})
const MENU = { pegawai: 'pegawai', absensi: 'transaksi', shift: 'jadwal', lembur: 'transaksi' } as const
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

/** Tanggal dari Excel: 2026-12-01, 01/12/2026, 1-12-2026. */
function toDate(v = '') {
  const s = v.trim()
  if (DATE.test(s)) return s
  const m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null
}
function toTime(v = '') {
  const m = v.trim().match(/^(\d{1,2})[:.](\d{2})/)
  if (!m) return null
  const t = `${m[1].padStart(2, '0')}:${m[2]}`
  return TIME.test(t) ? t : null
}
const g = (r: Record<string, string>, ...keys: string[]) => {
  for (const k of keys) { const v = r[k]; if (v != null && String(v).trim() !== '') return String(v).trim() }
  return ''
}

type Result = { baris: number; ok: boolean; pesan: string }

/**
 * Unggah data massal seperti di Altius: data pegawai, absensi, shift 1 bulan, pengajuan lembur (SPL).
 * simpan=false hanya memeriksa (pratinjau); simpan=true menulis baris yang valid.
 */
export const POST = route('any', async ({ req, user, ip }) => {
  const b = await parseBody(req, schema)
  if (!canMenu(user, MENU[b.jenis])) throw new ApiError(403, 'Anda tidak memiliki akses.')
  const results: Result[] = []
  const shifts = b.jenis === 'shift' ? await import('@/lib/server/db').then((m) => m.query<{ id: number; name: string }>('SELECT id, name FROM shifts')) : []

  for (const [i, r] of b.rows.entries()) {
    const baris = i + 2 // baris 1 = judul kolom
    try {
      if (b.jenis === 'pegawai') {
        const name = g(r, 'nama', 'name')
        if (name.length < 2) throw new ApiError(422, 'Nama wajib diisi.')
        const nip = g(r, 'nip')
        if (nip && (await userByNip(nip))) throw new ApiError(409, `NIP ${nip} sudah terdaftar.`)
        const dept = g(r, 'divisi', 'departemen')
        const department = dept ? await queryOne<{ id: number }>('SELECT id FROM departments WHERE name = ?', [dept]) : null
        if (dept && !department) throw new ApiError(422, `Divisi "${dept}" tidak ditemukan.`)
        const jab = g(r, 'jabatan')
        const jabatan = jab ? await queryOne<{ id: number }>("SELECT id FROM hr_lookups WHERE category = 'jabatan' AND name = ?", [jab]) : null
        const join = g(r, 'tanggal_masuk', 'tgl_masuk', 'join_date')
        const joinDate = join ? toDate(join) : null
        if (join && !joinDate) throw new ApiError(422, 'Tanggal masuk tidak valid.')
        const gender = g(r, 'jenis_kelamin', 'jk').toUpperCase().slice(0, 1)
        const email = g(r, 'email')
        if (email && !z.string().email().safeParse(email).success) throw new ApiError(422, 'Email tidak valid.')
        if (b.simpan) {
          const c = await createEmployee({ name, nip: nip || null, email: email || null, phone: g(r, 'hp', 'telepon') || null, department_id: department?.id ?? null,
            position: jab || null, jabatan_id: jabatan?.id ?? null, join_date: joinDate, gender: gender === 'L' || gender === 'P' ? gender : null })
          results.push({ baris, ok: true, pesan: `${name} ditambahkan (NIP ${c.nip}).` })
        } else results.push({ baris, ok: true, pesan: `${name} siap ditambahkan${nip ? ` (NIP ${nip})` : ' (NIP otomatis)'}.` })
        continue
      }

      const u = await userByNip(g(r, 'nip', 'nik'))
      if (!u) throw new ApiError(404, `NIP "${g(r, 'nip', 'nik')}" tidak ditemukan.`)
      const date = toDate(g(r, 'tanggal', 'date'))
      if (!date) throw new ApiError(422, 'Tanggal tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).')

      if (b.jenis === 'absensi') {
        const masuk = g(r, 'jam_masuk', 'masuk') ? toTime(g(r, 'jam_masuk', 'masuk')) : null
        const pulang = g(r, 'jam_pulang', 'pulang', 'jam_keluar') ? toTime(g(r, 'jam_pulang', 'pulang', 'jam_keluar')) : null
        const st = (g(r, 'status') || 'hadir').toLowerCase()
        if (!['hadir', 'terlambat', 'izin', 'sakit', 'cuti', 'alpha'].includes(st)) throw new ApiError(422, 'Status harus hadir/terlambat/izin/sakit/cuti/alpha.')
        if ((st === 'hadir' || st === 'terlambat') && !masuk) throw new ApiError(422, 'Jam masuk wajib untuk status hadir.')
        if (b.simpan) {
          const inAt = masuk ? `${date} ${masuk}:00` : null
          let outAt = pulang ? `${date} ${pulang}:00` : null
          if (inAt && outAt && outAt < inAt) outAt = new Date(Date.parse(`${date}T${pulang}:00Z`) + 86400000).toISOString().slice(0, 19).replace('T', ' ')
          await execute(
            `INSERT INTO attendance (user_id, work_date, status, check_in_at, check_out_at, note) VALUES (?, ?, ?, ?, ?, 'Upload absensi HRIS')
             ON DUPLICATE KEY UPDATE status = VALUES(status), check_in_at = COALESCE(VALUES(check_in_at), check_in_at),
               check_out_at = COALESCE(VALUES(check_out_at), check_out_at), note = VALUES(note)`,
            [u.id, date, st, inAt, outAt],
          )
        }
        results.push({ baris, ok: true, pesan: `${u.name} · ${date} · ${st}${masuk ? ` ${masuk}` : ''}${pulang ? `–${pulang}` : ''}` })
      } else if (b.jenis === 'shift') {
        const name = g(r, 'shift', 'jadwal')
        const off = /^(off|libur)$/i.test(name)
        const s = off ? null : shifts.find((x) => x.name.toLowerCase() === name.toLowerCase())
        if (!off && !s) throw new ApiError(422, `Shift "${name}" tidak ditemukan.`)
        if (b.simpan) {
          await execute(
            `INSERT INTO shift_assignments (user_id, date, shift_id, is_off, source) VALUES (?, ?, ?, ?, 'upload')
             ON DUPLICATE KEY UPDATE shift_id = VALUES(shift_id), is_off = VALUES(is_off), source = VALUES(source)`,
            [u.id, date, s?.id ?? null, off ? 1 : 0],
          )
        }
        results.push({ baris, ok: true, pesan: `${u.name} · ${date} · ${off ? 'OFF' : s!.name}` })
      } else {
        const input = { start_date: date, tipe_lembur: g(r, 'tipe', 'tipe_lembur') || 'Hari Kerja', mulai: toTime(g(r, 'mulai')) ?? '', selesai: toTime(g(r, 'selesai')) ?? '', uraian: g(r, 'uraian', 'pekerjaan') || 'Upload SPL' }
        if (b.simpan) {
          const c = await createRequest(user, 'lembur', u.id, input)
          results.push({ baris, ok: true, pesan: `${u.name} · ${date} · pengajuan ${(c as { request_no?: string }).request_no ?? 'lembur'} dibuat` })
        } else {
          const v = await validateRequest(REQUEST_TYPE_MAP.lembur, input, true)
          results.push({ baris, ok: true, pesan: `${u.name} · ${date} · ${v.amount} jam` })
        }
      }
    } catch (e) {
      results.push({ baris, ok: false, pesan: e instanceof ApiError ? e.message : 'Gagal diproses.' })
      if (!(e instanceof ApiError)) console.error('[upload]', e)
    }
  }
  const valid = results.filter((r) => r.ok).length
  if (b.simpan) await audit(user.id, `hris_upload_${b.jenis}`, null, null, { baris: b.rows.length, berhasil: valid }, ip)
  return ok({ total: results.length, valid, results })
})
