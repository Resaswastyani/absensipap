'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Calculator, Car, Gift, Store, UtensilsCrossed } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { Badge, Button, PageHeader, StatCard, Tabs, useToast } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { CrudTable } from './crud'
import { periodLabel, ReqStatus, rupiah, thisMonth, Toolbar, useUrlState } from './ui'

type R = Record<string, unknown> & { id: number }
type Run = { id: number; period: string; kind: string; status: string }
const sum = (rows: R[] | null, key: string) => (rows ?? []).reduce((t, r) => t + Number(r[key] ?? 0), 0)
const active = (v: unknown) => (v ? <Badge tone="success">Aktif</Badge> : <Badge>Nonaktif</Badge>)
const person = (r: R) => <span><span className="font-medium">{String(r.user_name)}</span>{r.nik ? <span className="sub">{String(r.nik)}</span> : null}</span>

function MonthPicker({ value, onChange, label = 'Periode' }: { value: string; onChange: (v: string) => void; label?: string }) {
  return <Input type="month" aria-label={label} className="w-44" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} />
}

/** Data ringkasan yang ikut dimuat ulang setiap kali tabel berubah. */
function useRows(entity: string, filters: Record<string, string>) {
  const [rows, setRows] = useState<R[] | null>(null)
  const key = JSON.stringify(filters)
  const load = useCallback(() => {
    api<R[]>(`/api/hris/master/${entity}?${new URLSearchParams(JSON.parse(key))}`).then(setRows).catch(() => setRows([]))
  }, [entity, key])
  useEffect(() => { load() }, [load])
  return { rows, reload: load }
}

