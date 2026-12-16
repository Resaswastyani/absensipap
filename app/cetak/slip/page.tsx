import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ApiError } from '@/lib/server/api'
import { getCurrentUser } from '@/lib/server/auth'
import { dateLabel, loadSlips, monthLabel, SLIP_KIND, slipLines, type SlipData } from '@/lib/server/hris/payslips'
import { PrintBar } from './print-bar'

export const metadata: Metadata = { title: 'Pratinjau slip gaji' }
export const dynamic = 'force-dynamic'

const rp = (n: number) => `Rp ${Math.round(Number(n)).toLocaleString('id-ID')}`

function Sheet({ d }: { d: SlipData }) {
  const { earnings, deductions, totalDed, bpjsCompanyNote } = slipLines(d)
  const w = d.details?.window
  const info: [string, string | null | undefined][] = [
    ['Nama', d.name], ['NIP', d.nik], ['Divisi', d.department], ['Periode', monthLabel(d.period)],
    ['Rentang absensi', w?.start && w?.end ? `${dateLabel(w.start)} – ${dateLabel(w.end)}` : null],
    ['Tanggal bayar', d.pay_date ? dateLabel(d.pay_date) : null],
  ]
  const Table = ({ title, tone, rows, total, totalLabel }: { title: string; tone: string; rows: { name: string; amount: number }[]; total: number; totalLabel: string }) => (
    <section>
      <div className="flex items-center justify-between rounded-t-md bg-[#0d2231] px-3 py-2 text-[11px] font-semibold tracking-wider text-white uppercase">
        <span className="flex items-center gap-2"><span className="size-1.5 rounded-full" style={{ background: tone }} />{title}</span><span>Jumlah</span>
      </div>
      <table className="w-full text-[13px]">
        <tbody>
          {rows.length === 0 && <tr><td className="border-b border-[#e4e8ee] px-3 py-2 text-[#64707d]">Tidak ada</td><td className="border-b border-[#e4e8ee] px-3 py-2 text-right">{rp(0)}</td></tr>}
          {rows.map((x, i) => <tr key={i}><td className="border-b border-[#e4e8ee] px-3 py-2">{x.name}</td><td className="border-b border-[#e4e8ee] px-3 py-2 text-right tabular-nums">{rp(x.amount)}</td></tr>)}
          <tr className="font-semibold"><td className="border-t-2 border-[#0d2231] px-3 py-2">{totalLabel}</td><td className="border-t-2 border-[#0d2231] px-3 py-2 text-right tabular-nums">{rp(total)}</td></tr>
        </tbody>
      </table>
    </section>
  )
  return (
    <article className="slip-sheet relative mx-auto flex w-full max-w-[210mm] flex-col gap-6 sm:min-h-[297mm] overflow-hidden bg-white p-6 text-[#111827] shadow-[0_8px_30px_rgba(13,34,49,0.12)] sm:p-[14mm] print:shadow-none">
      <img src="/logo-mark.png" alt="" aria-hidden className="pointer-events-none absolute -right-16 -bottom-16 size-[90mm] -rotate-12 opacity-[0.04] select-none" />
      <div className="relative flex items-start justify-between gap-4 border-b-2 border-[#0d2231] pb-4">
        <div className="flex items-center gap-3">
          <img src="/logo-mark.png" alt="Logo PAP" width={512} height={512} className="size-12" />
          <div>
            <p className="text-lg leading-tight font-bold text-[#0d2231]">PT Pandawa Amerta Packindo</p>
            <p className="text-xs text-[#64707d]">Flexible Plastic Packaging Manufacture</p>
          </div>
        </div>
        <span className="rounded border border-[#d9dee5] px-2 py-1 text-[10px] font-semibold tracking-widest text-[#64707d]">RAHASIA</span>
      </div>
      <div className="relative">
        <p className="text-[11px] font-semibold tracking-widest text-[#0a85b8] uppercase">{SLIP_KIND[d.kind] ?? 'Slip Gaji'}</p>
        <h1 className="text-2xl font-bold tracking-tight">{monthLabel(d.period)}</h1>
      </div>
      <dl className="relative grid grid-cols-1 gap-x-8 gap-y-2.5 rounded-md bg-[#f5f7fa] p-4 text-[13px] sm:grid-cols-2">
        {info.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 sm:block"><dt className="text-[11px] text-[#64707d]">{k}</dt><dd className="font-medium">{v}</dd></div>
        ))}
      </dl>
      <div className="relative grid gap-5 sm:grid-cols-2 print:grid-cols-2">
        <Table title="Pendapatan" tone="#22b469" rows={earnings} total={Number(d.gross)} totalLabel="Total pendapatan" />
        <Table title="Potongan" tone="#ef4444" rows={deductions} total={totalDed} totalLabel="Total potongan" />
      </div>
      <div className="relative flex items-center justify-between gap-4 rounded-md bg-[#e6f3fa] px-4 py-3.5">
        <span className="text-sm font-semibold">Gaji diterima (THP)</span>
        <span className="text-2xl font-bold text-[#0a85b8] tabular-nums">{rp(d.thp)}</span>
      </div>
      <footer className="relative mt-auto grid gap-1 border-t border-[#e4e8ee] pt-3 text-[11px] text-[#64707d]">
        {bpjsCompanyNote > 0 && <p>Iuran BPJS ditanggung perusahaan: {rp(bpjsCompanyNote)} (tidak mengurangi gaji).</p>}
        <p>Dokumen ini dibuat otomatis oleh PAP People dan bersifat rahasia. Tidak memerlukan tanda tangan.</p>
      </footer>
    </article>
  )
}

