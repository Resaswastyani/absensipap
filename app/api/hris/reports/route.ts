import { NextResponse } from 'next/server'
import { REQUEST_TYPE_MAP } from '@/lib/hris/types'
import { ApiError, ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { canMenu } from '@/lib/server/auth'
import { monthRange, nowJakarta } from '@/lib/server/time'
import { buildXlsx } from '@/lib/server/xlsx'

type Col = { key: string; label: string; kind?: 'number' | 'money' | 'date' }
type Report = { title: string; columns: Col[]; sql: string; params: (m: { start: string; end: string; mStart: string; mEnd: string }) => (string | number)[]
  /** Laporan berbasis periode payroll (bulan): tidak mendukung harian/rentang tanggal. */
  monthly?: boolean }

const REQ_BASE = `FROM hr_requests r JOIN users u ON u.id = r.user_id LEFT JOIN departments d ON d.id = u.department_id`

const REPORTS: Record<string, Report> = {
  rekap_absensi: {
    title: 'Rekap Absensi',
    columns: [
      { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' },
      { key: 'hadir', label: 'Hadir', kind: 'number' }, { key: 'terlambat', label: 'Terlambat', kind: 'number' },
      { key: 'menit_terlambat', label: 'Menit telat', kind: 'number' }, { key: 'izin', label: 'Izin', kind: 'number' },
      { key: 'sakit', label: 'Sakit', kind: 'number' }, { key: 'cuti', label: 'Cuti', kind: 'number' }, { key: 'alpha', label: 'Alpha', kind: 'number' },
    ],
    sql: `SELECT COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, u.name, d.name AS department,
            COALESCE(SUM(a.status = 'hadir'), 0) AS hadir, COALESCE(SUM(a.status = 'terlambat'), 0) AS terlambat, COALESCE(SUM(a.late_minutes), 0) AS menit_terlambat,
            COALESCE(SUM(a.status = 'izin'), 0) AS izin, COALESCE(SUM(a.status = 'sakit'), 0) AS sakit, COALESCE(SUM(a.status = 'cuti'), 0) AS cuti, COALESCE(SUM(a.status = 'alpha'), 0) AS alpha
          FROM users u LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN employee_profiles p ON p.user_id = u.id
          LEFT JOIN attendance a ON a.user_id = u.id AND a.work_date BETWEEN ? AND ?
          WHERE u.is_active = 1 AND (u.role = 'employee' OR u.can_attend = 1)
            AND (u.hris_only = 0 OR EXISTS (SELECT 1 FROM attendance x WHERE x.user_id = u.id AND x.work_date BETWEEN ? AND ?))
          GROUP BY u.id ORDER BY nik`,
    params: ({ start, end }) => [start, end, start, end],
  },
  cuti_izin: {
    title: 'Laporan Cuti & Izin',
    columns: [
      { key: 'request_no', label: 'No.' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' }, { key: 'jenis', label: 'Jenis' },
      { key: 'tipe', label: 'Tipe' }, { key: 'start_date', label: 'Mulai', kind: 'date' }, { key: 'end_date', label: 'Selesai', kind: 'date' },
      { key: 'hari', label: 'Hari kerja', kind: 'number' }, { key: 'status', label: 'Status' },
    ],
    sql: `SELECT r.request_no, u.name, d.name AS department, IF(r.type = 'cuti', 'Cuti', 'Izin') AS jenis,
            COALESCE(JSON_VALUE(r.payload, '$.tipe_cuti'), JSON_VALUE(r.payload, '$.tipe_izin')) AS tipe,
            r.start_date, r.end_date, JSON_VALUE(r.payload, '$.hari_kerja') AS hari, r.status
          ${REQ_BASE} WHERE r.type IN ('cuti','izin') AND r.start_date <= ? AND r.end_date >= ? ORDER BY r.start_date, u.name`,
    params: ({ start, end }) => [end, start],
  },
  lembur: {
    title: 'Laporan Lembur',
    columns: [
      { key: 'request_no', label: 'No.' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' }, { key: 'start_date', label: 'Tanggal', kind: 'date' },
      { key: 'tipe', label: 'Tipe' }, { key: 'mulai', label: 'Mulai' }, { key: 'selesai', label: 'Selesai' }, { key: 'amount', label: 'Jam', kind: 'number' }, { key: 'status', label: 'Status' },
    ],
    sql: `SELECT r.request_no, u.name, d.name AS department, r.start_date, JSON_VALUE(r.payload, '$.tipe_lembur') AS tipe,
            JSON_VALUE(r.payload, '$.mulai') AS mulai, JSON_VALUE(r.payload, '$.selesai') AS selesai, r.amount, r.status
          ${REQ_BASE} WHERE r.type = 'lembur' AND r.start_date BETWEEN ? AND ? ORDER BY r.start_date, u.name`,
    params: ({ start, end }) => [start, end],
  },
  keuangan: {
    title: 'Klaim & Perjalanan Dinas',
    columns: [
      { key: 'request_no', label: 'No.' }, { key: 'name', label: 'Nama' }, { key: 'jenis', label: 'Jenis' }, { key: 'summary', label: 'Ringkasan' },
      { key: 'start_date', label: 'Tanggal', kind: 'date' }, { key: 'amount', label: 'Nominal', kind: 'money' }, { key: 'status', label: 'Status' },
    ],
    sql: `SELECT r.request_no, u.name, r.type AS jenis, r.summary, r.start_date, r.amount, r.status
          ${REQ_BASE} WHERE r.type IN ('klaim','estimasi_dinas','dinas','pinjaman') AND DATE(r.created_at) BETWEEN ? AND ? ORDER BY r.created_at`,
    params: ({ start, end }) => [start, end],
  },
  pengajuan: {
    title: 'Semua Pengajuan',
    columns: [
      { key: 'request_no', label: 'No.' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' }, { key: 'jenis', label: 'Jenis' },
      { key: 'summary', label: 'Ringkasan' }, { key: 'created_at', label: 'Diajukan', kind: 'date' }, { key: 'status', label: 'Status' },
    ],
    sql: `SELECT r.request_no, u.name, d.name AS department, r.type AS jenis, r.summary, r.created_at, r.status
          ${REQ_BASE} WHERE DATE(r.created_at) BETWEEN ? AND ? ORDER BY r.created_at`,
    params: ({ start, end }) => [start, end],
  },
  pegawai: {
    title: 'Data Pegawai',
    columns: [
      { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' }, { key: 'jabatan', label: 'Jabatan' },
      { key: 'branch', label: 'Kantor' }, { key: 'status_kerja', label: 'Status' }, { key: 'join_date', label: 'Bergabung', kind: 'date' },
      { key: 'contract_end', label: 'Akhir kontrak', kind: 'date' }, { key: 'atasan', label: 'Atasan' },
    ],
    sql: `SELECT u.nik, u.name, d.name AS department, COALESCE(j.name, u.position) AS jabatan, b.name AS branch, sk.name AS status_kerja,
            p.join_date, p.contract_end, a.name AS atasan
          FROM users u LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN employee_profiles p ON p.user_id = u.id
          LEFT JOIN hr_lookups j ON j.id = p.jabatan_id LEFT JOIN hr_branches b ON b.id = p.branch_id
          LEFT JOIN hr_lookups sk ON sk.id = p.status_pekerjaan_id LEFT JOIN users a ON a.id = p.atasan_id
          WHERE u.is_active = 1 AND ? <> '' AND ? <> '' ORDER BY u.name`,
    params: ({ start, end }) => [start, end],
  },
  payroll: {
    title: 'Rekap Payroll',
    columns: [
      { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' }, { key: 'gross', label: 'Gaji Bruto', kind: 'money' },
      { key: 'potongan', label: 'Potongan', kind: 'money' }, { key: 'bpjs_employee', label: 'BPJS pegawai', kind: 'money' },
      { key: 'bpjs_company', label: 'BPJS perusahaan', kind: 'money' }, { key: 'pph21', label: 'PPh21', kind: 'money' }, { key: 'thp', label: 'Gaji Diterima', kind: 'money' },
    ],
    sql: `SELECT COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, u.name, d.name AS department, SUM(i.gross) AS gross, SUM(i.deductions + i.bpjs_employee) AS potongan,
            SUM(i.bpjs_employee) AS bpjs_employee, SUM(i.bpjs_company) AS bpjs_company, SUM(i.pph21) AS pph21, SUM(i.thp) AS thp
          FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id JOIN users u ON u.id = i.user_id LEFT JOIN departments d ON d.id = u.department_id
          LEFT JOIN employee_profiles p ON p.user_id = u.id
          WHERE r.period BETWEEN ? AND ? AND r.kind = 'gaji' GROUP BY u.id ORDER BY nik`,
    params: ({ mStart, mEnd }) => [mStart, mEnd],
    monthly: true,
  },
}

const NIP = "COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik)"

/** Laporan per jenis pengajuan (seperti menu Laporan di Altius). */
function requestReport(title: string, types: string[]): Report {
  return {
    title,
    columns: [
      { key: 'request_no', label: 'No.' }, { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' },
      ...(types.length > 1 ? [{ key: 'jenis', label: 'Jenis' }] : []),
      { key: 'summary', label: 'Ringkasan' }, { key: 'start_date', label: 'Mulai', kind: 'date' as const }, { key: 'end_date', label: 'Selesai', kind: 'date' as const },
      { key: 'amount', label: 'Nilai', kind: 'number' as const }, { key: 'status', label: 'Status' },
    ],
    sql: `SELECT r.request_no, ${NIP} AS nik, u.name, d.name AS department, r.type AS jenis, r.summary, r.start_date, r.end_date, r.amount, r.status
          ${REQ_BASE} LEFT JOIN employee_profiles p ON p.user_id = u.id
          WHERE r.type IN (${types.map((t) => `'${t}'`).join(',')}) AND ((r.start_date <= ? AND COALESCE(r.end_date, r.start_date) >= ?) OR (r.start_date IS NULL AND DATE(r.created_at) BETWEEN ? AND ?))
          ORDER BY COALESCE(r.start_date, DATE(r.created_at)), u.name`,
    params: ({ start, end }) => [end, start, start, end],
  }
}

Object.assign(REPORTS, {
  lap_cuti: requestReport('Laporan Cuti Pegawai', ['cuti']),
  lap_izin: requestReport('Laporan Izin Pegawai', ['izin']),
  lap_izin_keluar: requestReport('Laporan Izin Keluar Kantor', ['izin_keluar']),
  lap_klaim: requestReport('Laporan Klaim Pegawai', ['klaim']),
  lap_dinas: requestReport('Laporan Dinas Pegawai', ['estimasi_dinas', 'dinas']),
  lap_sp: requestReport('Laporan Surat Peringatan', ['sp']),
  lap_status: requestReport('Laporan Perubahan Status', ['perubahan_status']),
  lap_resign: requestReport('Laporan Pengunduran Diri', ['resign']),
  lap_mainpower: requestReport('Laporan Man Power', ['mainpower', 'ptk']),
  kunjungan: {
    title: 'Laporan Kunjungan Pegawai',
    columns: [
      { key: 'date', label: 'Tanggal', kind: 'date' }, { key: 'name', label: 'Pegawai' }, { key: 'store', label: 'Toko' },
      { key: 'time_in', label: 'Datang' }, { key: 'time_out', label: 'Pulang' }, { key: 'result', label: 'Hasil' }, { key: 'note', label: 'Catatan' },
    ],
    sql: `SELECT v.date, u.name, CONCAT(s.code, ' · ', s.name) AS store, TIME_FORMAT(v.time_in, '%H:%i') AS time_in, TIME_FORMAT(v.time_out, '%H:%i') AS time_out, v.result, v.note
          FROM store_visits v JOIN users u ON u.id = v.user_id JOIN stores s ON s.id = v.store_id WHERE v.date BETWEEN ? AND ? ORDER BY v.date, u.name`,
    params: ({ start, end }) => [start, end],
  },
  shift: {
    title: 'Laporan Shift Karyawan',
    columns: [
      { key: 'date', label: 'Tanggal', kind: 'date' }, { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'department', label: 'Divisi' },
      { key: 'shift', label: 'Shift' }, { key: 'jam', label: 'Jam' }, { key: 'source', label: 'Sumber' },
    ],
    sql: `SELECT a.date, u.nik, u.name, d.name AS department, IF(a.is_off, 'OFF', s.name) AS shift,
            IF(a.is_off, '', CONCAT(TIME_FORMAT(s.start_time, '%H:%i'), '–', TIME_FORMAT(s.end_time, '%H:%i'))) AS jam, a.source
          FROM shift_assignments a JOIN users u ON u.id = a.user_id LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN shifts s ON s.id = a.shift_id
          WHERE a.date BETWEEN ? AND ? ORDER BY a.date, u.name`,
    params: ({ start, end }) => [start, end],
  },
  pendapatan: {
    title: 'Laporan Pendapatan & Potongan Tambahan',
    columns: [
      { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'period', label: 'Periode' }, { key: 'kind', label: 'Jenis' }, { key: 'item', label: 'Keterangan' },
      { key: 'amount', label: 'Nominal', kind: 'money' },
    ],
    sql: `SELECT ${NIP} AS nik, u.name, a.period, a.kind, a.name AS item, a.amount FROM payroll_adjustments a JOIN users u ON u.id = a.user_id
          LEFT JOIN employee_profiles p ON p.user_id = u.id WHERE a.period BETWEEN ? AND ? AND a.amount <> 0 ORDER BY a.period, nik, a.kind`,
    params: ({ mStart, mEnd }) => [mStart, mEnd],
    monthly: true,
  },
  pph21: {
    title: 'Proses PPh21',
    columns: [
      { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'npwp', label: 'NPWP' }, { key: 'ptkp', label: 'PTKP' },
      { key: 'jenis', label: 'Jenis' }, { key: 'gross', label: 'Penghasilan bruto', kind: 'money' }, { key: 'pph21', label: 'PPh21', kind: 'money' },
    ],
    sql: `SELECT ${NIP} AS nik, u.name, p.npwp, COALESCE(p.ptkp_status, 'TK/0') AS ptkp, UPPER(r.kind) AS jenis, SUM(i.gross) AS gross, SUM(i.pph21) AS pph21
          FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id JOIN users u ON u.id = i.user_id LEFT JOIN employee_profiles p ON p.user_id = u.id
          WHERE r.period BETWEEN ? AND ? GROUP BY u.id, r.kind ORDER BY nik, r.kind`,
    params: ({ mStart, mEnd }) => [mStart, mEnd],
    monthly: true,
  },
  bpjs: {
    title: 'Proses BPJS',
    columns: [
      { key: 'nik', label: 'NIP' }, { key: 'name', label: 'Nama' }, { key: 'no_kes', label: 'No. BPJS Kes' }, { key: 'no_tk', label: 'No. BPJS TK' },
      { key: 'kes', label: 'Kesehatan (pegawai)', kind: 'money' }, { key: 'jht', label: 'JHT (pegawai)', kind: 'money' },
      { key: 'jp', label: 'JP (pegawai)', kind: 'money' }, { key: 'bpjs_employee', label: 'Total pegawai', kind: 'money' },
      { key: 'bpjs_company', label: 'Total perusahaan', kind: 'money' },
    ],
    sql: `SELECT ${NIP} AS nik, u.name, p.bpjs_kesehatan AS no_kes, p.bpjs_ketenagakerjaan AS no_tk,
            SUM(IF(JSON_VALUE(i.details, '$.bpjs[0].name') = 'BPJS Kesehatan', JSON_VALUE(i.details, '$.bpjs[0].amount'), 0)) AS kes,
            SUM(IF(JSON_VALUE(i.details, '$.bpjs[1].name') = 'BPJS JHT', JSON_VALUE(i.details, '$.bpjs[1].amount'), 0)) AS jht,
            SUM(IF(JSON_VALUE(i.details, '$.bpjs[2].name') = 'BPJS JP', JSON_VALUE(i.details, '$.bpjs[2].amount'), 0)) AS jp,
            SUM(i.bpjs_employee) AS bpjs_employee, SUM(i.bpjs_company) AS bpjs_company
          FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id JOIN users u ON u.id = i.user_id LEFT JOIN employee_profiles p ON p.user_id = u.id
          WHERE r.period BETWEEN ? AND ? AND r.kind = 'gaji' AND (i.bpjs_employee > 0 OR i.bpjs_company > 0) GROUP BY u.id ORDER BY nik`,
    params: ({ mStart, mEnd }) => [mStart, mEnd],
    monthly: true,
  },
} satisfies Record<string, Report>)

const dayLabel = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }
const monthName = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }
const validDate = (d: string | null): d is string => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d)

/**
 * Periode laporan: ?period=day&date=YYYY-MM-DD | range&from=..&to=.. | month&month=YYYY-MM (bawaan) | year&year=YYYY.
 * Laporan payroll (monthly) memakai bulan penuh: harian/rentang dibulatkan ke bulan-bulan yang tercakup.
 */
function parsePeriod(sp: URLSearchParams, monthly: boolean) {
  const kind = sp.get('period') ?? 'month'
  let start: string, end: string, label: string, slug: string
  if (kind === 'year') {
    const y = sp.get('year') ?? nowJakarta().date.slice(0, 4)
    if (!/^\d{4}$/.test(y)) throw new ApiError(400, 'Tahun tidak valid.')
    start = `${y}-01-01`; end = `${y}-12-31`; label = `Tahun ${y}`; slug = y
  } else if (kind === 'day') {
    const d = sp.get('date')
    if (!validDate(d)) throw new ApiError(400, 'Tanggal tidak valid.')
    start = end = d; label = dayLabel(d); slug = d
  } else if (kind === 'range') {
    const a = sp.get('from'), b = sp.get('to')
    if (!validDate(a) || !validDate(b)) throw new ApiError(400, 'Rentang tanggal tidak valid.')
    if (a > b) throw new ApiError(400, 'Tanggal awal harus sebelum tanggal akhir.')
    if ((Date.parse(b) - Date.parse(a)) / 86400000 > 366) throw new ApiError(400, 'Rentang tanggal maksimal 1 tahun.')
    start = a; end = b; label = a === b ? dayLabel(a) : `${dayLabel(a)} – ${dayLabel(b)}`; slug = `${a}_${b}`
  } else {
    const m = sp.get('month') ?? nowJakarta().date.slice(0, 7)
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw new ApiError(400, 'Bulan tidak valid.')
    ;({ start, end } = monthRange(m)); label = monthName(m); slug = m
  }
  if (monthly && (kind === 'day' || kind === 'range')) {
    const a = start.slice(0, 7), b = end.slice(0, 7)
    label = a === b ? monthName(a) : `${monthName(a)} – ${monthName(b)}`
  }
  return { start, end, label, slug }
}

function csvCell(v: unknown) {
  const s = v == null ? '' : String(v)
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s // cegah formula injection di Excel
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const GET = route('any', async ({ req, user }) => {
  const sp = req.nextUrl.searchParams
  const key = sp.get('type') ?? ''
  const payrollReport = ['payroll', 'pph21', 'bpjs', 'pendapatan'].includes(key)
  if (!canMenu(user, 'laporan') && !(payrollReport && canMenu(user, 'payroll'))) throw new ApiError(403, 'Anda tidak memiliki akses.')
  const rep = REPORTS[key]
  if (!rep) {
    if (key === '') return ok(Object.entries(REPORTS).map(([k, r]) => ({ key: k, title: r.title })))
    throw new ApiError(404, 'Laporan tidak ditemukan.')
  }
  const { start, end, label, slug } = parsePeriod(sp, !!rep.monthly)
  const rows = (await query<Record<string, unknown>>(rep.sql, rep.params({ start, end, mStart: start.slice(0, 7), mEnd: end.slice(0, 7) }))).map((r) =>
    'jenis' in r && typeof r.jenis === 'string' && REQUEST_TYPE_MAP[r.jenis] ? { ...r, jenis: REQUEST_TYPE_MAP[r.jenis].label } : r)

  if (sp.get('format') === 'xlsx') {
    const buf = buildXlsx(rep.title, `${rep.title} — ${key === 'pegawai' ? 'per ' + dayLabel(nowJakarta().date) : label} · PT Pandawa Amerta Packindo`,
      rep.columns.map((c) => ({ label: c.label, kind: c.kind })), rows.map((r) => rep.columns.map((c) => r[c.key])))
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${key}-${slug}.xlsx"`,
        'Cache-Control': 'no-store',
      },
    })
  }
  if (sp.get('format') === 'csv') {
    const lines = [rep.columns.map((c) => csvCell(c.label)).join(';'), ...rows.map((r) => rep.columns.map((c) => csvCell(r[c.key])).join(';'))]
    return new NextResponse('﻿' + lines.join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${key}-${slug}.csv"`,
        'Cache-Control': 'no-store',
      },
    })
  }
  return ok({ title: rep.title, columns: rep.columns, rows, start, end, label, monthly: !!rep.monthly })
})
