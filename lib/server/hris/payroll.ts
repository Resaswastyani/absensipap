import 'server-only'
import { ApiError } from '../api'
import { execute, pool, query, queryOne } from '../db'
import { monthRange } from '../time'
import { parseJson } from './core'

export type PayrollSettings = {
  bpjs_kes_company: number; bpjs_kes_employee: number; bpjs_kes_max: number
  jht_company: number; jht_employee: number; jkk_company: number; jkm_company: number
  jp_company: number; jp_employee: number; jp_max: number
  cutoff_day: number; work_days: number; overtime_divisor: number; umr: number
}

export async function getSettings(): Promise<PayrollSettings> {
  const row = await queryOne<{ data: unknown }>('SELECT data FROM payroll_settings WHERE id = 1')
  return parseJson<PayrollSettings>(row?.data, {} as PayrollSettings)
}

/** Periode payroll berbasis tanggal cut-off: (cutoff+1 bulan lalu) s.d. cutoff bulan ini. */
export function payrollWindow(period: string, cutoff: number) {
  if (!cutoff || cutoff >= 28) return monthRange(period)
  const [y, m] = period.split('-').map(Number)
  const end = new Date(Date.UTC(y, m - 1, cutoff)).toISOString().slice(0, 10)
  const start = new Date(Date.UTC(y, m - 2, cutoff + 1)).toISOString().slice(0, 10)
  return { start, end }
}

const PTKP: Record<string, number> = {
  'TK/0': 54_000_000, 'TK/1': 58_500_000, 'TK/2': 63_000_000, 'TK/3': 67_500_000,
  'K/0': 58_500_000, 'K/1': 63_000_000, 'K/2': 67_500_000, 'K/3': 72_000_000,
}

/** PPh21 tarif progresif (UU HPP) atas PKP setahun. */
function progressiveTax(pkp: number) {
  const brackets: [number, number][] = [[60_000_000, 0.05], [250_000_000, 0.15], [500_000_000, 0.25], [5_000_000_000, 0.3], [Infinity, 0.35]]
  let tax = 0, prev = 0
  for (const [limit, rate] of brackets) {
    if (pkp <= prev) break
    tax += (Math.min(pkp, limit) - prev) * rate
    prev = limit
  }
  return tax
}

/** Upah lembur per Kepmenakertrans 102/2004 (dibulatkan per jam penuh/parsial). */
function overtimePay(hours: number, holiday: boolean, hourly: number) {
  if (hours <= 0) return 0
  let mult = 0
  if (!holiday) mult = Math.min(hours, 1) * 1.5 + Math.max(0, hours - 1) * 2
  else mult = Math.min(hours, 8) * 2 + Math.min(Math.max(0, hours - 8), 1) * 3 + Math.max(0, hours - 9) * 4
  return mult * hourly
}

type Line = { name: string; amount: number; taxable?: boolean; benefit?: boolean }
type Comp = { code?: string; name: string; amount: number; kind?: 'pendapatan' | 'potongan'; taxable?: boolean }

