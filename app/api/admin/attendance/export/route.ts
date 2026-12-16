import { ApiError, audit, route } from '@/lib/server/api'
import { companyAddress } from '@/lib/server/company'
import { runReport } from '@/lib/server/hris/reports'
import { buildXlsx } from '@/lib/server/xlsx'
import { monthSchema } from '@/lib/validation'

function csvCell(value: unknown) {
  let s = value == null ? '' : String(value)
  // Cegah CSV/formula injection saat dibuka di Excel.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

/** Rekap absensi harian satu bulan (admin absensi): Excel bawaan, CSV dengan ?format=csv. */
export const GET = route(['admin'], async ({ req, user, ip }) => {
  const month = req.nextUrl.searchParams.get('month') ?? ''
  if (!monthSchema.safeParse(month).success) throw new ApiError(400, 'Format bulan tidak valid.')
  const format = req.nextUrl.searchParams.get('format') === 'csv' ? 'csv' : 'xlsx'
  const { rep, rows, period } = await runReport('absensi_harian', new URLSearchParams({ period: 'month', month }))
  await audit(user.id, 'attendance_export', null, null, { month, format }, ip)

  const file = `rekap-absensi-${month}`
  const table = rows.map((r) => rep.columns.map((c) => r[c.key]))
  if (format === 'csv') {
    const lines = [rep.columns.map((c) => csvCell(c.label)).join(','), ...table.map((r) => r.map(csvCell).join(','))]
    return new Response('﻿' + lines.join('\r\n'), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${file}.csv"`, 'Cache-Control': 'no-store' },
    })
  }
  const buf = buildXlsx({ sheetName: rep.title, title: `Rekap ${rep.title}`, period, address: await companyAddress(), cols: rep.columns, rows: table })
  return new Response(new Uint8Array(buf), {
    headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${file}.xlsx"`, 'Cache-Control': 'no-store' },
  })
})
