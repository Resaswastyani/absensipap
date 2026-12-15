import 'server-only'
import type { PoolConnection } from 'mysql2/promise'
import { PAYROLL_KIND_OF, REQUEST_TYPE_MAP, type RequestType } from '@/lib/hris/types'
import { ApiError } from '../api'
import { canMenu, type CurrentUser } from '../auth'
import { execute, pool, query, queryOne } from '../db'
import { addDays, nowJakarta } from '../time'
import { employeeCtx, parseJson, workingDates } from './core'
import { addUsed, getBalance, isAnnualLeave } from './leave'

const PREFIX: Record<string, string> = {
  koreksi_absensi: 'KA', izin_keluar: 'IK', lembur: 'LB', shift: 'SH', roster: 'RS', cuti: 'CT', izin: 'IZ',
  klaim: 'KL', estimasi_dinas: 'ED', dinas: 'DN', pinjaman: 'PJ', perubahan_data: 'PD', resign: 'RG',
  perubahan_status: 'PS', sp: 'SP', ptk: 'PK', aset: 'AS',
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const minutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }

/** Validasi input pengajuan sesuai konfigurasi jenisnya. */
export async function validateRequest(def: RequestType, input: Record<string, unknown>, isAdmin: boolean) {
  const payload: Record<string, string | number | null> = {}
  for (const f of def.fields) {
    if (f.adminOnly && !isAdmin) continue
    let v = input[f.name]
    if (typeof v === 'string') v = v.trim()
    const empty = v === undefined || v === null || v === ''
    if (empty) {
      if (f.required) throw new ApiError(422, `${f.label} wajib diisi.`)
      payload[f.name] = null
      continue
    }
    switch (f.type) {
      case 'date':
        if (typeof v !== 'string' || !DATE.test(v)) throw new ApiError(422, `${f.label} tidak valid.`)
        payload[f.name] = v; break
      case 'month':
        if (typeof v !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new ApiError(422, `${f.label} tidak valid.`)
        payload[f.name] = v; break
      case 'time':
        if (typeof v !== 'string' || !TIME.test(v)) throw new ApiError(422, `${f.label} tidak valid.`)
        payload[f.name] = v; break
      case 'number': case 'money': {
        const n = Number(v)
        if (!Number.isFinite(n) || n < 0 || n > 1e12) throw new ApiError(422, `${f.label} tidak valid.`)
        payload[f.name] = f.type === 'number' ? Math.round(n * 100) / 100 : Math.round(n); break
      }
      case 'select':
        if (f.options) {
          if (!f.options.includes(String(v))) throw new ApiError(422, `${f.label} tidak valid.`)
          payload[f.name] = String(v)
        } else if (f.name.endsWith('_id')) {
          const id = Number(v)
          if (!Number.isInteger(id) || id <= 0) throw new ApiError(422, `${f.label} tidak valid.`)
          payload[f.name] = id
        } else {
          if (f.lookup) {
            const ok = await queryOne('SELECT id FROM hr_lookups WHERE category = ? AND name = ? AND is_active = 1', [f.lookup, String(v)])
            if (!ok) throw new ApiError(422, `${f.label} tidak valid.`)
          }
          payload[f.name] = String(v).slice(0, 150)
        }
        break
      default:
        payload[f.name] = String(v).slice(0, f.type === 'textarea' ? 2000 : 255)
    }
  }

  let start: string | null = null, end: string | null = null
  if (def.dates !== 'none') {
    start = typeof input.start_date === 'string' ? input.start_date : null
    if (!start || !DATE.test(start)) throw new ApiError(422, `${def.dateLabels?.[0] ?? 'Tanggal'} wajib diisi.`)
    end = def.dates === 'range' ? (typeof input.end_date === 'string' ? input.end_date : null) : start
    if (!end || !DATE.test(end)) throw new ApiError(422, `${def.dateLabels?.[1] ?? 'Tanggal selesai'} wajib diisi.`)
    if (end < start) throw new ApiError(422, 'Tanggal selesai tidak boleh sebelum tanggal mulai.')
    if ((Date.parse(end) - Date.parse(start)) / 86400000 > 366) throw new ApiError(422, 'Rentang tanggal maksimal 1 tahun.')
  }

  // Aturan khusus per jenis
  let amount: number | null = def.amount ? Number(payload[def.amount] ?? 0) : null
  if (def.key === 'lembur') {
    let diff = minutes(String(payload.selesai)) - minutes(String(payload.mulai))
    if (diff <= 0) diff += 1440
    if (diff > 12 * 60) throw new ApiError(422, 'Durasi lembur maksimal 12 jam.')
    amount = Math.round((diff / 60) * 100) / 100
    payload.jam = amount
  }
  if (def.key === 'pinjaman') {
    const tenor = Number(payload.tenor)
    if (!Number.isInteger(tenor) || tenor < 1 || tenor > 24) throw new ApiError(422, 'Tenor 1–24 bulan.')
  }
  if (def.key === 'koreksi_absensi' && !payload.jam_masuk && !payload.jam_keluar) {
    throw new ApiError(422, 'Isi jam masuk atau jam pulang.')
  }
  return { payload, start, end, amount }
}

function summarize(def: RequestType, payload: Record<string, unknown>, days: number | null, amount: number | null) {
  const parts: string[] = []
  const first = payload.tipe_cuti ?? payload.tipe_izin ?? payload.tipe ?? payload.jenis ?? payload.kategori ?? payload.tipe_sp ?? payload.posisi ?? payload.tujuan ?? payload.data
  if (first) parts.push(String(first))
  if (days) parts.push(`${days} hari kerja`)
  if (def.key === 'lembur' && amount) parts.push(`${String(amount).replace('.', ',')} jam`)
  else if (amount && def.fields.find((f) => f.name === def.amount)?.type === 'money') parts.push('Rp ' + Math.round(amount).toLocaleString('id-ID'))
  else if (def.key === 'ptk' && amount) parts.push(`${amount} orang`)
  return parts.join(' · ').slice(0, 250)
}

type Step = { approver_id: number | null; label: string }

/** Tentukan rantai approval berdasarkan aturan (jenis khusus mengalahkan aturan umum "*"). */
async function resolveSteps(type: string, subjectId: number): Promise<Step[]> {
  const ctx = await employeeCtx(subjectId)
  const rules = await query<{ request_type: string; step: number; approver_kind: string; approver_user_id: number | null; branch_id: number | null; department_id: number | null }>(
    "SELECT request_type, step, approver_kind, approver_user_id, branch_id, department_id FROM hr_approval_rules WHERE request_type IN (?, '*') ORDER BY step",
    [type],
  )
  const specific = rules.filter((r) => r.request_type === type)
  const chosen = (specific.length ? specific : rules.filter((r) => r.request_type === '*'))
    .filter((r) => (r.branch_id == null || r.branch_id === ctx?.branch_id) && (r.department_id == null || r.department_id === ctx?.department_id))

  const steps: Step[] = []
  for (const r of chosen) {
    let id: number | null = null
    let label = ''
    if (r.approver_kind === 'atasan') {
      id = ctx?.atasan_id ?? null
      if (!id) continue
    } else if (r.approver_kind === 'atasan2') {
      const a = ctx?.atasan_id ? await employeeCtx(ctx.atasan_id) : null
      id = a?.atasan_id ?? null
      if (!id) continue
    } else if (r.approver_kind === 'user') {
      id = r.approver_user_id
      if (!id) continue
    } else {
      label = 'HR / Admin'
    }
    if (id) {
      if (id === subjectId) continue
      const u = await queryOne<{ name: string; is_active: number }>('SELECT name, is_active FROM users WHERE id = ?', [id])
      if (!u?.is_active) continue
      label = u.name
    }
    if (steps.some((s) => s.approver_id === id && s.label === label)) continue
    steps.push({ approver_id: id, label })
  }
  return steps.length ? steps : [{ approver_id: null, label: 'HR / Admin' }]
}

export async function createRequest(user: CurrentUser, typeKey: string, subjectId: number, input: Record<string, unknown>) {
  const def = REQUEST_TYPE_MAP[typeKey]
  if (!def) throw new ApiError(404, 'Jenis pengajuan tidak dikenal.')
  const isAdmin = canMenu(user, 'transaksi')
  if (def.adminOnly && !isAdmin) throw new ApiError(403, 'Pengajuan ini hanya dapat dibuat oleh HR/Admin.')
  if (def.menu && !canMenu(user, def.menu)) throw new ApiError(403, 'Anda tidak memiliki akses untuk pengajuan ini.')
  if (subjectId !== user.id && !isAdmin) throw new ApiError(403, 'Anda hanya dapat mengajukan untuk diri sendiri.')
  const subject = await employeeCtx(subjectId)
  if (!subject || !subject.is_active) throw new ApiError(404, 'Pegawai tidak ditemukan atau nonaktif.')

  const { payload, start, end, amount } = await validateRequest(def, input, isAdmin)

  // Cuti & izin: hitung hari kerja, cek saldo dan bentrok tanggal
  let days: number | null = null
  if ((def.key === 'cuti' || def.key === 'izin') && start && end) {
    const dates = await workingDates(subjectId, start, end)
    if (dates.length === 0) throw new ApiError(422, 'Rentang tanggal tidak mengandung hari kerja.')
    days = dates.length
    payload.hari_kerja = days
    const clash = await queryOne<{ request_no: string }>(
      `SELECT request_no FROM hr_requests WHERE user_id = ? AND type IN ('cuti','izin') AND status IN ('menunggu','disetujui')
         AND start_date <= ? AND end_date >= ? LIMIT 1`,
      [subjectId, end, start],
    )
    if (clash) throw new ApiError(409, `Tanggal bentrok dengan pengajuan ${clash.request_no}.`)
    if (def.key === 'cuti' && isAnnualLeave(String(payload.tipe_cuti))) {
      const bal = await getBalance(subjectId, Number(start.slice(0, 4)))
      const pending = await queryOne<{ n: number }>(
        `SELECT COALESCE(SUM(JSON_VALUE(payload, '$.hari_kerja')), 0) AS n FROM hr_requests
          WHERE user_id = ? AND type = 'cuti' AND status = 'menunggu' AND YEAR(start_date) = ? AND JSON_VALUE(payload, '$.tipe_cuti') LIKE '%ahunan%'`,
        [subjectId, Number(start.slice(0, 4))],
      )
      const available = bal.remaining - Number(pending?.n ?? 0)
      if (days > available) throw new ApiError(422, `Sisa saldo cuti ${available} hari, pengajuan ${days} hari.`)
    }
  }

  const steps = await resolveSteps(def.key, subjectId)
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const tmp = `TMP-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const [res] = await conn.execute<import('mysql2').ResultSetHeader>(
      `INSERT INTO hr_requests (request_no, type, user_id, created_by, total_steps, start_date, end_date, amount, summary, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tmp, def.key, subjectId, user.id, steps.length, start, end, amount, summarize(def, payload, days, amount), JSON.stringify(payload)],
    )
    const id = res.insertId
    const yymm = nowJakarta().date.slice(2, 7).replace('-', '')
    const no = `${PREFIX[def.key] ?? 'RQ'}-${yymm}-${String(id).padStart(4, '0')}`
    await conn.execute('UPDATE hr_requests SET request_no = ? WHERE id = ?', [no, id])
    for (const [i, s] of steps.entries()) {
      await conn.execute('INSERT INTO hr_request_steps (request_id, step, approver_id, approver_label) VALUES (?, ?, ?, ?)', [id, i + 1, s.approver_id, s.label])
    }
    await conn.commit()
    return { id, request_no: no, steps: steps.length }
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}

