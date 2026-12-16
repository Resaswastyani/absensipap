'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Calculator, ChevronDown, ChevronRight, Download, FileSpreadsheet, FileText, Landmark, Lock, MinusCircle, Printer, ReceiptText, RotateCcw, ShieldCheck, Trash2, Users, Wallet } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { dateTime, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Button, Card, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Skeleton, StatCard, Tabs, useToast } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { CrudTable } from './crud'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { periodLabel, ReqStatus, rupiah, thisMonth, useUrlState } from './ui'
import { Paged } from '../pager'
import { STATUS_LABEL as STL } from '@/lib/format'
import { ActionButton, RowActions } from '../row-actions'
const stLabel = (v: unknown) => (v == null || v === '' ? null : (STL[String(v)] ?? String(v).charAt(0).toUpperCase() + String(v).slice(1)))

type Totals = { pegawai: number; gross: number; potongan: number; bpjs_pegawai: number; bpjs_perusahaan: number; pph21: number; thp: number }
type Run = { id: number; period: string; kind: 'gaji' | 'thr' | 'bonus'; status: string; pay_date: string | null; totals: Totals | null; created_at: string; updated_at: string; created_by_name: string | null }
type Line = { name: string; amount: number; taxable?: boolean; benefit?: boolean }
type Details = { earnings: Line[]; deductions: Line[]; bpjs: Line[]; bpjs_company: number; pph21: number; window?: { start: string; end: string } }
type Item = { id: number; user_id: number; name: string; nik: string; department: string | null; gross: number; deductions: number; bpjs_employee: number; bpjs_company: number; pph21: number; thp: number; details: Details }

const KIND = { gaji: 'Gaji bulanan', thr: 'THR', bonus: 'Bonus' } as const

