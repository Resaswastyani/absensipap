import { NextResponse } from 'next/server'
import { REQUEST_TYPE_MAP } from '@/lib/hris/types'
import { ApiError, ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'
import { monthRange, nowJakarta } from '@/lib/server/time'

type Col = { key: string; label: string; kind?: 'number' | 'money' | 'date' }
type Report = { title: string; columns: Col[]; sql: string; params: (m: { start: string; end: string; month: string }) => (string | number)[] }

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
    sql: `SELECT u.nik, u.name, d.name AS department,
            SUM(a.status = 'hadir') AS hadir, SUM(a.status = 'terlambat') AS terlambat, COALESCE(SUM(a.late_minutes), 0) AS menit_terlambat,
            SUM(a.status = 'izin') AS izin, SUM(a.status = 'sakit') AS sakit, SUM(a.status = 'cuti') AS cuti, SUM(a.status = 'alpha') AS alpha
          FROM users u LEFT JOIN departments d ON d.id = u.department_id
          LEFT JOIN attendance a ON a.user_id = u.id AND a.work_date BETWEEN ? AND ?
          WHERE u.is_active = 1 AND u.hris_only = 0 AND (u.role = 'employee' OR u.can_attend = 1) GROUP BY u.id ORDER BY u.name`,
    params: ({ start, end }) => [start, end],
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
    sql: `SELECT COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, u.name, d.name AS department, i.gross, i.deductions + i.bpjs_employee AS potongan, i.bpjs_employee, i.bpjs_company, i.pph21, i.thp
          FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id JOIN users u ON u.id = i.user_id LEFT JOIN departments d ON d.id = u.department_id
          LEFT JOIN employee_profiles p ON p.user_id = u.id
          WHERE r.period = ? AND r.kind = 'gaji' ORDER BY nik`,
    params: ({ month }) => [month],
  },
}

function csvCell(v: unknown) {
  const s = v == null ? '' : String(v)
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s // cegah formula injection di Excel
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const GET = route({ menu: 'laporan' }, async ({ req }) => {
  const sp = req.nextUrl.searchParams
  const key = sp.get('type') ?? ''
  const rep = REPORTS[key]
  if (!rep) {
    if (key === '') return ok(Object.entries(REPORTS).map(([k, r]) => ({ key: k, title: r.title })))
    throw new ApiError(404, 'Laporan tidak ditemukan.')
  }
  const month = sp.get('month') ?? nowJakarta().date.slice(0, 7)
  if (!/^\d{4}-\d{2}$/.test(month)) throw new ApiError(400, 'Bulan tidak valid.')
  const { start, end } = monthRange(month)
  const rows = (await query<Record<string, unknown>>(rep.sql, rep.params({ start, end, month }))).map((r) =>
    'jenis' in r && typeof r.jenis === 'string' && REQUEST_TYPE_MAP[r.jenis] ? { ...r, jenis: REQUEST_TYPE_MAP[r.jenis].label } : r)

  if (sp.get('format') === 'csv') {
    const lines = [rep.columns.map((c) => csvCell(c.label)).join(';'), ...rows.map((r) => rep.columns.map((c) => csvCell(r[c.key])).join(';'))]
    return new NextResponse('﻿' + lines.join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${key}-${month}.csv"`,
        'Cache-Control': 'no-store',
      },
    })
  }
  return ok({ title: rep.title, columns: rep.columns, rows, month })
})
