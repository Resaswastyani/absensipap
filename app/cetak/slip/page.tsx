import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ApiError } from '@/lib/server/api'
import { getCurrentUser } from '@/lib/server/auth'
import { detectDevice } from '@/lib/server/device'
import { requestContext } from '@/lib/server/request-context'
import { dateLabel, loadSlips, monthLabel, slipLines, terbilang, type SlipData } from '@/lib/server/hris/payslips'
import { PrintBar } from './print-bar'

export const metadata: Metadata = { title: 'Pratinjau slip gaji' }
export const dynamic = 'force-dynamic'

const TITLE: Record<string, string> = { gaji: 'SLIP GAJI KARYAWAN', thr: 'SLIP TUNJANGAN HARI RAYA', bonus: 'SLIP BONUS KARYAWAN' }
const amt = (n: number) => Math.round(Number(n)).toLocaleString('id-ID')

function Sheet({ d, printedAt }: { d: SlipData; printedAt: string }) {
  const { earnings, deductions, totalDed, bpjsCompanyNote } = slipLines(d)
  const w = d.details?.window
  const docNo = `SG/${d.period.replace('-', '/')}/${d.nik ?? '-'}`
  const left: [string, string | null | undefined][] = [['Nama', d.name], ['NIP', d.nik], ['Jabatan', d.jabatan], ['Divisi', d.department]]
  const right: [string, string | null | undefined][] = [
    ['Periode', monthLabel(d.period)],
    ['Masa absensi', w?.start && w?.end ? `${dateLabel(w.start)} – ${dateLabel(w.end)}` : null],
    ['Tanggal bayar', d.pay_date ? dateLabel(d.pay_date) : null],
    ['Rekening', d.bank || d.account_tail ? `${d.bank ?? ''}${d.account_tail ? ` ••••${d.account_tail}` : ''}`.trim() : null],
  ]
  const n = Math.max(earnings.length, deductions.length, 1)
  const Info = ({ rows }: { rows: typeof left }) => (
    <table className="w-full text-[12.5px]"><tbody>
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <tr key={k}><td className="w-[26mm] py-[3px] pr-2 align-top whitespace-nowrap text-[#4b5563] sm:w-[30mm]">{k}</td><td className="w-3 py-[3px] align-top">:</td><td className="py-[3px] align-top font-medium">{v}</td></tr>
      ))}
    </tbody></table>
  )
  const cell = 'border border-[#9ca3af] px-2.5 py-[5px]'
  return (
    <article className="slip-sheet relative isolate mx-auto flex w-full max-w-[210mm] flex-col overflow-hidden bg-white px-4 py-5 text-[#111] shadow-[0_1px_3px_rgba(0,0,0,0.12),0_10px_30px_rgba(0,0,0,0.08)] sm:min-h-[297mm] sm:px-[16mm] sm:py-[14mm] print:shadow-none">
      {/* Watermark logo di tengah lembar */}
      <img src="/logo-mark.png" alt="" aria-hidden width={512} height={512}
        className="pointer-events-none absolute top-1/2 left-1/2 -z-10 w-[72%] max-w-[125mm] -translate-x-1/2 -translate-y-1/2 opacity-[0.06] grayscale select-none" />
      {/* Kop surat */}
      <div className="flex items-center gap-3 border-b-[3px] border-double border-[#111] pb-3 sm:gap-4">
        <img src="/logo-mark.png" alt="Logo PT Pandawa Amerta Packindo" width={512} height={512} className="size-12 shrink-0 sm:size-[16mm]" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-tight font-bold tracking-wide sm:text-[17px]">PT PANDAWA AMERTA PACKINDO</p>
          <p className="text-[11.5px] text-[#374151] italic">Flexible Plastic Packaging Manufacture</p>
          {d.company_address && <p className="mt-0.5 text-[10.5px] leading-snug text-[#4b5563]">{d.company_address}</p>}
        </div>
      </div>

      {/* Judul */}
      <div className="mt-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h1 className="text-[15px] font-bold tracking-[0.14em]">{TITLE[d.kind] ?? TITLE.gaji}</h1>
          <p className="text-[12px] text-[#374151]">Periode {monthLabel(d.period)}</p>
        </div>
        <div className="text-[11px] text-[#4b5563] sm:text-right print:text-right">
          <p>No. {docNo}</p>
          <p className="font-semibold tracking-[0.2em] text-[#111]">RAHASIA</p>
        </div>
      </div>

      {/* Data karyawan */}
      <div className="mt-4 grid grid-cols-1 gap-x-8 border-y border-[#9ca3af] py-2.5 sm:grid-cols-2 print:grid-cols-2">
        <Info rows={left} />
        <Info rows={right} />
      </div>

      {/* Rincian */}
      <div className="mt-5 grid gap-4 sm:hidden print:hidden">
        {([['PENDAPATAN', earnings, 'Total Pendapatan', Number(d.gross)], ['POTONGAN', deductions, 'Total Potongan', totalDed]] as const).map(([title, rows, label, total]) => (
          <table key={title} className="w-full border-collapse text-[12.5px] tabular-nums">
            <thead><tr className="bg-[#f3f4f6] text-left text-[11.5px] font-semibold"><th className={cell}>{title}</th><th className={`${cell} w-[34%] text-right`}>JUMLAH (Rp)</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td className={cell}><span className="text-[#6b7280]">—</span></td><td className={cell} /></tr>}
              {rows.map((x, i) => <tr key={i}><td className={`${cell} border-y-0`}>{x.name}</td><td className={`${cell} border-y-0 text-right`}>{amt(x.amount)}</td></tr>)}
              <tr className="font-semibold"><td className={cell}>{label}</td><td className={`${cell} text-right`}>{amt(total)}</td></tr>
            </tbody>
          </table>
        ))}
      </div>
      <div className="mt-5 hidden sm:block print:block">
        <table className="w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-[#f3f4f6] text-left text-[11.5px] font-semibold">
              <th className={cell}>PENDAPATAN</th><th className={`${cell} w-[32mm] text-right`}>JUMLAH (Rp)</th>
              <th className={cell}>POTONGAN</th><th className={`${cell} w-[32mm] text-right`}>JUMLAH (Rp)</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {Array.from({ length: n }).map((_, i) => (
              <tr key={i}>
                <td className={`${cell} border-y-0`}>{earnings[i]?.name ?? ''}</td>
                <td className={`${cell} border-y-0 text-right`}>{earnings[i] ? amt(earnings[i].amount) : ''}</td>
                <td className={`${cell} border-y-0`}>{deductions[i]?.name ?? (i === 0 && !deductions.length ? <span className="text-[#6b7280]">—</span> : '')}</td>
                <td className={`${cell} border-y-0 text-right`}>{deductions[i] ? amt(deductions[i].amount) : ''}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className={cell}>Total Pendapatan</td><td className={`${cell} text-right`}>{amt(d.gross)}</td>
              <td className={cell}>Total Potongan</td><td className={`${cell} text-right`}>{amt(totalDed)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Gaji bersih */}
      <div className="mt-4 border border-[#111]">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-[#f3f4f6]/90 px-3 py-2.5">
          <span className="text-[12px] font-bold tracking-wide sm:text-[12.5px]">PENERIMAAN BERSIH (TAKE HOME PAY)</span>
          <span className="text-[16px] font-bold tabular-nums">Rp {amt(d.thp)}</span>
        </div>
        <p className="border-t border-[#9ca3af] px-3 py-2 text-[12px] italic"><span className="text-[#4b5563] not-italic">Terbilang: </span>{terbilang(Number(d.thp))}</p>
      </div>

      {bpjsCompanyNote > 0 && (
        <p className="mt-2 text-[11px] text-[#4b5563]">Catatan: iuran BPJS bagian perusahaan sebesar Rp {amt(bpjsCompanyNote)} ditanggung perusahaan dan tidak mengurangi gaji.</p>
      )}

      {/* Tanda tangan */}
      <div className="mt-10 grid grid-cols-2 gap-4 text-center text-[12px] break-inside-avoid sm:gap-10">
        <div>
          <p>&nbsp;</p>
          <p>Diterima oleh,</p>
          <div className="h-[18mm]" />
          <p className="mx-auto w-fit max-w-full min-w-[32mm] border-t sm:min-w-[45mm] border-[#111] pt-1 font-semibold">{d.name}</p>
          <p className="text-[11px] text-[#4b5563]">Karyawan</p>
        </div>
        <div>
          <p>{d.pay_date ? dateLabel(d.pay_date) : monthLabel(d.period)}</p>
          <p>Dibuat oleh,</p>
          <div className="h-[18mm]" />
          <p className="mx-auto w-fit max-w-full min-w-[32mm] border-t sm:min-w-[45mm] border-[#111] pt-1 font-semibold">&nbsp;</p>
          <p className="text-[11px] text-[#4b5563]">HRD PT Pandawa Amerta Packindo</p>
        </div>
      </div>

      <p className="mt-auto pt-8 text-[9.5px] leading-snug text-[#6b7280]">
        Dokumen ini bersifat rahasia dan hanya diperuntukkan bagi karyawan yang bersangkutan. Dicetak dari PAP People pada {printedAt}.
      </p>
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
    // Konteks permintaan agar log cetak mencatat perangkat
    const ctx = { method: 'GET', path: '/cetak/slip', userAgent: (h.get('user-agent') ?? '').slice(0, 400), device: detectDevice(h as unknown as Headers), audited: false }
    slips = await requestContext.run(ctx, () => loadSlips(user, sp.run ? { run: num(sp.run) } : { item: num(sp.item) }, ip, 'pdf'))
  } catch (e) {
    error = e instanceof ApiError ? e.message : 'Slip gaji tidak dapat dimuat.'
  }
  const first = slips[0]
  const fileTitle = first ? `slip-${first.kind}-${first.period}${slips.length === 1 ? `-${first.nik ?? ''}` : '-semua'}` : 'slip-gaji'
  const printedAt = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB'

  return (
    <div className="slip-print min-h-dvh bg-[#d9dde3] pb-10 print:bg-white print:p-0">
      {/* Gaya cetak: A4, tanpa margin browser, satu slip per halaman */}
      <style>{`
        @page { size: A4; margin: 0; }
        .slip-print, .slip-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        @media print {
          html, body { background: #fff !important; }
          .slip-sheet { max-width: none !important; width: 210mm !important; min-height: 297mm; padding: 14mm 16mm !important; break-after: page; }
          .slip-sheet:last-child { break-after: auto; }
          .slip-list { gap: 0 !important; padding: 0 !important; }
        }
      `}</style>
      <PrintBar count={slips.length} title={first ? `${first.kind === 'thr' ? 'Slip THR' : first.kind === 'bonus' ? 'Slip bonus' : 'Slip gaji'} · ${monthLabel(first.period)}${slips.length === 1 ? ` · ${first.name}` : ''}` : 'Slip gaji'} fileTitle={fileTitle} disabled={!slips.length} />
      {error ? (
        <div className="mx-auto mt-10 max-w-md bg-white p-6 text-center text-sm text-[#111] shadow">{error}</div>
      ) : (
        <div className="slip-list mx-auto grid gap-6 px-3 pt-6 sm:px-6">
          {slips.map((d, i) => <Sheet key={i} d={d} printedAt={printedAt} />)}
        </div>
      )}
    </div>
  )
}