export type RequestRow = {
  id: number; request_no: string; type: string; user_id: number; created_by: number; status: string
  current_step: number; total_steps: number; start_date: string | null; end_date: string | null
  amount: number | null; summary: string | null; payload: unknown; created_at: string; decided_at: string | null
}

/** Setujui / tolak langkah approval yang sedang aktif. */
export async function decideRequest(user: CurrentUser, requestId: number, action: 'approve' | 'reject', note: string | null) {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [[req]] = await conn.query<(RequestRow & import('mysql2').RowDataPacket)[]>('SELECT * FROM hr_requests WHERE id = ? FOR UPDATE', [requestId])
    if (!req) throw new ApiError(404, 'Pengajuan tidak ditemukan.')
    if (req.status !== 'menunggu') throw new ApiError(409, 'Pengajuan ini sudah diproses.')
    if (req.user_id === user.id) throw new ApiError(403, 'Pengajuan milik sendiri harus disetujui orang lain.')
    const [[step]] = await conn.query<import('mysql2').RowDataPacket[]>('SELECT * FROM hr_request_steps WHERE request_id = ? AND step = ?', [requestId, req.current_step])
    const allowed = canMenu(user, 'transaksi') || (step && step.approver_id === user.id)
    if (!allowed) throw new ApiError(403, 'Anda bukan penyetuju untuk tahap ini.')
    if (action === 'reject' && !note) throw new ApiError(422, 'Sertakan alasan penolakan.')

    await conn.execute(
      'UPDATE hr_request_steps SET status = ?, note = ?, decided_by = ?, decided_at = NOW() WHERE request_id = ? AND step = ?',
      [action === 'approve' ? 'disetujui' : 'ditolak', note, user.id, requestId, req.current_step],
    )
    let status = 'menunggu'
    if (action === 'reject') {
      status = 'ditolak'
      await conn.execute("UPDATE hr_requests SET status = 'ditolak', decided_at = NOW() WHERE id = ?", [requestId])
    } else if (req.current_step < req.total_steps) {
      await conn.execute('UPDATE hr_requests SET current_step = current_step + 1 WHERE id = ?', [requestId])
    } else {
      status = 'disetujui'
      await conn.execute("UPDATE hr_requests SET status = 'disetujui', decided_at = NOW(), effect_applied = 1 WHERE id = ?", [requestId])
      await applyEffects(conn, { ...req, payload: parseJson(req.payload, {}) })
    }
    await conn.commit()
    return { status }
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}

