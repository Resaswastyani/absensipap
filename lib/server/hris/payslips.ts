import 'server-only'
import { ApiError, audit } from '@/lib/server/api'
import { canMenu, type CurrentUser } from '@/lib/server/auth'
import { query } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'

export type SlipLine = { name: string; amount: number; benefit?: boolean }
export type SlipData = {
  name: string; nik: string | null; department: string | null
  jabatan?: string | null; branch?: string | null; company_address?: string | null; bank?: string | null; account_tail?: string | null
  period: string; kind: string; pay_date: string | null
  gross: number; pph21: number; thp: number
  details: { earnings?: SlipLine[]; deductions?: SlipLine[]; bpjs?: SlipLine[]; bpjs_company?: number; window?: { start: string; end: string } }
}

type Row = Omit<SlipData, 'details'> & { details: unknown; user_id: number; status: string }

const SELECT = `SELECT i.user_id, u.name, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, d.name AS department,
    jb.name AS jabatan, br.name AS branch, bk.name AS bank, RIGHT(REPLACE(p.bank_account, ' ', ''), 4) AS account_tail,
    COALESCE((SELECT h.address FROM hr_branches h WHERE h.name LIKE '%PANDAWA%' AND h.address <> '' ORDER BY h.id LIMIT 1), br.address) AS company_address,
    r.period, r.kind, r.pay_date, r.status, i.gross, i.pph21, i.thp, i.details
  FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id JOIN users u ON u.id = i.user_id
  LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN employee_profiles p ON p.user_id = u.id
  LEFT JOIN hr_lookups jb ON jb.id = p.jabatan_id LEFT JOIN hr_lookups bk ON bk.id = p.bank_id LEFT JOIN hr_branches br ON br.id = p.branch_id`

/**
 * Ambil slip untuk diekspor/dicetak, dengan cek akses:
 * item → pemilik slip (payroll final/terkunci) atau pengelola payroll; run → pengelola payroll saja.
 */
export async function loadSlips(user: CurrentUser, q: { item?: number; run?: number }, ip: string, via: 'xlsx' | 'pdf'): Promise<SlipData[]> {
  const isPayroll = canMenu(user, 'payroll')
  let rows: Row[]
  if (q.run) {
    if (!isPayroll) throw new ApiError(403, 'Anda tidak memiliki akses.')
    rows = await query<Row>(`${SELECT} WHERE i.run_id = ? ORDER BY nik`, [q.run])
    if (!rows.length) throw new ApiError(404, 'Tidak ada slip pada payroll ini.')
    await audit(user.id, via === 'pdf' ? 'hris_payslip_print' : 'hris_payslip_export', 'payroll_run', q.run, { slips: rows.length }, ip)
  } else {
    rows = q.item ? await query<Row>(`${SELECT} WHERE i.id = ?`, [q.item]) : []
    const r = rows[0]
    const own = r && r.user_id === user.id && ['final', 'terkunci'].includes(r.status)
    if (!r || (!own && !isPayroll)) throw new ApiError(404, 'Slip gaji tidak ditemukan.')
  }
  return rows.map(({ user_id: _u, status: _s, ...r }) => ({ ...r, details: parseJson(r.details, {}) as SlipData['details'] }))
}

/** Rincian pendapatan & potongan — sama persis dengan slip di aplikasi. */
export function slipLines(d: SlipData) {
  const det = d.details ?? {}
  const benefit = (det.earnings ?? []).find((x) => x.benefit)
  const earnings = (det.earnings ?? []).filter((x) => Number(x.amount))
  const deductions: SlipLine[] = [
    ...(det.bpjs ?? []),
    ...(Number(d.pph21) ? [{ name: 'PPh21', amount: Number(d.pph21) }] : []),
    ...(det.deductions ?? []),
    ...(benefit ? [{ name: benefit.name, amount: benefit.amount }] : []),
  ].filter((x) => Number(x.amount))
  const totalDed = deductions.reduce((t, x) => t + Number(x.amount), 0)
  const bpjsCompanyNote = det.bpjs_company && !benefit ? Number(det.bpjs_company) : 0
  return { earnings, deductions, totalDed, bpjsCompanyNote }
}

export const SLIP_KIND: Record<string, string> = { gaji: 'Slip Gaji', thr: 'Slip THR', bonus: 'Slip Bonus' }
export const monthLabel = (p: string) => { const [y, m] = p.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }
export const dateLabel = (d: string) => { const [y, m, day] = d.slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }

/** Angka → kata (Bahasa Indonesia), untuk "terbilang" pada slip. */
export function terbilang(n: number): string {
  const w = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']
  const f = (x: number): string => {
    if (x < 12) return w[x]
    if (x < 20) return `${f(x - 10)} belas`
    if (x < 100) return `${f(Math.floor(x / 10))} puluh ${f(x % 10)}`
    if (x < 200) return `seratus ${f(x - 100)}`
    if (x < 1000) return `${f(Math.floor(x / 100))} ratus ${f(x % 100)}`
    if (x < 2000) return `seribu ${f(x - 1000)}`
    if (x < 1e6) return `${f(Math.floor(x / 1000))} ribu ${f(x % 1000)}`
    if (x < 1e9) return `${f(Math.floor(x / 1e6))} juta ${f(x % 1e6)}`
    if (x < 1e12) return `${f(Math.floor(x / 1e9))} miliar ${f(x % 1e9)}`
    return `${f(Math.floor(x / 1e12))} triliun ${f(x % 1e12)}`
  }
  const v = Math.round(Math.abs(n))
  const t = v === 0 ? 'nol' : f(v).replace(/\s+/g, ' ').trim()
  const s = `${n < 0 ? 'minus ' : ''}${t} rupiah`
  return s.charAt(0).toUpperCase() + s.slice(1)
}