/* ------------------------------------------------------------------ */
/* Daftar payroll                                                      */
/* ------------------------------------------------------------------ */
export function PayrollPage() {
  const toast = useToast()
  const [tab, setTab] = useUrlState<'proses' | 'tambahan'>('tab', 'proses')
  const [jenis, setJenis] = useUrlState<string>('jenis', '')
  const [kindFilter] = useUrlState<string>('kind', '')
  const [runs, setRuns] = useState<Run[] | null>(null)
  const [error, setError] = useState('')
  const [create, setCreate] = useState(false)
  const [form, setForm] = useState({ period: thisMonth(), kind: 'gaji' })
  const [busy, setBusy] = useState(false)
  const [adjPeriod, setAdjPeriod] = useState(thisMonth())
  const shown = runs?.filter((r) => !kindFilter || r.kind === kindFilter) ?? null
  useEffect(() => { if (kindFilter) setForm((f) => ({ ...f, kind: kindFilter })) }, [kindFilter])

  const load = useCallback(() => api<Run[]>('/api/hris/payroll').then(setRuns).catch((e) => setError(errorMessage(e))), [])
  useEffect(() => { load() }, [load])

  const compute = async () => {
    setBusy(true)
    try {
      const r = await api<{ runId: number; totals: Totals }>('/api/hris/payroll', { method: 'POST', body: form })
      toast(`Payroll dihitung untuk ${r.totals.pegawai} pegawai.`)
      window.location.href = `/hris/payroll/${r.runId}`
    } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }

  const last = runs?.find((r) => r.kind === 'gaji')

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={kindFilter === 'thr' ? 'Proses THR' : kindFilter === 'bonus' ? 'Payroll bonus' : 'Payroll'} description="Hitung gaji bulanan dan THR: komponen tetap, lembur disetujui, pendapatan/potongan tambahan, cicilan pinjaman, BPJS, dan PPh21."
        actions={<Button icon={<Calculator />} onClick={() => setCreate(true)}>Proses payroll</Button>} />
      {error && <Alert tone="danger">{error}</Alert>}
      {last?.totals && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label={`Total THP · ${periodLabel(last.period)}`} value={<span className="money text-xl sm:text-2xl">{rupiah(last.totals.thp)}</span>} icon={<Wallet />} />
          <StatCard label="Bruto" value={<span className="money text-xl sm:text-2xl">{rupiah(last.totals.gross)}</span>} icon={<Wallet />} tone="info" />
          <StatCard label="BPJS perusahaan" value={<span className="money text-xl sm:text-2xl">{rupiah(last.totals.bpjs_perusahaan)}</span>} icon={<Wallet />} tone="warning" />
          <StatCard label="PPh21" value={<span className="money text-xl sm:text-2xl">{rupiah(last.totals.pph21)}</span>} icon={<Wallet />} tone="danger" />
        </div>
      )}
      <Tabs value={tab} onChange={setTab} items={[{ value: 'proses', label: 'Riwayat proses' }, { value: 'tambahan', label: 'Pendapatan/potongan tambahan' }]} />

      {tab === 'proses' && (
        <Card flush>
          {!shown ? <div className="p-5"><Skeleton rows={5} /></div> : shown.length === 0 ? <EmptyState icon={<Calculator />} title="Belum ada payroll" description="Lengkapi gaji pokok pegawai di menu Pegawai → Payroll, lalu klik Proses payroll." /> : (
            <Paged items={shown} filters={[{ label: 'Jenis', get: (r) => r.kind.toUpperCase() }, { label: 'Status', get: (r) => stLabel(r.status) }, { label: 'Tahun', get: (r) => r.period.slice(0, 4) }]}>{(pageRows) => (
              <table className="rtable">
                <thead><tr><th>Periode</th><th>Pegawai</th><th>Total THP</th><th data-wide>Diperbarui</th><th>Status</th><th className="w-0" /></tr></thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.id} className="cursor-pointer" onClick={() => { window.location.href = `/hris/payroll/${r.id}` }}>
                      <td data-primary><span className="font-medium">{periodLabel(r.period)}</span><span className="sub">{KIND[r.kind]}</span></td>
                      <td data-label="Pegawai">{r.totals?.pegawai ?? 0}</td>
                      <td data-label="Total THP" className="money font-medium">{rupiah(r.totals?.thp ?? 0)}</td>
                      <td data-label="Diperbarui" data-wide>{dateTime(r.updated_at)}</td>
                      <td data-label="Status"><ReqStatus status={r.status} /></td>
                      <td data-label="Aksi"><RowActions onView={() => { window.location.href = `/hris/payroll/${r.id}` }} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}</Paged>
          )}
        </Card>
      )}

      {tab === 'tambahan' && (
        <div className="grid grid-cols-1 gap-3">
          <div className="flex items-center gap-2"><span className="text-sm text-muted-foreground">Periode</span><Input type="month" className="w-44" value={adjPeriod} onChange={(e) => setAdjPeriod(e.target.value)} aria-label="Periode" />
            <NativeSelect aria-label="Jenis" className="w-44" value={jenis} onChange={(e) => setJenis(e.target.value)}><option value="">Pendapatan & potongan</option><option value="pendapatan">Pendapatan</option><option value="potongan">Potongan</option></NativeSelect></div>
          <CrudTable<Record<string, unknown> & { id: number }> entity="adjustments" filters={{ period: adjPeriod, kind: jenis }} fixed={{ period: adjPeriod }}
            title={`${jenis === 'potongan' ? 'Potongan tambahan' : jenis === 'pendapatan' ? 'Pendapatan tambahan' : 'Tambahan'} ${periodLabel(adjPeriod)}`} description="Insentif, bonus kecil, denda, atau potongan sekali bayar. Ikut terhitung saat payroll periode ini diproses."
            addLabel="Tambah" searchKeys={['user_name', 'name']}
            fields={[
              { name: 'user_id', label: 'Pegawai', type: 'select', source: 'employees', required: true, wide: true },
              { name: 'kind', label: 'Jenis', type: 'select', required: true, options: [{ value: 'pendapatan', label: 'Pendapatan' }, { value: 'potongan', label: 'Potongan' }], defaultValue: jenis || 'pendapatan' },
              { name: 'name', label: 'Keterangan', required: true }, { name: 'amount', label: 'Nominal', type: 'money', required: true },
              { name: 'taxable', label: 'Kena pajak', type: 'switch', defaultValue: true },
            ]}
            columns={[
              { key: 'user_name', label: 'Pegawai', render: (r) => <span><span className="font-medium">{String(r.user_name)}</span><span className="sub">{String(r.nik)}</span></span> },
              { key: 'name', label: 'Keterangan' },
              { key: 'kind', label: 'Jenis', render: (r) => <span className={r.kind === 'potongan' ? 'text-destructive' : 'text-success'}>{r.kind === 'potongan' ? 'Potongan' : 'Pendapatan'}</span> },
              { key: 'amount', label: 'Nominal', render: (r) => <span className="money font-medium">{rupiah(r.amount as number)}</span> },
            ]} />
        </div>
      )}

      <Modal open={create} onClose={() => setCreate(false)} title="Proses payroll" description="Payroll draft dapat dihitung ulang sampai difinalkan."
        footer={<><Button variant="secondary" onClick={() => setCreate(false)}>Batal</Button><Button loading={busy} icon={<Calculator />} onClick={compute}>Hitung</Button></>}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Periode" htmlFor="pr-p"><Input id="pr-p" type="month" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} /></Field>
          <Field label="Jenis" htmlFor="pr-k">
            <NativeSelect id="pr-k" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}><option value="gaji">Gaji bulanan</option><option value="thr">THR</option><option value="bonus">Bonus</option></NativeSelect>
          </Field>
        </div>
        <Alert tone="info">Gaji bulanan: pegawai yang ditandai ikut payroll bulanan; lembur dihitung yang disetujui dalam rentang cut-off. THR: pegawai yang punya struktur gaji. Bonus: pegawai yang diisi di menu Bonus.</Alert>
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Detail payroll                                                      */
/* ------------------------------------------------------------------ */
export function PayrollRunPage({ id }: { id: number }) {
  const toast = useToast()
  const [d, setD] = useState<{ run: Run; items: Item[] } | null>(null)
  const [error, setError] = useState('')
  const [slip, setSlip] = useState<Item | null>(null)
  const [confirm, setConfirm] = useState<null | 'final' | 'terkunci' | 'draft' | 'hapus'>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => api<{ run: Run; items: Item[] }>(`/api/hris/payroll/${id}`).then(setD).catch((e) => setError(errorMessage(e))), [id])
  useEffect(() => { load() }, [load])

  const recompute = async () => {
    if (!d) return
    setBusy(true)
    try { await api('/api/hris/payroll', { method: 'POST', body: { period: d.run.period, kind: d.run.kind } }); toast('Payroll dihitung ulang.'); load() } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }
  const doConfirm = async () => {
    if (!confirm) return
    setBusy(true)
    try {
      if (confirm === 'hapus') { await api(`/api/hris/payroll/${id}`, { method: 'DELETE' }); window.location.href = '/hris/payroll'; return }
      await api(`/api/hris/payroll/${id}`, { method: 'PATCH', body: { status: confirm } })
      toast(confirm === 'final' ? 'Payroll difinalkan. Slip gaji kini terlihat oleh pegawai.' : confirm === 'terkunci' ? 'Payroll dikunci.' : 'Payroll dikembalikan ke draft.')
      setConfirm(null); load()
    } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }

  if (error) return <Alert tone="danger">{error}</Alert>
  if (!d) return <Card><Skeleton rows={8} /></Card>
  const t = d.run.totals
  const exportAs = (format: 'csv' | 'xlsx') => { window.location.href = `/api/hris/reports?type=payroll&month=${d.run.period}&format=${format}` }

  return (
    <div className="grid grid-cols-1 gap-6">
      <Link href="/hris/payroll" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Semua payroll</Link>
      <PageHeader title={`${KIND[d.run.kind]} · ${periodLabel(d.run.period)}`}
        description={<span className="inline-flex flex-wrap items-center gap-2"><ReqStatus status={d.run.status} />{d.items[0]?.details.window && <span>Rentang absensi {shortDate(d.items[0].details.window.start)} – {shortDate(d.items[0].details.window.end)}</span>}</span>}
        actions={<>
          {d.items.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="secondary" icon={<Download />}>Ekspor <ChevronDown className="size-3.5 opacity-60" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Slip gaji semua pegawai</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => window.open(`/cetak/slip?run=${d.run.id}`, '_blank')}><FileText /> Pratinjau &amp; simpan PDF</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => { window.location.href = `/api/hris/payslips/xlsx?run=${d.run.id}` }}><ReceiptText /> Excel (1 sheet per pegawai)</DropdownMenuItem>
                {d.run.kind === 'gaji' && <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Rekap payroll</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => exportAs('xlsx')}><FileSpreadsheet /> Excel</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => exportAs('csv')}><Download /> CSV</DropdownMenuItem>
                </>}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {d.run.status === 'draft' && <>
            <Button variant="secondary" icon={<Trash2 />} onClick={() => setConfirm('hapus')}>Hapus</Button>
            <Button variant="secondary" icon={<RotateCcw />} loading={busy && !confirm} onClick={recompute}>Hitung ulang</Button>
            <Button onClick={() => setConfirm('final')}>Finalkan</Button>
          </>}
          {d.run.status === 'final' && <>
            <Button variant="secondary" onClick={() => setConfirm('draft')}>Kembalikan ke draft</Button>
            <Button icon={<Lock />} onClick={() => setConfirm('terkunci')}>Kunci periode</Button>
          </>}
        </>} />
      {t && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-6">
          <div className="relative col-span-2 flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-xl bg-[#0d2231] p-5 text-white shadow-xs md:col-span-4 2xl:col-span-2 dark:bg-[#123047]">
            <img src="/logo-mark.png" alt="" aria-hidden width={512} height={512} className="pointer-events-none absolute -right-6 -bottom-8 size-36 -rotate-12 opacity-[0.07] brightness-0 invert select-none" />
            <div className="relative flex items-center justify-between gap-2">
              <span className="text-[13px] text-white/75">Total gaji diterima</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/85"><Users className="size-3.5" />{Number(t.pegawai).toLocaleString('id-ID')} pegawai</span>
            </div>
            <p className="money relative flex min-w-0 items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-sm font-medium text-white/70">Rp</span>
              <span className="truncate text-[1.75rem] leading-none font-semibold tracking-tight">{Math.round(Number(t.thp)).toLocaleString('id-ID')}</span>
            </p>
          </div>
          {([
            ['Gaji bruto', t.gross, Wallet, 'bg-info/10 text-info'],
            ['Potongan', Number(t.potongan) + Number(t.bpjs_pegawai), MinusCircle, 'bg-warning/10 text-warning'],
            ['BPJS perusahaan', t.bpjs_perusahaan, ShieldCheck, 'bg-success/10 text-success'],
            ['PPh21', t.pph21, Landmark, 'bg-primary/10 text-primary'],
          ] as const).map(([l, v, Icon, tone]) => (
            <div key={l} className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] leading-tight text-muted-foreground">{l}</span>
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-lg [&_svg]:size-3.5', tone)}><Icon /></span>
              </div>
              <p className="money flex min-w-0 items-baseline gap-1 whitespace-nowrap">
                <span className="text-xs font-medium text-muted-foreground">Rp</span>
                <span className="truncate text-lg font-semibold tracking-tight sm:text-xl">{Math.round(Number(v)).toLocaleString('id-ID')}</span>
              </p>
            </div>
          ))}
        </div>
      )}
      <Card flush>
        {d.items.length === 0 ? <EmptyState title="Tidak ada pegawai dihitung" description="Pastikan struktur gaji pegawai sudah diisi dan ditandai ikut payroll bulanan." /> : (
          <Paged items={d.items} placeholder="Cari nama atau NIP…" filters={[{ label: 'Divisi', get: (r) => r.department }]}>{(pageRows) => (
            <table className="rtable">
              <thead><tr><th data-wide>NIP</th><th>Nama</th><th className="text-right">Gaji Bruto</th><th className="text-right">Potongan</th><th className="text-right">PPh21</th><th className="text-right">Gaji Diterima</th><th className="w-0" /></tr></thead>
              <tbody>
                {pageRows.map((i) => (
                  <tr key={i.id} className="cursor-pointer" onClick={() => setSlip(i)}>
                    <td data-label="NIP" data-wide data-desktop className="money text-muted-foreground">{i.nik}</td>
                    <td data-primary><span className="flex items-center gap-3"><Avatar name={i.name} size={32} /><span><span className="block font-medium">{i.name}</span><span className="sub">{i.department ?? i.nik}</span></span></span></td>
                    <td data-label="Gaji Bruto" className="money md:text-right">{rupiah(i.gross)}</td>
                    <td data-label="Potongan" className="money md:text-right">{rupiah(Number(i.deductions) + Number(i.bpjs_employee))}</td>
                    <td data-label="PPh21" className="money md:text-right">{rupiah(i.pph21)}</td>
                    <td data-label="Gaji Diterima" className={cn('money font-semibold md:text-right', Number(i.thp) < 0 && 'text-destructive')}>{rupiah(i.thp)}</td>
                    <td data-label="Aksi"><RowActions onView={() => setSlip(i)} extra={<ActionButton icon={<FileText />} label="Slip PDF" onClick={() => window.open(`/cetak/slip?item=${i.id}`, '_blank')} />} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}</Paged>
        )}
      </Card>
      <Modal open={slip !== null} onClose={() => setSlip(null)} title="Slip gaji" size="lg"
        footer={<>
          {slip && <Button variant="secondary" icon={<FileText />} onClick={() => window.open(`/cetak/slip?item=${slip.id}`, '_blank')}>PDF</Button>}
          {slip && <Button variant="secondary" icon={<FileSpreadsheet />} onClick={() => { window.location.href = `/api/hris/payslips/xlsx?item=${slip.id}` }}>Excel</Button>}
          <Button variant="secondary" icon={<Printer />} onClick={() => window.print()}>Cetak</Button>
        </>}>
        {slip && <Payslip name={slip.name} nik={slip.nik} department={slip.department} period={d.run.period} kind={d.run.kind} item={slip} />}
      </Modal>
      <ConfirmDialog open={confirm !== null} tone={confirm === 'hapus' ? 'danger' : 'primary'}
        title={{ final: 'Finalkan payroll?', terkunci: 'Kunci periode?', draft: 'Kembalikan ke draft?', hapus: 'Hapus payroll draft?' }[confirm ?? 'final']}
        message={{
          final: 'Slip gaji akan terlihat oleh pegawai dan cicilan pinjaman periode ini dicatat terbayar.',
          terkunci: 'Periode terkunci tidak dapat diubah atau dihitung ulang lagi.',
          draft: 'Slip gaji disembunyikan kembali dan pencatatan cicilan pinjaman dibatalkan.',
          hapus: 'Payroll draft ini dipindahkan ke Tempat Sampah dan bisa dipulihkan oleh admin.',
        }[confirm ?? 'final']}
        confirmLabel={{ final: 'Finalkan', terkunci: 'Kunci', draft: 'Kembalikan', hapus: 'Hapus' }[confirm ?? 'final']}
        loading={busy} onConfirm={doConfirm} onClose={() => setConfirm(null)} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Slip gaji                                                           */
/* ------------------------------------------------------------------ */
export function Payslip({ name, nik, department, period, kind, item }: { name: string; nik: string; department: string | null; period: string; kind: string; item: Pick<Item, 'gross' | 'thp' | 'pph21' | 'bpjs_employee' | 'deductions' | 'details'> }) {
  const d = item.details
  const benefit = (d.earnings ?? []).find((x) => x.benefit)
  const deductions: Line[] = [...(d.bpjs ?? []), ...(item.pph21 ? [{ name: 'PPh21', amount: item.pph21 }] : []), ...(d.deductions ?? []), ...(benefit ? [{ name: benefit.name, amount: benefit.amount }] : [])]
  const totalDed = deductions.reduce((t, x) => t + Number(x.amount), 0)
  return (
    <div className="payslip grid gap-5 text-sm">
      <div className="flex items-start justify-between gap-4 border-b pb-4">
        <div className="flex items-center gap-3">
          <span className="brand-mark" style={{ width: 40, height: 40 }}><img src="/logo-mark.png" alt="" width={512} height={512} /></span>
          <div><p className="font-semibold">PT Pandawa Amerta Packindo</p><p className="text-xs text-muted-foreground">Slip {kind === 'thr' ? 'THR' : kind === 'bonus' ? 'bonus' : 'gaji'} · {periodLabel(period)}</p></div>
        </div>
        <span className="rounded-md bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">RAHASIA</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><p className="text-xs text-muted-foreground">Nama</p><p className="font-medium">{name}</p></div>
        <div><p className="text-xs text-muted-foreground">NIP · Divisi</p><p className="font-medium">{nik}{department ? ` · ${department}` : ''}</p></div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <section>
          <p className="mb-2 text-xs font-medium text-success">Pendapatan</p>
          <ul className="grid gap-1.5">{(d.earnings ?? []).filter((x) => x.amount).map((x, i) => <li key={i} className="flex justify-between gap-3"><span>{x.name}</span><span className="money">{rupiah(x.amount)}</span></li>)}</ul>
          <p className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total pendapatan</span><span className="money">{rupiah(item.gross)}</span></p>
        </section>
        <section>
          <p className="mb-2 text-xs font-medium text-destructive">Potongan</p>
          <ul className="grid gap-1.5">{deductions.filter((x) => x.amount).map((x, i) => <li key={i} className="flex justify-between gap-3"><span>{x.name}</span><span className="money">{rupiah(x.amount)}</span></li>)}</ul>
          <p className="mt-2 flex justify-between border-t pt-2 font-semibold"><span>Total potongan</span><span className="money">{rupiah(totalDed)}</span></p>
        </section>
      </div>
      <div className="flex items-center justify-between rounded-lg bg-primary/[0.07] px-4 py-3">
        <span className="font-medium">Diterima (THP)</span>
        <span className="money text-xl font-semibold text-primary">{rupiah(item.thp)}</span>
      </div>
      {d.bpjs_company && !benefit ? <p className="text-xs text-muted-foreground">Iuran BPJS ditanggung perusahaan: {rupiah(d.bpjs_company)} (tidak mengurangi gaji).</p> : null}
    </div>
  )
}

type MySlip = { id: number; period: string; kind: string; pay_date: string | null; gross: number; deductions: number; bpjs_employee: number; pph21: number; thp: number; details: Details }

export function MyPayslips({ name, nik, department }: { name: string; nik: string; department: string | null }) {
  const [rows, setRows] = useState<MySlip[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<MySlip | null>(null)
  useEffect(() => { api<MySlip[]>('/api/hris/payslips').then(setRows).catch((e) => setError(errorMessage(e))) }, [])
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Slip gaji" description="Slip gaji dan THR yang sudah difinalkan HR. Data ini bersifat rahasia." />
      {error && <Alert tone="danger">{error}</Alert>}
      {!rows ? <Card><Skeleton rows={4} /></Card> : rows.length === 0 ? <Card><EmptyState icon={<Wallet />} title="Belum ada slip gaji" description="Slip akan muncul setelah payroll periode berjalan difinalkan." /></Card> : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <button key={r.id} onClick={() => setOpen(r)} className="group rounded-xl border bg-card p-5 text-left transition-colors hover:border-primary/40">
              <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">{r.kind === 'thr' ? 'THR' : r.kind === 'bonus' ? 'Bonus' : 'Gaji'} · {periodLabel(r.period)}</span><ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" /></div>
              <p className="money mt-2 text-2xl font-semibold">{rupiah(r.thp)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Bruto {rupiah(r.gross)}{r.pay_date ? ` · dibayar ${shortDate(r.pay_date)}` : ''}</p>
            </button>
          ))}
        </div>
      )}
      <Modal open={open !== null} onClose={() => setOpen(null)} title="Slip gaji" size="lg" footer={<>
        {open && <Button variant="secondary" icon={<FileText />} onClick={() => window.open(`/cetak/slip?item=${open.id}`, '_blank')}>PDF</Button>}
        {open && <Button variant="secondary" icon={<FileSpreadsheet />} onClick={() => { window.location.href = `/api/hris/payslips/xlsx?item=${open.id}` }}>Excel</Button>}
        <Button variant="secondary" icon={<Printer />} onClick={() => window.print()}>Cetak</Button>
      </>}>
        {open && <Payslip name={name} nik={nik} department={department} period={open.period} kind={open.kind} item={open} />}
      </Modal>
    </div>
  )
}