export default async function Page({ searchParams }: { searchParams: Promise<{ item?: string; run?: string }> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const sp = await searchParams
  const h = await headers()
  const ip = (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? 'unknown').trim().slice(0, 64)
  const num = (v?: string) => (v && /^\d{1,9}$/.test(v) ? Number(v) : undefined)

  let slips: SlipData[] = []
  let error = ''
  try {
    slips = await loadSlips(user, sp.run ? { run: num(sp.run) } : { item: num(sp.item) }, ip, 'pdf')
  } catch (e) {
    error = e instanceof ApiError ? e.message : 'Slip gaji tidak dapat dimuat.'
  }
  const first = slips[0]
  const fileTitle = first ? `slip-${first.kind}-${first.period}${slips.length === 1 ? `-${first.nik ?? ''}` : '-semua'}` : 'slip-gaji'

  return (
    <div className="slip-print min-h-dvh bg-[#e5e9ee] pb-10 print:bg-white print:p-0">
      {/* Gaya cetak: A4, tanpa margin browser, satu slip per halaman */}
      <style>{`
        @page { size: A4; margin: 0; }
        .slip-print, .slip-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media print {
          html, body { background: #fff !important; }
          .slip-sheet { max-width: none !important; width: 210mm !important; min-height: 297mm; padding: 14mm !important; break-after: page; }
          .slip-sheet:last-child { break-after: auto; }
          .slip-list { gap: 0 !important; padding: 0 !important; }
        }
      `}</style>
      <PrintBar count={slips.length} title={first ? `${SLIP_KIND[first.kind] ?? 'Slip Gaji'} · ${monthLabel(first.period)}${slips.length === 1 ? ` · ${first.name}` : ''}` : 'Slip gaji'} fileTitle={fileTitle} disabled={!slips.length} />
      {error ? (
        <div className="mx-auto mt-10 max-w-md rounded-lg bg-white p-6 text-center text-sm text-[#111827] shadow">{error}</div>
      ) : (
        <div className="slip-list mx-auto grid gap-6 px-3 pt-6 sm:px-6">
          {slips.map((d, i) => <Sheet key={i} d={d} />)}
        </div>
      )}
    </div>
  )
}
