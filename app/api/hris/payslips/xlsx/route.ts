import { NextResponse } from 'next/server'
import { ApiError, audit, parseId, route } from '@/lib/server/api'
import { canMenu } from '@/lib/server/auth'
import { query } from '@/lib/server/db'
import { parseJson } from '@/lib/server/hris/core'
import { payslipSheet, type SlipData } from '@/lib/server/hris/payslip-xlsx'
import { buildWorkbook } from '@/lib/server/xlsx'

type Row = Omit<SlipData, 'details'> & { details: unknown; user_id: number; status: string }

const SELECT = `SELECT i.user_id, u.name, COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.personal, '$.nip_altius')), u.nik) AS nik, d.name AS department,
    r.period, r.kind, r.pay_date, r.status, i.gross, i.pph21, i.thp, i.details
  FROM payroll_items i JOIN payroll_runs r ON r.id = i.run_id JOIN users u ON u.id = i.user_id
  LEFT JOIN departments d ON d.id = u.department_id LEFT JOIN employee_profiles p ON p.user_id = u.id`

/**
 * Slip gaji dalam Excel.
 * ?item=ID → satu slip (pemilik slip bila sudah final/terkunci, atau pengelola payroll).
 * ?run=ID  → semua slip satu periode, satu sheet per pegawai (pengelola payroll).
 */
export const GET = route('any', async ({ req, user, ip }) => {
  const sp = req.nextUrl.searchParams
  const isPayroll = canMenu(user, 'payroll')
  let rows: Row[]
  if (sp.get('run')) {
    if (!isPayroll) throw new ApiError(403, 'Anda tidak memiliki akses.')
    const runId = parseId(sp.get('run')!)
    rows = await query<Row>(`${SELECT} WHERE i.run_id = ? ORDER BY nik`, [runId])
    if (!rows.length) throw new ApiError(404, 'Tidak ada slip pada payroll ini.')
    await audit(user.id, 'hris_payslip_export', 'payroll_run', runId, { slips: rows.length }, ip)
  } else {
    const itemId = parseId(sp.get('item') ?? '')
    rows = await query<Row>(`${SELECT} WHERE i.id = ?`, [itemId])
    const r = rows[0]
    const own = r && r.user_id === user.id && ['final', 'terkunci'].includes(r.status)
    if (!r || (!own && !isPayroll)) throw new ApiError(404, 'Slip gaji tidak ditemukan.')
  }

  const buf = buildWorkbook(rows.map((r) => payslipSheet({ ...r, details: parseJson(r.details, {}) })))
  const first = rows[0]
  const kind = first.kind === 'thr' ? 'thr' : first.kind === 'bonus' ? 'bonus' : 'gaji'
  const who = rows.length === 1 ? `-${String(first.nik ?? first.name).replace(/[^\w.-]+/g, '_')}` : '-semua'
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="slip-${kind}-${first.period}${who}.xlsx"`,
      'Cache-Control': 'no-store, private',
    },
  })
})