/** Hitung (ulang) payroll gaji untuk satu periode. Hanya boleh pada status draft. */
export async function computePayroll(period: string, kind: 'gaji' | 'thr' | 'bonus', userId: number) {
  const s = await getSettings()
  const run = await queryOne<{ id: number; status: string }>('SELECT id, status FROM payroll_runs WHERE period = ? AND kind = ?', [period, kind])
  if (run && run.status !== 'draft') throw new ApiError(409, 'Payroll periode ini sudah final/terkunci.')

  // Ikut dihitung: punya struktur gaji, atau (gaji bulanan) punya pendapatan tambahan di periode ini
  const employees = await query<{ id: number; name: string; base_salary: number | null; overtime_rate: number | null; components: unknown; bpjs_enabled: number | null; in_payroll: number | null; bpjs_kes_base: number | null; bpjs_tk_base: number | null; ptkp_status: string | null; join_date: string | null }>(
    `SELECT u.id, u.name, s.base_salary, s.overtime_rate, s.components, s.bpjs_enabled, s.in_payroll, s.bpjs_kes_base, s.bpjs_tk_base, p.ptkp_status, p.join_date
       FROM users u
       LEFT JOIN employee_salaries s ON s.user_id = u.id
       LEFT JOIN employee_profiles p ON p.user_id = u.id
      WHERE u.is_active = 1 AND (u.role = 'employee' OR u.can_attend = 1)
        AND IF(? = 'bonus',
          EXISTS (SELECT 1 FROM payroll_bonuses b WHERE b.user_id = u.id AND b.period = ?),
          (s.user_id IS NOT NULL AND (s.in_payroll = 1 OR s.base_salary > 0)) OR (? = 'gaji' AND EXISTS (SELECT 1 FROM payroll_adjustments a WHERE a.user_id = u.id AND a.period = ? AND a.kind = 'pendapatan')))
      ORDER BY u.name`,
    [kind, period, kind, period],
  )
  const { start, end } = payrollWindow(period, Number(s.cutoff_day))

  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    let runId = run?.id
    if (!runId) {
      const [r] = await conn.execute<import('mysql2').ResultSetHeader>('INSERT INTO payroll_runs (period, kind, created_by) VALUES (?, ?, ?)', [period, kind, userId])
      runId = r.insertId
    }
    await conn.execute('DELETE FROM payroll_items WHERE run_id = ?', [runId])
    const totals = { pegawai: 0, gross: 0, potongan: 0, bpjs_pegawai: 0, bpjs_perusahaan: 0, pph21: 0, thp: 0 }

    for (const e of employees) {
      const base = Number(e.base_salary ?? 0)
      const comps = parseJson<Comp[]>(e.components, [])
      const earnings: Line[] = [{ name: kind === 'thr' ? 'THR' : kind === 'bonus' ? 'Bonus' : 'Gaji pokok', amount: 0, taxable: true }]
      const deductions: Line[] = []
      const fixedAllowance = comps.filter((c) => (c.kind ?? 'pendapatan') === 'pendapatan').reduce((sum, c) => sum + Number(c.amount || 0), 0)

      if (kind === 'bonus') {
        const b = await queryOne<{ amount: number; note: string | null }>('SELECT amount, note FROM payroll_bonuses WHERE user_id = ? AND period = ?', [e.id, period])
        earnings[0].amount = Math.round(Number(b?.amount ?? 0))
        if (b?.note) earnings[0].name = `Bonus (${b.note})`
      } else if (kind === 'thr') {
        // THR: 1x (gaji pokok + tunjangan tetap), prorata bila masa kerja < 12 bulan
        const months = e.join_date ? Math.max(0, (Date.parse(end) - Date.parse(e.join_date)) / (30.4375 * 86400000)) : 12
        if (months < 1) continue
        earnings[0].amount = Math.round((base + fixedAllowance) * Math.min(1, months / 12))
      } else {
        earnings[0].amount = base
        for (const c of comps) {
          const line = { name: c.name, amount: Math.round(Number(c.amount || 0)), taxable: c.taxable !== false }
          if ((c.kind ?? 'pendapatan') === 'potongan') deductions.push(line)
          else earnings.push(line)
        }
        // Lembur disetujui di periode
        const ot = await query<{ amount: number; payload: unknown }>(
          // Lembur hasil impor Altius sudah dibayar lewat pendapatan yang diunggah di Altius
          "SELECT amount, payload FROM hr_requests WHERE user_id = ? AND type = 'lembur' AND status = 'disetujui' AND start_date BETWEEN ? AND ? AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.sumber')), '') <> 'Altius'",
          [e.id, start, end],
        )
        const hourly = Number(e.overtime_rate) || (base + fixedAllowance) / Number(s.overtime_divisor || 173)
        let otPay = 0, otHours = 0
        for (const o of ot) {
          const tipe = String(parseJson<Record<string, unknown>>(o.payload, {}).tipe_lembur ?? '')
          otHours += Number(o.amount)
          otPay += overtimePay(Number(o.amount), /libur/i.test(tipe), hourly)
        }
        if (otPay > 0) earnings.push({ name: `Lembur (${otHours.toLocaleString('id-ID')} jam)`, amount: Math.round(otPay), taxable: true })
        // Penyesuaian periode
        const adj = await query<{ kind: string; name: string; amount: number; taxable: number }>('SELECT kind, name, amount, taxable FROM payroll_adjustments WHERE user_id = ? AND period = ?', [e.id, period])
        for (const a of adj) (a.kind === 'potongan' ? deductions : earnings).push({ name: a.name, amount: Math.round(Number(a.amount)), taxable: Boolean(a.taxable) })
        // Cicilan pinjaman
        const loans = await query<{ id: number; installment: number; principal: number; tenor: number; paid_count: number }>(
          "SELECT id, installment, principal, tenor, paid_count FROM loans WHERE user_id = ? AND status = 'berjalan' AND start_period <= ? AND paid_count < tenor",
          [e.id, period],
        )
        for (const l of loans) {
          const last = l.paid_count + 1 === l.tenor
          const amt = last ? Number(l.principal) - Number(l.installment) * (l.tenor - 1) : Number(l.installment)
          deductions.push({ name: `Cicilan pinjaman (${l.paid_count + 1}/${l.tenor})`, amount: Math.round(amt), taxable: false })
        }
      }

      // Baris bernilai 0 (mis. gaji pokok pegawai upah harian) tidak ditampilkan di slip
      for (let i = earnings.length - 1; i >= 0; i--) if (!earnings[i].amount) earnings.splice(i, 1)
      const gross = earnings.reduce((t, x) => t + x.amount, 0)
      const taxableGross = earnings.filter((x) => x.taxable !== false).reduce((t, x) => t + x.amount, 0)

      // BPJS (tidak dihitung untuk THR)
      let bpjsEmp = 0, bpjsCo = 0, pph21 = 0
      const bpjsLines: Line[] = []
      const ptkp = PTKP[e.ptkp_status ?? 'TK/0'] ?? PTKP['TK/0']
      if (kind === 'gaji' && e.bpjs_enabled !== 0) {
        const wage = base + fixedAllowance
        // Upah dasar BPJS bisa diatur terpisah per pegawai
        // Bila salah satu upah dasar diisi, yang kosong berarti tidak ikut program itu
        const custom = e.bpjs_kes_base != null || e.bpjs_tk_base != null
        const kesWage = custom ? Number(e.bpjs_kes_base ?? 0) : wage
        const tkWage = custom ? Number(e.bpjs_tk_base ?? 0) : wage
        const kesBase = Math.min(kesWage, Number(s.bpjs_kes_max) || kesWage)
        const jpBase = Math.min(tkWage, Number(s.jp_max) || tkWage)
        const r = Math.round
        const kesE = r(kesBase * Number(s.bpjs_kes_employee) / 100), kesC = r(kesBase * Number(s.bpjs_kes_company) / 100)
        const jhtE = r(tkWage * Number(s.jht_employee) / 100), jhtC = r(tkWage * Number(s.jht_company) / 100)
        const jpE = r(jpBase * Number(s.jp_employee) / 100), jpC = r(jpBase * Number(s.jp_company) / 100)
        const jkk = r(tkWage * Number(s.jkk_company) / 100), jkm = r(tkWage * Number(s.jkm_company) / 100)
        bpjsEmp = kesE + jhtE + jpE
        bpjsCo = kesC + jhtC + jpC + jkk + jkm
        bpjsLines.push({ name: 'BPJS Kesehatan', amount: Math.round(kesE) }, { name: 'BPJS JHT', amount: Math.round(jhtE) }, { name: 'BPJS JP', amount: Math.round(jpE) })
        // PPh21 metode disetahunkan
        const brutoBulan = taxableGross + kesC + jkk + jkm
        const biayaJabatan = Math.min(brutoBulan * 0.05, 500_000)
        const nettoTahun = (brutoBulan - biayaJabatan - jhtE - jpE) * 12
        const pkp = Math.max(0, Math.floor((nettoTahun - ptkp) / 1000) * 1000)
        pph21 = Math.round(progressiveTax(pkp) / 12)
      } else if (kind === 'thr' || kind === 'bonus') {
        // PPh21 THR/bonus = selisih pajak setahun dengan dan tanpa THR
        const annual = (base + fixedAllowance) * 12
        const net = (bruto: number) => bruto - Math.min(bruto * 0.05, 6_000_000)
        const pkpOf = (bruto: number) => Math.max(0, Math.floor((net(bruto) - ptkp) / 1000) * 1000)
        pph21 = Math.max(0, Math.round(progressiveTax(pkpOf(annual + taxableGross)) - progressiveTax(pkpOf(annual))))
      }

      // Pegawai hanya dari penyesuaian (bukan anggota payroll) dilewati bila nihil
      if (gross === 0 && bpjsEmp === 0 && !e.in_payroll) continue
      // Seperti Altius: bruto memuat iuran BPJS yang ditanggung perusahaan
      if (bpjsCo > 0) earnings.push({ name: 'BPJS ditanggung perusahaan', amount: bpjsCo, taxable: false, benefit: true })
      const grossAll = gross + bpjsCo
      const otherDeductions = deductions.reduce((t, x) => t + x.amount, 0)
      const thp = gross - otherDeductions - bpjsEmp - pph21
      const details = { earnings, deductions, bpjs: bpjsLines, bpjs_company: bpjsCo, pph21, window: { start, end } }
      await conn.execute(
        'INSERT INTO payroll_items (run_id, user_id, gross, deductions, bpjs_employee, bpjs_company, pph21, thp, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [runId, e.id, grossAll, otherDeductions, bpjsEmp, bpjsCo, pph21, thp, JSON.stringify(details)],
      )
      totals.pegawai++; totals.gross += grossAll; totals.potongan += otherDeductions; totals.bpjs_pegawai += bpjsEmp
      totals.bpjs_perusahaan += bpjsCo; totals.pph21 += pph21; totals.thp += thp
    }
    await conn.execute('UPDATE payroll_runs SET totals = ? WHERE id = ?', [JSON.stringify(totals), runId])
    await conn.commit()
    return { runId, totals }
  } catch (e) {
    await conn.rollback()
    throw e
  } finally {
    conn.release()
  }
}

