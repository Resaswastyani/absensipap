import 'server-only'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { S, type Cell, type Sheet } from '@/lib/server/xlsx'
import { dateLabel, monthLabel, SLIP_KIND, slipLines, type SlipData } from './payslips'

/** Logo PAP (dibaca sekali). Bila berkas tidak ada, slip tetap dibuat tanpa logo. */
let LOGO: Buffer | null | undefined
const logo = () => {
  if (LOGO === undefined) { try { LOGO = readFileSync(join(process.cwd(), 'public', 'logo-mark.png')) } catch { LOGO = null } }
  return LOGO
}

/** Satu slip gaji sebagai sheet siap cetak (A4, tanpa garis bantu) — isinya sama dengan slip di aplikasi. */
export function payslipSheet(d: SlipData, sheetName?: string): Sheet {
  const det = d.details ?? {}
  const { earnings, deductions, totalDed, bpjsCompanyNote } = slipLines(d)

  const rows: Cell[][] = []
  const merges: string[] = []
  const push = (...cells: Cell[]) => rows.push(cells)
  const blank = () => rows.push([])
  const info = (label: string, value: string | null | undefined) => { if (value) push({ v: label, s: S.label }, { v: value, s: S.plain }) }

  const png = logo()
  push({ v: 'PT Pandawa Amerta Packindo', s: png ? S.titleIndent : S.title })
  push({ v: 'Flexible Plastic Packaging Manufacture', s: png ? S.mutedIndent : S.muted }, { v: 'RAHASIA', s: S.badge })
  blank()
  push({ v: `${(SLIP_KIND[d.kind] ?? 'Slip Gaji').toUpperCase()} — ${monthLabel(d.period).toUpperCase()}`, s: S.section }, { v: null, s: S.section })
  merges.push(`A${rows.length}:B${rows.length}`)
  blank()
  info('Nama', d.name)
  info('NIP', d.nik)
  info('Divisi', d.department)
  info('Periode', monthLabel(d.period))
  if (det.window?.start && det.window?.end) info('Rentang absensi', `${dateLabel(det.window.start)} – ${dateLabel(det.window.end)}`)
  if (d.pay_date) info('Tanggal bayar', dateLabel(d.pay_date))
  blank()

  const bodyRow = rows.length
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
  if (bpjsCompanyNote) {
    push({ v: `Iuran BPJS ditanggung perusahaan: Rp ${Math.round(bpjsCompanyNote).toLocaleString('id-ID')} (tidak mengurangi gaji).`, s: S.muted })
    merges.push(`A${rows.length}:B${rows.length}`)
  }
  push({ v: 'Dokumen ini dibuat otomatis oleh PAP People dan bersifat rahasia.', s: S.muted })
  merges.push(`A${rows.length}:B${rows.length}`)

  const images = png ? [
    { png, col: 0, row: 0, dx: 4, dy: 6, w: 46, h: 46 },                            // logo di kop
    { png, col: 0, row: bodyRow, dx: 110, dy: 10, w: 280, h: 280, alpha: 7 },         // watermark transparan di tengah
  ] : undefined
  return { name: sheetName ?? `${d.nik ?? ''} ${d.name}`.trim(), widths: [40, 30], rows, merges, print: true, heights: png ? { 0: 26, 1: 20 } : undefined, images }
}