export async function cancelRequest(user: CurrentUser, requestId: number) {
  const req = await queryOne<RequestRow>('SELECT * FROM hr_requests WHERE id = ?', [requestId])
  if (!req) throw new ApiError(404, 'Pengajuan tidak ditemukan.')
  if (req.status !== 'menunggu') throw new ApiError(409, 'Pengajuan sudah diproses.')
  if (user.role !== 'admin' && req.user_id !== user.id && req.created_by !== user.id) throw new ApiError(403, 'Tidak diizinkan.')
  const decided = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM hr_request_steps WHERE request_id = ? AND status = 'disetujui'", [requestId])
  if (Number(decided?.n) > 0 && user.role !== 'admin') throw new ApiError(409, 'Sudah disetujui sebagian, hubungi HR untuk membatalkan.')
  await execute("UPDATE hr_requests SET status = 'dibatalkan', decided_at = NOW() WHERE id = ?", [requestId])
}

/* ------------------------------------------------------------------------- */
/* Efek otomatis saat pengajuan disetujui penuh                               */
/* ------------------------------------------------------------------------- */
async function applyEffects(conn: PoolConnection, req: RequestRow & { payload: Record<string, unknown> }) {
  const p = req.payload
  const uid = req.user_id
  const note = `Pengajuan ${req.request_no}`
  const today = nowJakarta().date

  switch (req.type) {
    case 'cuti':
    case 'izin': {
      const dates = await workingDates(uid, req.start_date!, req.end_date!)
      const tipe = String(p.tipe_cuti ?? p.tipe_izin ?? '')
      const status = req.type === 'cuti' ? 'cuti' : /alpha/i.test(tipe) ? 'alpha' : /sakit/i.test(tipe) ? 'sakit' : 'izin'
      for (const d of dates) {
        await conn.execute(
          `INSERT INTO attendance (user_id, work_date, status, note) VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE status = IF(check_in_at IS NULL, VALUES(status), status), note = IF(check_in_at IS NULL, VALUES(note), note)`,
          [uid, d, status, note],
        )
      }
      if (req.type === 'cuti' && isAnnualLeave(tipe)) {
        const byYear = new Map<number, number>()
        for (const d of dates) byYear.set(Number(d.slice(0, 4)), (byYear.get(Number(d.slice(0, 4))) ?? 0) + 1)
        for (const [y, n] of byYear) await addUsed(conn, uid, y, n)
      }
      break
    }
    case 'koreksi_absensi': {
      const d = req.start_date!
      const inAt = p.jam_masuk ? `${d} ${p.jam_masuk}:00` : null
      let outAt = p.jam_keluar ? `${d} ${p.jam_keluar}:00` : null
      if (inAt && outAt && outAt < inAt) outAt = `${addDays(d, 1)} ${p.jam_keluar}:00`
      await conn.execute(
        `INSERT INTO attendance (user_id, work_date, status, check_in_at, check_out_at, note) VALUES (?, ?, 'hadir', ?, ?, ?)
         ON DUPLICATE KEY UPDATE check_in_at = COALESCE(VALUES(check_in_at), check_in_at),
           check_out_at = COALESCE(VALUES(check_out_at), check_out_at),
           status = IF(status IN ('alpha','izin','sakit','cuti'), 'hadir', status), note = VALUES(note)`,
        [uid, d, inAt, outAt, note],
      )
      break
    }
    case 'shift':
    case 'roster': {
      const off = req.type === 'roster' && p.jenis === 'OFF'
      for (let d = req.start_date!; d <= req.end_date!; d = addDays(d, 1)) {
        await conn.execute(
          `INSERT INTO shift_assignments (user_id, date, shift_id, is_off, source) VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE shift_id = VALUES(shift_id), is_off = VALUES(is_off), source = VALUES(source)`,
          [uid, d, req.type === 'shift' ? Number(p.shift_id) : null, off ? 1 : 0, req.type === 'roster' ? String(p.jenis) : note],
        )
      }
      break
    }
    case 'pinjaman': {
      const principal = Number(p.nominal), tenor = Number(p.tenor)
      const [y, m] = today.split('-').map(Number)
      const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7)
      await conn.execute('INSERT INTO loans (request_id, user_id, principal, tenor, installment, start_period) VALUES (?, ?, ?, ?, ?, ?)',
        [req.id, uid, principal, tenor, Math.ceil(principal / tenor), next])
      break
    }
    case 'resign': {
      await conn.execute('INSERT INTO employee_profiles (user_id, resign_date) VALUES (?, ?) ON DUPLICATE KEY UPDATE resign_date = VALUES(resign_date)', [uid, req.start_date])
      if (req.start_date! <= today) await conn.execute('UPDATE users SET is_active = 0, token_version = token_version + 1 WHERE id = ?', [uid])
      break
    }
    case 'perubahan_status': {
      const sets: string[] = [], vals: (number | null)[] = []
      for (const k of ['jabatan_id', 'level_id', 'branch_id', 'status_pekerjaan_id'] as const) {
        if (p[k]) { sets.push(`${k} = ?`); vals.push(Number(p[k])) }
      }
      if (p.jenis === 'Pengangkatan Tetap') { sets.push('permanent_date = ?'); vals.push(req.start_date as unknown as number) }
      if (sets.length) {
        await conn.execute('INSERT IGNORE INTO employee_profiles (user_id) VALUES (?)', [uid])
        await conn.execute(`UPDATE employee_profiles SET ${sets.join(', ')} WHERE user_id = ?`, [...vals, uid])
      }
      if (p.department_id) await conn.execute('UPDATE users SET department_id = ? WHERE id = ?', [Number(p.department_id), uid])
      if (p.jabatan_id) await conn.execute('UPDATE users u JOIN hr_lookups l ON l.id = ? SET u.position = l.name WHERE u.id = ?', [Number(p.jabatan_id), uid])
      break
    }
    case 'perubahan_data': {
      const v = String(p.nilai_baru ?? '').trim()
      const map: Record<string, string> = { 'Alamat tinggal': 'alamat_tinggal', 'Jumlah anak': 'jumlah_anak', 'Kontak darurat': 'darurat_hp', 'Pendidikan': 'institusi' }
      if (p.data === 'Nomor HP') await conn.execute('UPDATE users SET phone = ? WHERE id = ?', [v.slice(0, 30), uid])
      else if (p.data === 'Email' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) await conn.execute('UPDATE users SET email = ? WHERE id = ?', [v.toLowerCase(), uid])
      else if (p.data === 'Status menikah') {
        await conn.execute('INSERT INTO employee_profiles (user_id, marital_status) VALUES (?, ?) ON DUPLICATE KEY UPDATE marital_status = VALUES(marital_status)', [uid, v.slice(0, 30)])
      } else if (p.data === 'Rekening bank') {
        await conn.execute('INSERT INTO employee_profiles (user_id, bank_account) VALUES (?, ?) ON DUPLICATE KEY UPDATE bank_account = VALUES(bank_account)', [uid, v.slice(0, 40)])
      } else if (map[String(p.data)]) {
        await conn.execute('INSERT IGNORE INTO employee_profiles (user_id) VALUES (?)', [uid])
        await conn.execute(`UPDATE employee_profiles SET personal = JSON_SET(COALESCE(personal, '{}'), '$.${map[String(p.data)]}', ?) WHERE user_id = ?`, [v.slice(0, 500), uid])
      }
      break
    }
    case 'aset': {
      if (p.asset_id) {
        await conn.execute('UPDATE assets SET holder_id = ? WHERE id = ?', [p.jenis === 'Pengembalian' ? null : uid, Number(p.asset_id)])
      }
      break
    }
    case 'kunci_payroll':
    case 'buka_kunci_payroll': {
      const kind = PAYROLL_KIND_OF[String(p.jenis)] ?? 'gaji'
      const [[run]] = await conn.query<import('mysql2').RowDataPacket[]>('SELECT id, status FROM payroll_runs WHERE period = ? AND kind = ? FOR UPDATE', [p.periode, kind])
      if (!run) throw new ApiError(409, 'Payroll periode tersebut belum dibuat.')
      if (req.type === 'kunci_payroll') {
        if (run.status === 'terkunci') break
        if (run.status === 'draft' && kind === 'gaji') {
          // Sama seperti finalisasi: cicilan pinjaman tercatat terbayar
          await conn.execute(
            `UPDATE loans SET paid_count = paid_count + 1, status = IF(paid_count + 1 >= tenor, 'lunas', status)
              WHERE status = 'berjalan' AND start_period <= ? AND paid_count < tenor
                AND user_id IN (SELECT user_id FROM payroll_items WHERE run_id = ?)`,
            [p.periode, run.id],
          )
        }
        await conn.execute("UPDATE payroll_runs SET status = 'terkunci' WHERE id = ?", [run.id])
      } else if (run.status === 'terkunci') {
        await conn.execute("UPDATE payroll_runs SET status = 'final' WHERE id = ?", [run.id])
      }
      break
    }
    default:
      break // jenis lain cukup tercatat (laporan & payroll membaca datanya)
  }
}