/** Finalisasi: cicilan pinjaman tercatat terbayar. Kunci: tidak bisa dihitung ulang. */
export async function setRunStatus(runId: number, status: 'final' | 'terkunci' | 'draft') {
  const run = await queryOne<{ id: number; status: string; period: string; kind: string }>('SELECT id, status, period, kind FROM payroll_runs WHERE id = ?', [runId])
  if (!run) throw new ApiError(404, 'Payroll tidak ditemukan.')
  if (run.status === 'terkunci' && status !== 'terkunci') throw new ApiError(409, 'Payroll terkunci.')
  if (status === 'final' && run.status === 'draft' && run.kind === 'gaji') {
    await execute(
      `UPDATE loans SET paid_count = paid_count + 1, status = IF(paid_count + 1 >= tenor, 'lunas', status)
        WHERE status = 'berjalan' AND start_period <= ? AND paid_count < tenor
          AND user_id IN (SELECT user_id FROM payroll_items WHERE run_id = ?)`,
      [run.period, runId],
    )
  }
  if (status === 'draft' && run.status === 'final' && run.kind === 'gaji') {
    await execute(
      `UPDATE loans SET paid_count = GREATEST(paid_count - 1, 0), status = 'berjalan'
        WHERE start_period <= ? AND user_id IN (SELECT user_id FROM payroll_items WHERE run_id = ?) AND paid_count > 0`,
      [run.period, runId],
    )
  }
  await execute('UPDATE payroll_runs SET status = ? WHERE id = ?', [status, runId])
}
