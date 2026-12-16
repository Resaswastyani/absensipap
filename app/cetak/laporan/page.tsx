import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ApiError, audit } from '@/lib/server/api'
import { getCurrentUser } from '@/lib/server/auth'
import { companyAddress } from '@/lib/server/company'
import { canReport, runReport, type ReportCol } from '@/lib/server/hris/reports'
import { contextFrom, requestContext } from '@/lib/server/request-context'
import { COMPANY, TAGLINE } from '@/lib/server/xlsx'
import { PrintBar } from '../print-bar'

export const metadata: Metadata = { title: 'Pratinjau laporan' }
export const dynamic = 'force-dynamic'

const isNum = (c: ReportCol) => c.kind === 'number' || c.kind === 'money'

function fmt(v: unknown, c: ReportCol) {
  if (v == null || v === '') return '—'
  if (c.kind === 'money') return `Rp ${Math.round(Number(v)).toLocaleString('id-ID')}`
  if (c.kind === 'number') return Number(v).toLocaleString('id-ID')
  if (c.kind === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v))
    if (m) return `${m[3]}/${m[2]}/${m[1]}`
  }
  return String(v)
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  const raw = await searchParams
  const sp = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => typeof e[1] === 'string'))
  const key = sp.get('type') ?? ''
  const h = await headers()
  const ip = (h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0] ?? 'unknown').trim().slice(0, 64)

  let data: Awaited<ReturnType<typeof runReport>> | null = null
  let error = ''
  try {
    if (!canReport(user, key)) throw new ApiError(403, 'Anda tidak memiliki akses ke laporan ini.')
    data = await runReport(key, sp)
    const rows = data.rows.length
    await requestContext.run(contextFrom('GET', '/cetak/laporan', h), () => audit(user.id, 'report_print', key, null, { rows, period: data!.slug }, ip))
  } catch (e) {
    error = e instanceof ApiError ? e.message : 'Laporan tidak dapat dimuat.'
  }
  const address = await companyAddress()

  const cols = data?.rep.columns ?? []
  const wide = cols.length > 6
  const sums = cols.map((c) => (isNum(c) && data && data.rows.length > 1 ? data.rows.reduce((t, r) => t + (Number(r[c.key]) || 0), 0) : null))
  const hasTotal = sums.some((v) => v != null)
  const printed = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date())
  const W = wide ? 'max-w-[297mm]' : 'max-w-[210mm]'

  return (
    <div className="report-print min-h-dvh bg-[#d9dde3] pb-10 print:bg-white print:p-0">
      <style>{`
        @page { size: A4 ${wide ? 'landscape' : 'portrait'}; margin: 12mm 10mm 14mm; }
        .report-print, .report-print * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .report-table thead { display: table-header-group; }
        .report-table tr { break-inside: avoid; }
        @media print {
          html, body { background: #fff !important; }
          .report-sheet { max-width: none !important; width: auto !important; min-height: 0 !important; padding: 0 !important; box-shadow: none !important; }
          .report-scroll { overflow: visible !important; }
          /* Watermark berulang di tengah setiap halaman */
          .report-mark { position: fixed !important; }
        }
      `}</style>
      <PrintBar wide={wide}
        title={data ? `${data.rep.title} · ${data.period}` : 'Laporan'}
        subtitle={data ? `${data.rows.length.toLocaleString('id-ID')} data · A4 ${wide ? 'mendatar' : 'tegak'}` : 'Pratinjau'}
        fileTitle={data ? `${key}-${data.slug}` : 'laporan'} disabled={!data} />

      {error || !data ? (
        <div className="mx-auto mt-10 max-w-md bg-white p-6 text-center text-sm text-[#111] shadow">{error || 'Laporan tidak ditemukan.'}</div>
      ) : (
        <div className="px-3 pt-6 sm:px-6 print:p-0">
          <article className={`report-sheet relative isolate mx-auto w-full ${W} bg-white px-4 py-6 text-[#111] shadow-[0_1px_3px_rgba(0,0,0,0.12),0_10px_30px_rgba(0,0,0,0.08)] sm:px-[12mm] sm:py-[12mm] ${wide ? 'sm:min-h-[210mm]' : 'sm:min-h-[297mm]'}`}>
            <img src="/logo-mark.png" alt="" aria-hidden width={512} height={512}
              className="report-mark pointer-events-none fixed top-1/2 left-1/2 -z-10 w-[60%] max-w-[120mm] -translate-x-1/2 -translate-y-1/2 opacity-[0.08] select-none" />

            {/* Kop surat */}
            <div className="flex flex-col items-center text-center">
              <img src="/logo-mark.png" alt="Logo PT Pandawa Amerta Packindo" width={56} height={56} className="size-12 sm:size-14" />
              <p className="mt-2 text-[17px] font-bold tracking-tight text-[#0d2231] sm:text-[19px]">{COMPANY}</p>
              <p className="text-[11px] text-[#64707d]">{TAGLINE}</p>
              {address && <p className="mt-0.5 max-w-[150mm] text-[11px] leading-snug text-[#64707d]">{address}</p>}
            </div>
            <div className="mt-3 h-[2px] bg-[#0a85b8]" />

            <div className="mt-5 text-center">
              <h1 className="text-[16px] font-bold text-[#0a85b8] sm:text-[18px]">{data.rep.title}</h1>
              <p className="mt-1 text-[11px] text-[#64707d]">
                Periode: {data.period}<span className="mx-2">·</span>Dicetak: {printed} WIB<span className="mx-2">·</span>{data.rows.length.toLocaleString('id-ID')} data
              </p>
            </div>

            <div className="report-scroll mt-5 overflow-x-auto">
              <table className="report-table w-full border-collapse text-[11px] leading-tight sm:text-[11.5px]">
                <thead>
                  <tr className="bg-[#0d2231] text-white">
                    <th className="w-8 px-2 py-2 text-center font-semibold">No</th>
                    {cols.map((c) => <th key={c.key} className={`px-2 py-2 font-semibold whitespace-nowrap ${isNum(c) ? 'text-right' : c.kind === 'date' ? 'text-center' : 'text-left'}`}>{c.label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.length === 0 && <tr><td colSpan={cols.length + 1} className="py-8 text-center text-[#64707d]">Tidak ada data pada periode ini.</td></tr>}
                  {data.rows.map((r, i) => (
                    <tr key={i} className={`border-b border-[#e3e8ee] ${i % 2 ? 'bg-[#f5f7fa]/80' : ''}`}>
                      <td className="px-2 py-1.5 text-center text-[#64707d] tabular-nums">{i + 1}</td>
                      {cols.map((c) => (
                        <td key={c.key} className={`px-2 py-1.5 align-top ${isNum(c) ? 'text-right tabular-nums whitespace-nowrap' : c.kind === 'date' ? 'text-center whitespace-nowrap tabular-nums' : 'max-sm:whitespace-nowrap print:whitespace-normal'}`}>{fmt(r[c.key], c)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
                {hasTotal && (
                  <tfoot>
                    <tr className="border-t-2 border-b-[3px] border-double border-[#0d2231] bg-[#e3eef5] font-bold text-[#0d2231]">
                      <td className="px-2 py-2" />
                      {cols.map((c, i) => (
                        <td key={c.key} className={`px-2 py-2 whitespace-nowrap ${sums[i] != null ? 'text-right tabular-nums' : ''}`}>
                          {i === 0 ? 'TOTAL' : sums[i] != null ? fmt(sums[i], c) : ''}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <p className="mt-6 text-[10px] text-[#8a96a3] italic">Dokumen ini dibuat otomatis oleh PAP People — {COMPANY}.</p>
          </article>
        </div>
      )}
    </div>
  )
}
