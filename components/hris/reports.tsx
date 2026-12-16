'use client'

import { useEffect, useState } from 'react'
import { BarChart3, CalendarCheck2, ClipboardList, Download, FileSpreadsheet, Palmtree, ReceiptText, Timer, Users, Wallet } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, EmptyState, PageHeader, Skeleton } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { periodLabel, rupiah, thisMonth, Toolbar, useUrlState } from './ui'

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
  { key: 'lap_cuti', title: 'Cuti pegawai', desc: 'Pengajuan cuti di bulan ini.', icon: Palmtree },
  { key: 'lap_izin', title: 'Izin pegawai', desc: 'Izin & sakit di bulan ini.', icon: Palmtree },
  { key: 'lap_izin_keluar', title: 'Izin keluar kantor', desc: 'Keluar kantor di jam kerja.', icon: ClipboardList },
  { key: 'lap_klaim', title: 'Klaim pegawai', desc: 'Klaim / reimburse.', icon: ReceiptText },
  { key: 'lap_dinas', title: 'Dinas pegawai', desc: 'Rencana & realisasi perjalanan dinas.', icon: ReceiptText },
  { key: 'kunjungan', title: 'Kunjungan pegawai', desc: 'Kunjungan sales ke toko.', icon: Users },
  { key: 'lap_sp', title: 'Surat peringatan', desc: 'SP yang berlaku di bulan ini.', icon: ClipboardList },
  { key: 'lap_status', title: 'Perubahan status', desc: 'Mutasi, promosi, perubahan status kerja.', icon: Users },
  { key: 'lap_resign', title: 'Pengunduran diri', desc: 'Pegawai keluar di bulan ini.', icon: Users },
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

export function ReportsPage() {
  const [key, setKey] = useUrlState<string>('r', 'rekap_absensi')
  const [month, setMonth] = useState(thisMonth())
  const [d, setD] = useState<Data | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    setD(null); setError('')
    api<Data>(`/api/hris/reports?type=${key}&month=${month}`).then(setD).catch((e) => setError(errorMessage(e)))
  }, [key, month])

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Laporan" description="Laporan HR per bulan. Unduh sebagai Excel atau CSV." />
      <Card flush title={d?.title ?? LIST.find((x) => x.key === key)?.title} description={LIST.find((x) => x.key === key)?.desc}
        actions={<>
          <Button size="sm" variant="secondary" icon={<FileSpreadsheet />} onClick={() => { window.location.href = `/api/hris/reports?type=${key}&month=${month}&format=xlsx` }}>Excel</Button>
          <Button size="sm" variant="secondary" icon={<Download />} onClick={() => { window.location.href = `/api/hris/reports?type=${key}&month=${month}&format=csv` }}>CSV</Button>
        </>}>
        <Toolbar>
          <NativeSelect aria-label="Jenis laporan" className="sm:w-72" value={key} onChange={(e) => setKey(e.target.value)}>
            {LIST.map((r) => <option key={r.key} value={r.key}>{r.title}</option>)}
          </NativeSelect>
          {key !== 'pegawai' && <Input type="month" className="sm:w-44" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Bulan" />}
          {d && <span className="text-sm text-muted-foreground sm:ml-auto">{d.rows.length} baris</span>}
        </Toolbar>
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {!d ? <div className="p-5"><Skeleton rows={6} /></div> : d.rows.length === 0 ? <EmptyState icon={<BarChart3 />} title="Tidak ada data untuk periode ini" /> : (
          <div className="overflow-x-auto">
            <table className={cn('rtable', d.columns.filter((c) => c.kind === 'money' || c.kind === 'number').length >= 3 && 'rtable-stats')}>
              <thead><tr>{d.columns.map((c) => <th key={c.key} className={cn(c.kind === 'money' || c.kind === 'number' ? 'text-right' : '')}>{c.label}</th>)}</tr></thead>
              <tbody>
                {d.rows.map((r, i) => (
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
        )}
      </Card>
    </div>
  )
}
