'use client'

import { useEffect, useState } from 'react'
import { BarChart3, CalendarCheck2, ClipboardList, Download, FileSpreadsheet, FileText, Palmtree, ReceiptText, Timer, Users, Wallet } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, EmptyState, PageHeader, Skeleton } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { rupiah, thisMonth, Toolbar, useUrlState } from './ui'
import { Paged } from '../pager'

type Col = { key: string; label: string; kind?: 'number' | 'money' | 'date' }
type Data = { title: string; columns: Col[]; rows: Record<string, unknown>[]; start: string; end: string; label: string; monthly: boolean }
type Period = 'day' | 'range' | 'month' | 'year'
const PERIODS: { value: Period; label: string }[] = [{ value: 'day', label: 'Harian' }, { value: 'range', label: 'Rentang' }, { value: 'month', label: 'Bulanan' }, { value: 'year', label: 'Tahunan' }]
/** Laporan berbasis periode payroll: hanya bulanan/tahunan. */
const MONTHLY = new Set(['payroll', 'pendapatan', 'pph21', 'bpjs'])
const todayStr = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)

const LIST = [
  { key: 'rekap_absensi', title: 'Rekap absensi', desc: 'Hadir, terlambat, izin, sakit, cuti, alpha per pegawai.', icon: CalendarCheck2 },
  { key: 'cuti_izin', title: 'Cuti & izin', desc: 'Semua cuti dan izin yang beririsan dengan periode.', icon: Palmtree },
  { key: 'lembur', title: 'Lembur', desc: 'Pengajuan lembur dan jam yang disetujui.', icon: Timer },
  { key: 'keuangan', title: 'Klaim, dinas & pinjaman', desc: 'Pengajuan bernilai uang.', icon: ReceiptText },
  { key: 'pengajuan', title: 'Semua pengajuan', desc: 'Seluruh pengajuan yang dibuat di periode ini.', icon: ClipboardList },
  { key: 'payroll', title: 'Rekap payroll', desc: 'Bruto, BPJS, PPh21, THP per pegawai.', icon: Wallet },
  { key: 'pegawai', title: 'Data pegawai', desc: 'Direktori pegawai aktif.', icon: Users },
  { key: 'lap_cuti', title: 'Cuti pegawai', desc: 'Pengajuan cuti di periode ini.', icon: Palmtree },
  { key: 'lap_izin', title: 'Izin pegawai', desc: 'Izin & sakit di periode ini.', icon: Palmtree },
  { key: 'lap_izin_keluar', title: 'Izin keluar kantor', desc: 'Keluar kantor di jam kerja.', icon: ClipboardList },
  { key: 'lap_klaim', title: 'Klaim pegawai', desc: 'Klaim / reimburse.', icon: ReceiptText },
  { key: 'lap_dinas', title: 'Dinas pegawai', desc: 'Rencana & realisasi perjalanan dinas.', icon: ReceiptText },
  { key: 'kunjungan', title: 'Kunjungan pegawai', desc: 'Kunjungan sales ke toko.', icon: Users },
  { key: 'lap_sp', title: 'Surat peringatan', desc: 'SP yang berlaku di periode ini.', icon: ClipboardList },
  { key: 'lap_status', title: 'Perubahan status', desc: 'Mutasi, promosi, perubahan status kerja.', icon: Users },
  { key: 'lap_resign', title: 'Pengunduran diri', desc: 'Pegawai keluar di periode ini.', icon: Users },
  { key: 'lap_mainpower', title: 'Man power', desc: 'Permintaan mainpower & tenaga kerja.', icon: Users },
  { key: 'pendapatan', title: 'Pendapatan tambahan', desc: 'Pendapatan & potongan tambahan per periode.', icon: Wallet },
  { key: 'shift', title: 'Shift karyawan', desc: 'Jadwal shift harian dari roster.', icon: CalendarCheck2 },
  { key: 'pph21', title: 'PPh21', desc: 'PPh21 per pegawai per periode.', icon: Wallet },
  { key: 'bpjs', title: 'BPJS', desc: 'Iuran BPJS pegawai & perusahaan.', icon: Wallet },
]

function fmt(v: unknown, kind?: Col['kind']) {
  if (v == null || v === '') return '—'
  if (kind === 'money') return rupiah(Number(v))
  if (kind === 'date') return shortDate(String(v))
  if (kind === 'number') return Number(v).toLocaleString('id-ID', { maximumFractionDigits: 2 })
  return String(v)
}

/** Laporan yang sumbernya hasil proses payroll: kosong berarti payroll periode itu belum dibuat. */
const PAYROLL_REPORTS = new Set(['payroll', 'pph21', 'bpjs'])

