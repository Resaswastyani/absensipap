import { NextResponse } from 'next/server'
import { parseId, route } from '@/lib/server/api'
import { payslipSheet } from '@/lib/server/hris/payslip-xlsx'
import { loadSlips } from '@/lib/server/hris/payslips'
import { buildWorkbook } from '@/lib/server/xlsx'

/**
 * Slip gaji dalam Excel.
 * ?item=ID → satu slip (pemilik slip bila sudah final/terkunci, atau pengelola payroll).
 * ?run=ID  → semua slip satu periode, satu sheet per pegawai (pengelola payroll).
 */
export const GET = route('any', async ({ req, user, ip }) => {
  const sp = req.nextUrl.searchParams
  const slips = await loadSlips(user, sp.get('run') ? { run: parseId(sp.get('run')!) } : { item: parseId(sp.get('item') ?? '') }, ip, 'xlsx')
  const buf = buildWorkbook(slips.map((s) => payslipSheet(s)))
  const first = slips[0]
  const kind = first.kind === 'thr' ? 'thr' : first.kind === 'bonus' ? 'bonus' : 'gaji'
  const who = slips.length === 1 ? `-${String(first.nik ?? first.name).replace(/[^\w.-]+/g, '_')}` : '-semua'
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="slip-${kind}-${first.period}${who}.xlsx"`,
      'Cache-Control': 'no-store, private',
    },
  })
})