/* ------------------------------------------------------------------ */
/* Bonus                                                               */
/* ------------------------------------------------------------------ */
export function BonusPage() {
  const toast = useToast()
  const router = useRouter()
  const [month, setMonth] = useState(thisMonth())
  const [busy, setBusy] = useState(false)
  const [run, setRun] = useState<Run | null>(null)
  const { rows, reload } = useRows('bonuses', { period: month })

  useEffect(() => {
    api<Run[]>('/api/hris/payroll').then((r) => setRun(r.find((x) => x.kind === 'bonus' && x.period === month) ?? null)).catch(() => setRun(null))
  }, [month])

  const process = async () => {
    setBusy(true)
    try {
      const r = await api<{ runId: number }>('/api/hris/payroll', { method: 'POST', body: { period: month, kind: 'bonus' } })
      toast('Bonus diproses. Periksa slipnya lalu finalkan.')
      router.push(`/hris/payroll/${r.runId}`)
    } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }
  const locked = run && run.status !== 'draft'

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Bonus"
        description="Isi bonus per pegawai untuk satu periode, lalu proses menjadi payroll jenis Bonus. Slip bonus terbit terpisah dari slip gaji, dengan PPh21 dihitung otomatis."
        actions={<>
          <MonthPicker value={month} onChange={setMonth} />
          <Button icon={<Calculator />} loading={busy} disabled={!rows?.length || Boolean(locked)} onClick={process}>{run ? 'Proses ulang' : 'Proses bonus'}</Button>
        </>} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Pegawai menerima" value={rows ? rows.length : '…'} icon={<Gift />} />
        <StatCard label="Total bonus" value={rows ? rupiah(sum(rows, 'amount')) : '…'} icon={<Gift />} tone="success" />
        <StatCard label={`Payroll bonus ${periodLabel(month)}`} icon={<Calculator />} tone="info"
          value={run ? <Link href={`/hris/payroll/${run.id}`} className="hover:underline"><ReqStatus status={run.status} /></Link> : <span className="text-base text-muted-foreground">Belum diproses</span>} />
      </div>
      <CrudTable<R> entity="bonuses" title={`Daftar bonus · ${periodLabel(month)}`} addLabel="Tambah bonus" filters={{ period: month }} readOnly={Boolean(locked)}
        searchKeys={['user_name', 'nik', 'note']} onChanged={reload} emptyText="Belum ada bonus di periode ini."
        fields={[
          { name: 'user_id', label: 'Pegawai', type: 'select', source: 'employees', required: true, wide: true },
          { name: 'period', label: 'Periode', type: 'month', required: true, defaultValue: month },
          { name: 'amount', label: 'Nominal bonus', type: 'money', required: true },
          { name: 'note', label: 'Keterangan', hint: 'Mis. Bonus produksi, Bonus tahunan.', wide: true },
        ]}
        columns={[
          { key: 'nik', label: 'NIP', wide: true, render: (r) => <span className="money text-muted-foreground">{String(r.nik)}</span> },
          { key: 'user_name', label: 'Nama', primary: true, render: (r) => <span><span className="font-medium">{String(r.user_name)}</span><span className="sub">{String(r.department ?? '')}</span></span> },
          { key: 'note', label: 'Keterangan', wide: true, render: (r) => (r.note as string) ?? '—' },
          { key: 'amount', label: 'Bonus', render: (r) => <span className="money font-semibold">{rupiah(r.amount as number)}</span> },
        ]} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Kantin                                                              */
/* ------------------------------------------------------------------ */
export function CanteenPage() {
  const [tab, setTab] = useUrlState<'makan' | 'kantin'>('tab', 'makan')
  const [month, setMonth] = useState(thisMonth())
  const [canteen, setCanteen] = useState('')
  const { rows: canteens, reload: reloadCanteens } = useRows('canteens', {})
  const { rows, reload } = useRows('canteen_meals', { month, canteen })
  const options = (canteens ?? []).filter((c) => c.is_active).map((c) => ({ value: String(c.id), label: String(c.name) }))

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Kantin" description="Catatan makan pegawai di kantin per hari dan daftar kantin beserta harga per porsi. Rekap bulanan bisa dipakai untuk tagihan vendor atau potongan gaji." />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'makan', label: 'Catatan makan' }, { value: 'kantin', label: 'Daftar kantin', count: canteens?.length }]} />
      {tab === 'makan' ? (
        <>
          <Toolbar>
            <MonthPicker value={month} onChange={setMonth} />
            <NativeSelect aria-label="Kantin" className="w-52" value={canteen} onChange={(e) => setCanteen(e.target.value)}>
              <option value="">Semua kantin</option>
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </NativeSelect>
          </Toolbar>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Catatan" value={rows ? rows.length : '…'} icon={<UtensilsCrossed />} />
            <StatCard label="Porsi" value={rows ? sum(rows, 'qty').toLocaleString('id-ID') : '…'} icon={<UtensilsCrossed />} tone="info" />
            <StatCard label="Total nominal" value={rows ? rupiah(sum(rows, 'amount')) : '…'} icon={<UtensilsCrossed />} tone="success" />
          </div>
          <CrudTable<R> entity="canteen_meals" title={`Catatan makan · ${periodLabel(month)}`} addLabel="Catat makan" filters={{ month, canteen }} onChanged={reload}
            searchKeys={['user_name', 'nik', 'canteen_name', 'note']} emptyText="Belum ada catatan makan di periode ini."
            fields={[
              { name: 'user_id', label: 'Pegawai', type: 'select', source: 'employees', required: true, wide: true },
              { name: 'canteen_id', label: 'Kantin', type: 'select', options },
              { name: 'date', label: 'Tanggal', type: 'date', required: true },
              { name: 'qty', label: 'Porsi', type: 'number', required: true, defaultValue: 1 },
              { name: 'amount', label: 'Nominal (Rp)', type: 'money', hint: 'Total untuk porsi tersebut.' },
              { name: 'note', label: 'Catatan', wide: true },
            ]}
            columns={[
              { key: 'date', label: 'Tanggal', render: (r) => shortDate(String(r.date)) },
              { key: 'user_name', label: 'Pegawai', primary: true, render: person },
              { key: 'canteen_name', label: 'Kantin', wide: true, render: (r) => (r.canteen_name as string) ?? '—' },
              { key: 'qty', label: 'Porsi', render: (r) => String(r.qty) },
              { key: 'amount', label: 'Nominal', render: (r) => <span className="money">{rupiah(r.amount as number)}</span> },
            ]} />
        </>
      ) : (
        <CrudTable<R> entity="canteens" title="Daftar kantin" addLabel="Tambah kantin" searchKeys={['name', 'location']} onChanged={reloadCanteens}
          fields={[
            { name: 'name', label: 'Nama kantin / vendor', required: true }, { name: 'location', label: 'Lokasi' },
            { name: 'price', label: 'Harga per porsi', type: 'money' }, { name: 'is_active', label: 'Aktif', type: 'switch', defaultValue: true },
          ]}
          columns={[
            { key: 'name', label: 'Kantin', primary: true, render: (r) => <span><span className="font-medium">{String(r.name)}</span><span className="sub">{String(r.location ?? '')}</span></span> },
            { key: 'price', label: 'Harga/porsi', render: (r) => <span className="money">{rupiah(r.price as number)}</span> },
            { key: 'meals', label: 'Catatan', wide: true, render: (r) => String(r.meals) },
            { key: 'is_active', label: 'Status', render: (r) => active(r.is_active) },
          ]} />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Uang jalan                                                          */
/* ------------------------------------------------------------------ */
const TRAVEL_STATUS = [{ value: 'belum_dibayar', label: 'Belum dibayar' }, { value: 'dibayar', label: 'Dibayar' }]

export function TravelPage() {
  const [month, setMonth] = useState(thisMonth())
  const [status, setStatus] = useState('')
  const { rows, reload } = useRows('travel_allowances', { month, status })
  const unpaid = (rows ?? []).filter((r) => r.status === 'belum_dibayar')

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Uang jalan" description="Uang jalan driver dan pegawai lapangan per perjalanan: rute, kendaraan, jarak, dan status pembayarannya." />
      <Toolbar>
        <MonthPicker value={month} onChange={setMonth} />
        <NativeSelect aria-label="Status" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua status</option>
          {TRAVEL_STATUS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </NativeSelect>
      </Toolbar>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Perjalanan" value={rows ? rows.length : '…'} icon={<Car />} />
        <StatCard label="Total uang jalan" value={rows ? rupiah(sum(rows, 'amount')) : '…'} icon={<Car />} tone="info" />
        <StatCard label="Belum dibayar" value={rows ? rupiah(sum(unpaid, 'amount')) : '…'} hint={rows ? `${unpaid.length} perjalanan` : undefined} icon={<Car />} tone="warning" />
      </div>
      <CrudTable<R> entity="travel_allowances" title={`Uang jalan · ${periodLabel(month)}`} addLabel="Tambah uang jalan" filters={{ month, status }} onChanged={reload}
        searchKeys={['user_name', 'nik', 'route', 'vehicle']} emptyText="Belum ada uang jalan di periode ini."
        fields={[
          { name: 'user_id', label: 'Pegawai / driver', type: 'select', source: 'employees', required: true, wide: true },
          { name: 'date', label: 'Tanggal', type: 'date', required: true },
          { name: 'vehicle', label: 'Kendaraan', hint: 'Mis. nomor polisi.' },
          { name: 'route', label: 'Rute / tujuan', required: true, wide: true },
          { name: 'distance_km', label: 'Jarak (km)', type: 'number' },
          { name: 'amount', label: 'Uang jalan', type: 'money', required: true },
          { name: 'status', label: 'Status', type: 'select', options: TRAVEL_STATUS, required: true, defaultValue: 'belum_dibayar' },
          { name: 'note', label: 'Catatan', wide: true },
        ]}
        columns={[
          { key: 'date', label: 'Tanggal', render: (r) => shortDate(String(r.date)) },
          { key: 'user_name', label: 'Pegawai', primary: true, render: person },
          { key: 'route', label: 'Rute', render: (r) => <span><span>{String(r.route)}</span><span className="sub">{[r.vehicle, r.distance_km ? `${Number(r.distance_km).toLocaleString('id-ID')} km` : null].filter(Boolean).join(' · ')}</span></span> },
          { key: 'amount', label: 'Nominal', render: (r) => <span className="money">{rupiah(r.amount as number)}</span> },
          { key: 'status', label: 'Status', render: (r) => r.status === 'dibayar' ? <Badge tone="success">Dibayar</Badge> : <Badge tone="warning">Belum dibayar</Badge> },
        ]} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Kunjungan & toko                                                    */
/* ------------------------------------------------------------------ */
const RESULTS = [
  { value: 'kunjungan', label: 'Kunjungan' }, { value: 'order', label: 'Order' }, { value: 'penagihan', label: 'Penagihan' },
  { value: 'tutup', label: 'Toko tutup' }, { value: 'lainnya', label: 'Lainnya' },
]
const RESULT_LABEL = Object.fromEntries(RESULTS.map((r) => [r.value, r.label]))

export function VisitsPage() {
  const [tab, setTab] = useUrlState<'kunjungan' | 'toko'>('tab', 'kunjungan')
  const [month, setMonth] = useState(thisMonth())
  const [store, setStore] = useState('')
  const { rows: stores, reload: reloadStores } = useRows('stores', {})
  const { rows, reload } = useRows('store_visits', { month, store })
  const options = (stores ?? []).filter((s) => s.is_active).map((s) => ({ value: String(s.id), label: `${s.code} · ${s.name}` }))
  const visited = new Set((rows ?? []).map((r) => r.store_id)).size

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Kunjungan & toko" description="Daftar toko/outlet pelanggan dan catatan kunjungan sales: jam datang-pulang serta hasilnya (order, penagihan, dll.)." />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'kunjungan', label: 'Kunjungan' }, { value: 'toko', label: 'Toko / outlet', count: stores?.length }]} />
      {tab === 'kunjungan' ? (
        <>
          <Toolbar>
            <MonthPicker value={month} onChange={setMonth} />
            <NativeSelect aria-label="Toko" className="w-60" value={store} onChange={(e) => setStore(e.target.value)}>
              <option value="">Semua toko</option>
              {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </NativeSelect>
          </Toolbar>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Kunjungan" value={rows ? rows.length : '…'} icon={<Store />} />
            <StatCard label="Toko dikunjungi" value={rows ? visited : '…'} hint={stores ? `dari ${options.length} toko aktif` : undefined} icon={<Store />} tone="info" />
            <StatCard label="Menghasilkan order" value={rows ? rows.filter((r) => r.result === 'order').length : '…'} icon={<Store />} tone="success" />
          </div>
          <CrudTable<R> entity="store_visits" title={`Kunjungan · ${periodLabel(month)}`} addLabel="Catat kunjungan" filters={{ month, store }} onChanged={reload}
            searchKeys={['user_name', 'store_name', 'note']} emptyText={options.length ? 'Belum ada kunjungan di periode ini.' : 'Tambahkan toko dulu di tab Toko / outlet.'}
            fields={[
              { name: 'user_id', label: 'Sales / pegawai', type: 'select', source: 'employees', required: true },
              { name: 'store_id', label: 'Toko', type: 'select', options, required: true },
              { name: 'date', label: 'Tanggal', type: 'date', required: true },
              { name: 'result', label: 'Hasil', type: 'select', options: RESULTS, required: true, defaultValue: 'kunjungan' },
              { name: 'time_in', label: 'Jam datang', type: 'time' }, { name: 'time_out', label: 'Jam pulang', type: 'time' },
              { name: 'note', label: 'Catatan', wide: true },
            ]}
            columns={[
              { key: 'date', label: 'Tanggal', render: (r) => <span><span>{shortDate(String(r.date))}</span>{r.time_in ? <span className="sub">{String(r.time_in)}{r.time_out ? `–${r.time_out}` : ''}</span> : null}</span> },
              { key: 'store_name', label: 'Toko', primary: true, render: (r) => <span className="font-medium">{String(r.store_name)}</span> },
              { key: 'user_name', label: 'Sales', wide: true, render: (r) => String(r.user_name) },
              { key: 'result', label: 'Hasil', render: (r) => <Badge tone={r.result === 'order' ? 'success' : r.result === 'tutup' ? 'warning' : 'info'}>{RESULT_LABEL[String(r.result)] ?? String(r.result)}</Badge> },
              { key: 'note', label: 'Catatan', wide: true, render: (r) => (r.note as string) ?? '—' },
            ]} />
        </>
      ) : (
        <CrudTable<R> entity="stores" title="Toko / outlet" addLabel="Tambah toko" searchKeys={['code', 'name', 'owner', 'address', 'sales_name']} onChanged={reloadStores}
          fields={[
            { name: 'code', label: 'Kode toko', required: true }, { name: 'name', label: 'Nama toko', required: true },
            { name: 'owner', label: 'Pemilik / PIC' }, { name: 'phone', label: 'Telepon' },
            { name: 'address', label: 'Alamat', wide: true },
            { name: 'sales_id', label: 'Sales penanggung jawab', type: 'select', source: 'employees' },
            { name: 'is_active', label: 'Aktif', type: 'switch', defaultValue: true },
          ]}
          columns={[
            { key: 'name', label: 'Toko', primary: true, render: (r) => <span><span className="font-medium">{String(r.name)}</span><span className="sub">{String(r.code)}{r.address ? ` · ${r.address}` : ''}</span></span> },
            { key: 'sales_name', label: 'Sales', wide: true, render: (r) => (r.sales_name as string) ?? '—' },
            { key: 'last_visit', label: 'Kunjungan terakhir', render: (r) => (r.last_visit ? shortDate(String(r.last_visit)) : <span className="text-muted-foreground">Belum pernah</span>) },
            { key: 'is_active', label: 'Status', render: (r) => active(r.is_active) },
          ]} />
      )}
    </div>
  )
}