export function ReportsPage() {
  const [key, setKey] = useUrlState<string>('r', 'rekap_absensi')
  const [period, setPeriod] = useState<Period>('month')
  const [month, setMonth] = useState(thisMonth())
  const [date, setDate] = useState(todayStr())
  const [from, setFrom] = useState(thisMonth() + '-01')
  const [to, setTo] = useState(todayStr())
  const [year, setYear] = useState(thisMonth().slice(0, 4))
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const monthly = MONTHLY.has(key)
  const eff: Period = monthly && (period === 'day' || period === 'range') ? 'month' : period
  const ready = eff === 'day' ? !!date : eff === 'range' ? !!from && !!to && from <= to : eff === 'year' ? /^\d{4}$/.test(year) : !!month
  const qs = `type=${key}&period=${eff}` + (eff === 'day' ? `&date=${date}` : eff === 'range' ? `&from=${from}&to=${to}` : eff === 'year' ? `&year=${year}` : `&month=${month}`)
  useEffect(() => {
    if (!ready) return
    setD(null); setError('')
    api<Data>(`/api/hris/reports?${qs}`).then(setD).catch((e) => setError(errorMessage(e)))
  }, [qs, ready])
  const years = Array.from({ length: 6 }, (_, i) => String(Number(thisMonth().slice(0, 4)) - i))
  const download = (format: 'xlsx' | 'csv') => { if (ready) window.location.href = `/api/hris/reports?${qs}&format=${format}` }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Laporan" description="Laporan HR harian, rentang tanggal, bulanan, atau tahunan. Unduh sebagai Excel atau CSV." />
      <Card flush title={d?.title ?? LIST.find((x) => x.key === key)?.title} description={LIST.find((x) => x.key === key)?.desc}
        actions={<>
          <Button size="sm" variant="secondary" icon={<FileText />} disabled={!ready} onClick={() => { if (ready) window.open(`/cetak/laporan?${qs}`, '_blank') }}>PDF</Button>
          <Button size="sm" variant="secondary" icon={<FileSpreadsheet />} disabled={!ready} onClick={() => download('xlsx')}>Excel</Button>
          <Button size="sm" variant="secondary" icon={<Download />} disabled={!ready} onClick={() => download('csv')}>CSV</Button>
        </>}>
        <Toolbar className="grid-cols-[minmax(0,1fr)] [&>*]:min-w-0">
          <NativeSelect aria-label="Jenis laporan" className="sm:w-72" value={key} onChange={(e) => setKey(e.target.value)}>
            {LIST.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
          </NativeSelect>
          {key !== 'pegawai' && <>
            <div role="radiogroup" aria-label="Periode" className="inline-flex h-10 w-full shrink-0 rounded-lg border bg-muted/50 p-1 sm:w-auto">
              {PERIODS.map((p) => {
                const off = monthly && (p.value === 'day' || p.value === 'range')
                return (
                  <button key={p.value} type="button" role="radio" aria-checked={eff === p.value} disabled={off} title={off ? 'Laporan payroll dihitung per bulan' : undefined}
                    onClick={() => setPeriod(p.value)}
                    className={cn('flex-1 rounded-md px-3 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-muted-foreground sm:flex-none',
                      eff === p.value && 'bg-card text-foreground shadow-xs')}>{p.label}</button>
                )
              })}
            </div>
            {eff === 'day' && <Input type="date" className="sm:w-44" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} aria-label="Tanggal" />}
            {eff === 'range' && (
              <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:w-auto">
                <Input type="date" className="min-w-0 sm:w-40" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" />
                <span className="text-sm text-muted-foreground">s/d</span>
                <Input type="date" className="min-w-0 sm:w-40" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" />
              </div>
            )}
            {eff === 'month' && <Input type="month" className="sm:w-44" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Bulan" />}
            {eff === 'year' && (
              <NativeSelect aria-label="Tahun" className="sm:w-32" value={year} onChange={(e) => setYear(e.target.value)}>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </NativeSelect>
            )}
          </>}
          {d && <span className="text-sm text-muted-foreground sm:ml-auto">{key !== 'pegawai' && <span className="font-medium text-foreground">{d.label} · </span>}{d.rows.length} baris</span>}
        </Toolbar>
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {!d ? <div className="p-5"><Skeleton rows={6} /></div> : d.rows.length === 0 ? (PAYROLL_REPORTS.has(key) ? (
          <EmptyState icon={<Wallet />} title={`Payroll ${d.label} belum diproses`}
            description="Laporan ini diambil dari hasil proses payroll. Buat atau hitung payroll untuk periode ini terlebih dahulu, lalu laporan akan terisi otomatis."
            action={<Button variant="secondary" icon={<Wallet />} onClick={() => { window.location.href = '/hris/payroll' }}>Buka proses payroll</Button>} />
        ) : <EmptyState icon={<BarChart3 />} title="Tidak ada data untuk periode ini" />) : (
          <Paged items={d.rows} resetKey={qs} filters={['department', 'status', 'jenis', 'tipe'].filter((k) => d.columns.some((c) => c.key === k)).map((k) => ({ label: d.columns.find((c) => c.key === k)!.label, get: (r: Record<string, unknown>) => (r[k] == null ? null : String(r[k])) }))}>{(pageRows) => (
            <div className="overflow-x-auto">
              <table className={cn('rtable', d.columns.filter((c) => c.kind === 'money' || c.kind === 'number').length >= 3 && 'rtable-stats')}>
                <thead><tr>{d.columns.map((c) => <th key={c.key} className={cn(c.kind === 'money' || c.kind === 'number' ? 'text-right' : '')}>{c.label}</th>)}</tr></thead>
                <tbody>
                  {pageRows.map((r, i) => (
                    <tr key={i}>
                      {d.columns.map((c, j) => (
                        <td key={c.key} data-primary={j === 1 || undefined} data-desktop={(j === 0 && d.columns.length > 2) || undefined} data-text={(j > 1 && c.kind !== 'money' && c.kind !== 'number') || undefined} data-label={c.label} className={cn((c.kind === 'money' || c.kind === 'number') && 'money md:text-right', j === 1 && 'font-medium')}>
                          {fmt(r[c.key], c.kind)}{j === 1 && d.columns.length > 2 && <span className="mt-0.5 block text-xs font-normal text-muted-foreground md:hidden">{String(r[d.columns[0].key] ?? '')}</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}</Paged>
        )}
      </Card>
    </div>
  )
}
