'use client'

import { useEffect, useState } from 'react'
import { BarChart3, CalendarCheck2, ClipboardList, Download, Palmtree, ReceiptText, Timer, Users, Wallet } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, EmptyState, PageHeader, Skeleton } from '../kit'
import { Input } from '../ui/input'
import { periodLabel, rupiah, thisMonth, Toolbar } from './ui'

type Col = { key: string; label: string; kind?: 'number' | 'money' | 'date' }
type Data = { title: string; columns: Col[]; rows: Record<string, unknown>[]; month: string }

const LIST = [
  { key: 'rekap_absensi', title: 'Rekap absensi', desc: 'Hadir, terlambat, izin, sakit, cuti, alpha per pegawai.', icon: CalendarCheck2 },
  { key: 'cuti_izin', title: 'Cuti & izin', desc: 'Semua cuti dan izin yang beririsan dengan bulan ini.', icon: Palmtree },
  { key: 'lembur', title: 'Lembur', desc: 'Pengajuan lembur dan jam yang disetujui.', icon: Timer },
  { key: 'keuangan', title: 'Klaim, dinas & pinjaman', desc: 'Pengajuan bernilai uang.', icon: ReceiptText },
  { key: 'pengajuan', title: 'Semua pengajuan', desc: 'Seluruh transaksi yang dibuat di bulan ini.', icon: ClipboardList },
  { key: 'payroll', title: 'Rekap payroll', desc: 'Bruto, BPJS, PPh21, THP per pegawai.', icon: Wallet },
  { key: 'pegawai', title: 'Data pegawai', desc: 'Direktori pegawai aktif.', icon: Users },
]

function fmt(v: unknown, kind?: Col['kind']) {
  if (v == null || v === '') return '—'
  if (kind === 'money') return rupiah(Number(v))
  if (kind === 'date') return shortDate(String(v))
  if (kind === 'number') return Number(v).toLocaleString('id-ID', { maximumFractionDigits: 2 })
  return String(v)
}

export function ReportsPage() {
  const [key, setKey] = useState('rekap_absensi')
  const [month, setMonth] = useState(thisMonth())
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    setD(null); setError('')
    api<Data>(`/api/hris/reports?type=${key}&month=${month}`).then(setD).catch((e) => setError(errorMessage(e)))
  }, [key, month])

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Laporan" description="Laporan HR per bulan. Unduh sebagai CSV untuk diolah di Excel." />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
        {LIST.map((r) => {
          const Icon = r.icon
          return (
            <button key={r.key} onClick={() => setKey(r.key)}
              className={cn('flex items-start gap-3 rounded-xl border bg-card p-3.5 text-left transition-colors hover:border-primary/40', key === r.key && 'border-primary bg-primary/[0.05] ring-1 ring-primary/30')}>
              <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground', key === r.key && 'bg-primary/10 text-primary')}><Icon className="size-4" /></span>
              <span className="min-w-0"><span className="block text-sm font-medium">{r.title}</span><span className="block text-xs leading-snug text-muted-foreground">{r.desc}</span></span>
            </button>
          )
        })}
      </div>
      <Card flush title={d?.title ?? LIST.find((x) => x.key === key)?.title} description={key !== 'pegawai' ? periodLabel(month) : undefined}
        actions={<Button size="sm" variant="secondary" icon={<Download />} onClick={() => { window.location.href = `/api/hris/reports?type=${key}&month=${month}&format=csv` }}>Unduh CSV</Button>}>
        {key !== 'pegawai' && (
          <Toolbar><Input type="month" className="sm:w-44" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Bulan" />{d && <span className="text-sm text-muted-foreground sm:ml-auto">{d.rows.length} baris</span>}</Toolbar>
        )}
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {!d ? <div className="p-5"><Skeleton rows={6} /></div> : d.rows.length === 0 ? <EmptyState icon={<BarChart3 />} title="Tidak ada data untuk periode ini" /> : (
          <div className="overflow-x-auto">
            <table className="rtable">
              <thead><tr>{d.columns.map((c) => <th key={c.key} className={cn(c.kind === 'money' || c.kind === 'number' ? 'text-right' : '')}>{c.label}</th>)}</tr></thead>
              <tbody>
                {d.rows.map((r, i) => (
                  <tr key={i}>
                    {d.columns.map((c, j) => (
                      <td key={c.key} data-primary={j === 1 || undefined} data-label={c.label} className={cn((c.kind === 'money' || c.kind === 'number') && 'money md:text-right', j === 1 && 'font-medium')}>
                        {fmt(r[c.key], c.kind)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
