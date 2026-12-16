import { NextResponse } from 'next/server'
import { ApiError, ok, route } from '@/lib/server/api'
import { companyAddress } from '@/lib/server/company'
import { canReport, REPORTS, runReport } from '@/lib/server/hris/reports'
import { buildXlsx } from '@/lib/server/xlsx'

function csvCell(v: unknown) {
  const s = v == null ? '' : String(v)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s // cegah formula injection di Excel
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const GET = route('any', async ({ req, user }) => {
  const sp = req.nextUrl.searchParams
  const key = sp.get('type') ?? ''
  if (!canReport(user, key)) throw new ApiError(403, 'Anda tidak memiliki akses.')
  if (key === '') return ok(Object.entries(REPORTS).map(([k, r]) => ({ key: k, title: r.title })))
  const { rep, rows, start, end, label, period, slug } = await runReport(key, sp)
  const file = `${key}-${slug}`

  if (sp.get('format') === 'xlsx') {
    const buf = buildXlsx({
      sheetName: rep.title, title: rep.title, period, address: await companyAddress(),
      cols: rep.columns, rows: rows.map((r) => rep.columns.map((c) => r[c.key])),
    })
    return new NextResponse(new Uint8Array(buf), {
      headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${file}.xlsx"`, 'Cache-Control': 'no-store' },
    })
  }
  if (sp.get('format') === 'csv') {
    const lines = [rep.columns.map((c) => csvCell(c.label)).join(';'), ...rows.map((r) => rep.columns.map((c) => csvCell(r[c.key])).join(';'))]
    return new NextResponse('\ufeff' + lines.join('\r\n'), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${file}.csv"`, 'Cache-Control': 'no-store' },
    })
  }
  return ok({ title: rep.title, columns: rep.columns, rows, start, end, label, monthly: !!rep.monthly })
})
