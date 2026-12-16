import 'server-only'
import { S, type Cell, type Sheet } from '@/lib/server/xlsx'

type Line = { name: string; amount: number; benefit?: boolean }
export type SlipData = {
  name: string; nik: string | null; department: string | null
  period: string; kind: string; pay_date: string | null
  gross: number; pph21: number; thp: number
  details: { earnings?: Line[]; deductions?: Line[]; bpjs?: Line[]; bpjs_company?: number; window?: { start: string; end: string } }
}

const KIND_LABEL: Record<string, string> = { gaji: 'Slip Gaji', thr: 'Slip THR', bonus: 'Slip Bonus' }
const monthLabel = (p: string) => { const [y, m] = p.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }) }
const dateLabel = (d: string) => { const [y, m, day] = d.slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) }

/** Satu slip gaji sebagai sheet siap cetak (A4, tanpa garis bantu) — isinya sama dengan slip di aplikasi. */
export function payslipSheet(d: SlipData, sheetName?: string): Sheet {
  const det = d.details ?? {}
  const benefit = (det.earnings ?? []).find((x) => x.benefit)
  const earnings = (det.earnings ?? []).filter((x) => Number(x.amount))
  const deductions: Line[] = [
    ...(det.bpjs ?? []),
    ...(Number(d.pph21) ? [{ name: 'PPh21', amount: Number(d.pph21) }] : []),
    ...(det.deductions ?? []),
    ...(benefit ? [{ name: benefit.name, amount: benefit.amount }] : []),
  ].filter((x) => Number(x.amount))
  const totalDed = deductions.reduce((t, x) => t + Number(x.amount), 0)

  const rows: Cell[][] = []
  const merges: string[] = []
  const push = (...cells: Cell[]) => rows.push(cells)
  const blank = () => rows.push([])
  const info = (label: string, value: string | null | undefined) => { if (value) push({ v: label, s: S.label }, { v: value, s: S.plain }) }

  push({ v: 'PT Pandawa Amerta Packindo', s: S.title }, { v: 'RAHASIA', s: S.badge })
  push({ v: 'Flexible Plastic Packaging Manufacture', s: S.muted })
  blank()
  push({ v: `${(KIND_LABEL[d.kind] ?? 'Slip Gaji').toUpperCase()} — ${monthLabel(d.period).toUpperCase()}`, s: S.section }, { v: null, s: S.section })
  merges.push(`A${rows.length}:B${rows.length}`)
  blank()
  info('Nama', d.name)
  info('NIP', d.nik)
  info('Divisi', d.department)
  info('Periode', monthLabel(d.period))
  if (det.window?.start && det.window?.end) info('Rentang absensi', `${dateLabel(det.window.start)} – ${dateLabel(det.window.end)}`)
  if (d.pay_date) info('Tanggal bayar', dateLabel(d.pay_date))
  blank()

  push({ v: 'PENDAPATAN', s: S.section }, { v: 'Jumlah', s: S.sectionRight })
  for (const x of earnings) push({ v: x.name, s: S.text }, { v: Number(x.amount), s: S.money })
  push({ v: 'Total pendapatan', s: S.bold }, { v: Number(d.gross), s: S.boldMoney })
  blank()

  push({ v: 'POTONGAN', s: S.section }, { v: 'Jumlah', s: S.sectionRight })
  if (deductions.length === 0) push({ v: 'Tidak ada potongan', s: S.text }, { v: 0, s: S.money })
  for (const x of deductions) push({ v: x.name, s: S.text }, { v: Number(x.amount), s: S.money })
  push({ v: 'Total potongan', s: S.bold }, { v: totalDed, s: S.boldMoney })
  blank()

  push({ v: 'GAJI DITERIMA (THP)', s: S.thpLabel }, { v: Number(d.thp), s: S.thpMoney })
  blank()
  if (det.bpjs_company && !benefit) {
    push({ v: `Iuran BPJS ditanggung perusahaan: Rp ${Math.round(Number(det.bpjs_company)).toLocaleString('id-ID')} (tidak mengurangi gaji).`, s: S.muted })
    merges.push(`A${rows.length}:B${rows.length}`)
  }
  push({ v: 'Dokumen ini dibuat otomatis oleh PAP People dan bersifat rahasia.', s: S.muted })
  merges.push(`A${rows.length}:B${rows.length}`)

  return { name: sheetName ?? `${d.nik ?? ''} ${d.name}`.trim(), widths: [40, 30], rows, merges, print: true }
}
