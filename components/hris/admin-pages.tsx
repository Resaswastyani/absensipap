'use client'

import { useEffect, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { UserCheck } from 'lucide-react'
import { LOOKUP_CATEGORIES, REQUEST_TYPES } from '@/lib/hris/types'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, Modal, PageHeader, Skeleton, Tabs, useToast } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { CrudTable } from './crud'
import { ReqStatus, rupiah, Toolbar, useUrlState } from './ui'
import { useMeta } from './use-meta'
import { Paged } from '../pager'
import { STATUS_LABEL as STL } from '@/lib/format'
const stLabel = (v: unknown) => (v == null || v === '' ? null : (STL[String(v)] ?? String(v).charAt(0).toUpperCase() + String(v).slice(1)))

type R = Record<string, unknown> & { id: number }
const yesNo = (v: unknown) => (v ? <Badge tone="success">Ya</Badge> : <span className="text-muted-foreground">Tidak</span>)
const active = (v: unknown) => (v ? <Badge tone="success">Aktif</Badge> : <Badge>Nonaktif</Badge>)

/* ------------------------------------------------------------------ */
/* Data master                                                         */
/* ------------------------------------------------------------------ */
export function MasterPage() {
  const [tab, setTab] = useUrlState<'kantor' | 'lookup' | 'libur' | 'pengumuman'>('tab', 'kantor')
  const [cat, setCat] = useUrlState<string>('cat', LOOKUP_CATEGORIES[0].key)
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const catDef = LOOKUP_CATEGORIES.find((c) => c.key === cat)

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Data master" description="Struktur organisasi dan referensi yang dipakai di seluruh HRIS: kantor, jabatan, level, tipe cuti, hari libur, dan pengumuman." />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'kantor', label: 'Kantor' }, { value: 'lookup', label: 'Referensi' },
        { value: 'libur', label: 'Hari libur' }, { value: 'pengumuman', label: 'Pengumuman' },
      ]} />

      {tab === 'kantor' && (
        <CrudTable<R> entity="branches" title="Kantor & cabang" addLabel="Tambah kantor" searchKeys={['code', 'name']}
          fields={[
            { name: 'code', label: 'Kode', required: true }, { name: 'name', label: 'Nama kantor', required: true },
            { name: 'parent_id', label: 'Induk', type: 'select', source: 'branches' },
            { name: 'office_location_id', label: 'Titik absensi (geofence)', type: 'select', source: 'locations', hint: 'Diatur di Pengaturan aplikasi Absensi.' },
            { name: 'phone', label: 'Telepon' }, { name: 'email', label: 'Email' },
            { name: 'address', label: 'Alamat', type: 'textarea' },
            { name: 'is_active', label: 'Aktif', type: 'switch', defaultValue: true },
          ]}
          columns={[
            { key: 'name', label: 'Kantor', render: (r) => <span><span className="font-medium">{String(r.name)}</span><span className="sub">{String(r.code)}{r.parent_name ? ` · induk ${r.parent_name}` : ''}</span></span> },
            { key: 'location_name', label: 'Titik absensi', render: (r) => (r.location_name as string) ?? '—' },
            { key: 'employees', label: 'Pegawai' },
            { key: 'address', label: 'Alamat', wide: true, render: (r) => <span className="block max-w-72 truncate">{(r.address as string) ?? '—'}</span> },
            { key: 'is_active', label: 'Status', render: (r) => active(r.is_active) },
          ]} />
      )}

      {tab === 'lookup' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <nav className="hidden content-start gap-0.5 lg:grid" aria-label="Kategori referensi">
            {LOOKUP_CATEGORIES.map((c) => (
              <button key={c.key} onClick={() => setCat(c.key)}
                className={cn('rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent', cat === c.key && 'bg-primary/10 font-medium text-primary hover:bg-primary/10')}>
                {c.label}
              </button>
            ))}
          </nav>
          <div className="grid grid-cols-1 gap-3">
            <NativeSelect className="lg:hidden" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori">
              {LOOKUP_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </NativeSelect>
            <CrudTable<R> key={cat} entity="lookups" filters={{ category: cat }} fixed={{ category: cat }} title={catDef?.label} description={catDef?.hint}
              addLabel="Tambah" searchKeys={['name', 'code']}
              fields={[
                { name: 'name', label: 'Nama', required: true }, { name: 'code', label: 'Kode (opsional)' },
                { name: 'sort', label: 'Urutan', type: 'number', defaultValue: 0 }, { name: 'is_active', label: 'Aktif', type: 'switch', defaultValue: true },
              ]}
              columns={[
                { key: 'name', label: 'Nama', render: (r) => <span className="font-medium">{String(r.name)}</span> },
                { key: 'code', label: 'Kode', render: (r) => (r.code as string) || '—' },
                { key: 'sort', label: 'Urutan' },
                { key: 'is_active', label: 'Status', render: (r) => active(r.is_active) },
              ]} />
          </div>
        </div>
      )}

      {tab === 'libur' && (
        <div className="grid grid-cols-1 gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Tahun</span>
            <Input type="number" className="w-28" value={year} onChange={(e) => setYear(e.target.value)} aria-label="Tahun" />
          </div>
          <CrudTable<R> entity="holidays" filters={{ year }} title="Hari libur & cuti bersama" description="Hari libur tidak dihitung sebagai hari kerja saat menghitung cuti dan izin."
            addLabel="Tambah hari libur"
            fields={[
              { name: 'date', label: 'Tanggal', type: 'date', required: true }, { name: 'name', label: 'Keterangan', required: true },
              { name: 'cuts_leave', label: 'Cuti bersama (potong saldo cuti)', type: 'switch' },
            ]}
            columns={[
              { key: 'date', label: 'Tanggal', render: (r) => <span className="font-medium">{shortDate(String(r.date))}</span> },
              { key: 'name', label: 'Keterangan' },
              { key: 'cuts_leave', label: 'Potong cuti', render: (r) => yesNo(r.cuts_leave) },
            ]} />
        </div>
      )}

      {tab === 'pengumuman' && (
        <CrudTable<R> entity="announcements" title="Pengumuman" description="Tampil di beranda HRIS seluruh pegawai." addLabel="Buat pengumuman"
          fields={[
            { name: 'title', label: 'Judul', required: true, wide: true }, { name: 'body', label: 'Isi', type: 'textarea', required: true },
            { name: 'publish_from', label: 'Tampil mulai', type: 'date' }, { name: 'publish_to', label: 'Tampil sampai', type: 'date' },
            { name: 'pinned', label: 'Sematkan di atas', type: 'switch' },
          ]}
          columns={[
            { key: 'title', label: 'Judul', render: (r) => <span><span className="font-medium">{String(r.title)}</span><span className="sub">{(r.author as string) ?? 'HR'} · {shortDate(String(r.created_at))}</span></span> },
            { key: 'publish', label: 'Periode tampil', render: (r) => r.publish_from || r.publish_to ? `${shortDate(r.publish_from as string)} – ${shortDate(r.publish_to as string)}` : 'Selalu' },
            { key: 'pinned', label: 'Disematkan', render: (r) => yesNo(r.pinned) },
          ]} />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pengaturan HR: approval, kebijakan cuti, payroll, komponen gaji      */
/* ------------------------------------------------------------------ */
const KIND_LABEL: Record<string, string> = { atasan: 'Atasan langsung', atasan2: 'Atasan dari atasan', user: 'Pegawai tertentu', admin: 'HR / Admin' }

export function SettingsPage() {
  const [tab, setTab] = useUrlState<'approval' | 'cuti' | 'payroll' | 'komponen'>('tab', 'approval')
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Pengaturan HR" description="Alur persetujuan berjenjang, kebijakan saldo cuti, parameter BPJS/PPh21, dan komponen gaji." />
      <Tabs value={tab} onChange={setTab} items={[
        { value: 'approval', label: 'Alur approval' }, { value: 'cuti', label: 'Saldo cuti' },
        { value: 'payroll', label: 'Payroll & BPJS' }, { value: 'komponen', label: 'Komponen gaji' },
      ]} />
      {tab === 'approval' && (
        <>
          <Alert tone="info">Aturan untuk jenis tertentu menggantikan aturan <strong>Semua jenis</strong>. Tahap dengan atasan kosong otomatis dilewati; bila tidak ada penyetuju, pengajuan diteruskan ke HR/Admin.</Alert>
          <CrudTable<R> entity="approval_rules" title="Alur persetujuan" addLabel="Tambah tahap"
            fields={[
              { name: 'request_type', label: 'Jenis pengajuan', type: 'select', required: true, options: [{ value: '*', label: 'Semua jenis (default)' }, ...REQUEST_TYPES.map((t) => ({ value: t.key, label: t.label }))] },
              { name: 'step', label: 'Tahap ke-', type: 'number', required: true, defaultValue: 1 },
              { name: 'approver_kind', label: 'Penyetuju', type: 'select', required: true, options: Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label })) },
              { name: 'approver_user_id', label: 'Pegawai penyetuju (jika "Pegawai tertentu")', type: 'select', source: 'employees' },
              { name: 'branch_id', label: 'Khusus kantor', type: 'select', source: 'branches' },
              { name: 'department_id', label: 'Khusus divisi', type: 'select', source: 'departments' },
              { name: 'note', label: 'Catatan', wide: true },
            ]}
            columns={[
              { key: 'request_type', label: 'Jenis', render: (r) => <span className="font-medium">{r.request_type === '*' ? 'Semua jenis' : REQUEST_TYPES.find((t) => t.key === r.request_type)?.label}</span> },
              { key: 'step', label: 'Tahap' },
              { key: 'approver_kind', label: 'Penyetuju', render: (r) => r.approver_kind === 'user' ? String(r.approver_name ?? '—') : KIND_LABEL[String(r.approver_kind)] },
              { key: 'scope', label: 'Berlaku', render: (r) => [r.branch_name, r.department_name].filter(Boolean).join(' · ') || 'Semua' },
              { key: 'note', label: 'Catatan', wide: true, render: (r) => (r.note as string) || '—' },
            ]} />
        </>
      )}
      {tab === 'cuti' && (
        <CrudTable<R> entity="leave_policies" title="Kebijakan saldo cuti tahunan" description="Saldo awal tiap tahun dihitung dari masa kerja (per 1 Januari), level, dan kantor. Aturan paling spesifik yang dipakai."
          addLabel="Tambah kebijakan"
          fields={[
            { name: 'years_from', label: 'Masa kerja dari (tahun)', type: 'number', required: true, defaultValue: 1 },
            { name: 'years_to', label: 'Masa kerja sampai (tahun)', type: 'number', required: true, defaultValue: 99 },
            { name: 'quota', label: 'Saldo (hari)', type: 'number', required: true, defaultValue: 12 },
            { name: 'level_id', label: 'Khusus level', type: 'select', source: 'lookup:level' },
            { name: 'branch_id', label: 'Khusus kantor', type: 'select', source: 'branches' },
            { name: 'note', label: 'Catatan' },
          ]}
          columns={[
            { key: 'masa', label: 'Masa kerja', render: (r) => <span className="font-medium">{String(r.years_from)} – {Number(r.years_to) >= 99 ? '∞' : String(r.years_to)} tahun</span> },
            { key: 'quota', label: 'Saldo', render: (r) => `${r.quota} hari` },
            { key: 'scope', label: 'Berlaku', render: (r) => [r.level_name, r.branch_name].filter(Boolean).join(' · ') || 'Semua' },
            { key: 'note', label: 'Catatan', render: (r) => (r.note as string) || '—' },
          ]} />
      )}
      {tab === 'payroll' && <PayrollSettingsForm />}
      {tab === 'komponen' && (
        <CrudTable<R> entity="salary_components" title="Komponen gaji" description="Daftar tunjangan dan potongan tetap yang dapat dipasang pada gaji pegawai." addLabel="Tambah komponen"
          fields={[
            { name: 'code', label: 'Kode', required: true }, { name: 'name', label: 'Nama', required: true },
            { name: 'kind', label: 'Jenis', type: 'select', required: true, options: [{ value: 'pendapatan', label: 'Pendapatan' }, { value: 'potongan', label: 'Potongan' }] },
            { name: 'sort', label: 'Urutan', type: 'number', defaultValue: 0 },
            { name: 'taxable', label: 'Kena pajak', type: 'switch', defaultValue: true }, { name: 'is_active', label: 'Aktif', type: 'switch', defaultValue: true },
          ]}
          columns={[
            { key: 'name', label: 'Komponen', render: (r) => <span><span className="font-medium">{String(r.name)}</span><span className="sub">{String(r.code)}</span></span> },
            { key: 'kind', label: 'Jenis', render: (r) => <Badge tone={r.kind === 'pendapatan' ? 'success' : 'danger'}>{r.kind === 'pendapatan' ? 'Pendapatan' : 'Potongan'}</Badge> },
            { key: 'taxable', label: 'Kena pajak', render: (r) => yesNo(r.taxable) },
            { key: 'is_active', label: 'Status', render: (r) => active(r.is_active) },
          ]} />
      )}
    </div>
  )
}

const PAYROLL_FIELDS: { name: string; label: string; unit: string; group: string }[] = [
  { name: 'bpjs_kes_company', label: 'BPJS Kesehatan — perusahaan', unit: '%', group: 'BPJS Kesehatan' },
  { name: 'bpjs_kes_employee', label: 'BPJS Kesehatan — pegawai', unit: '%', group: 'BPJS Kesehatan' },
  { name: 'bpjs_kes_max', label: 'Batas upah BPJS Kesehatan', unit: 'Rp', group: 'BPJS Kesehatan' },
  { name: 'jht_company', label: 'JHT — perusahaan', unit: '%', group: 'BPJS Ketenagakerjaan' },
  { name: 'jht_employee', label: 'JHT — pegawai', unit: '%', group: 'BPJS Ketenagakerjaan' },
  { name: 'jkk_company', label: 'JKK — perusahaan', unit: '%', group: 'BPJS Ketenagakerjaan' },
  { name: 'jkm_company', label: 'JKM — perusahaan', unit: '%', group: 'BPJS Ketenagakerjaan' },
  { name: 'jp_company', label: 'Jaminan Pensiun — perusahaan', unit: '%', group: 'BPJS Ketenagakerjaan' },
  { name: 'jp_employee', label: 'Jaminan Pensiun — pegawai', unit: '%', group: 'BPJS Ketenagakerjaan' },
  { name: 'jp_max', label: 'Batas upah Jaminan Pensiun', unit: 'Rp', group: 'BPJS Ketenagakerjaan' },
  { name: 'cutoff_day', label: 'Tanggal cut-off (0 = akhir bulan)', unit: 'tgl', group: 'Periode & lembur' },
  { name: 'work_days', label: 'Hari kerja per bulan', unit: 'hari', group: 'Periode & lembur' },
  { name: 'overtime_divisor', label: 'Pembagi upah lembur per jam', unit: '1/x', group: 'Periode & lembur' },
  { name: 'umr', label: 'UMR / UMK', unit: 'Rp', group: 'Periode & lembur' },
]

function PayrollSettingsForm() {
  const toast = useToast()
  const [v, setV] = useState<Record<string, string> | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    api<Record<string, number>>('/api/hris/payroll/settings')
      .then((s) => setV(Object.fromEntries(PAYROLL_FIELDS.map((f) => [f.name, String(s[f.name] ?? 0)]))))
      .catch((e) => setError(errorMessage(e)))
  }, [])
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!v) return
    setBusy(true); setError('')
    try { await api('/api/hris/payroll/settings', { method: 'PUT', body: v }); toast('Pengaturan payroll tersimpan.') } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  const groups = [...new Set(PAYROLL_FIELDS.map((f) => f.group))]
  return (
    <Card title="Parameter payroll" description="Dipakai saat menghitung gaji: iuran BPJS, PPh21 metode disetahunkan (PTKP & tarif progresif), dan lembur (Kepmenakertrans 102/2004).">
      {error && <Alert tone="danger" className="mb-4">{error}</Alert>}
      {!v ? <Skeleton rows={6} /> : (
        <form onSubmit={save} className="grid gap-6">
          {groups.map((g) => (
            <fieldset key={g} className="grid gap-4">
              <legend className="mb-3 text-sm font-medium">{g}</legend>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {PAYROLL_FIELDS.filter((f) => f.group === g).map((f) => (
                  <Field key={f.name} label={f.label} htmlFor={`ps-${f.name}`}>
                    <div className="relative">
                      <Input id={`ps-${f.name}`} type="number" step="any" min={0} className="money pr-12" value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} required />
                      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">{f.unit}</span>
                    </div>
                  </Field>
                ))}
              </div>
            </fieldset>
          ))}
          <div><Button type="submit" loading={busy}>Simpan pengaturan</Button></div>
        </form>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ */
/* Aset                                                                */
/* ------------------------------------------------------------------ */
const CONDITION = [
  { value: 'baik', label: 'Baik' }, { value: 'perlu_perbaikan', label: 'Perlu perbaikan' }, { value: 'rusak', label: 'Rusak' }, { value: 'hilang', label: 'Hilang' },
]
export function AssetsPage() {
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Aset perusahaan" description="Inventaris aset dan pemegangnya. Serah-terima oleh pegawai lewat pengajuan Permintaan/Pengembalian Aset." />
      <CrudTable<R> entity="assets" addLabel="Tambah aset" searchKeys={['code', 'name', 'holder_name', 'serial_no']}
        fields={[
          { name: 'code', label: 'Kode aset', required: true }, { name: 'name', label: 'Nama aset', required: true },
          { name: 'category_id', label: 'Kategori', type: 'select', source: 'lookup:kategori_aset' }, { name: 'serial_no', label: 'Nomor seri' },
          { name: 'purchase_date', label: 'Tanggal beli', type: 'date' }, { name: 'value', label: 'Nilai perolehan', type: 'money' },
          { name: 'condition_status', label: 'Kondisi', type: 'select', required: true, options: CONDITION, defaultValue: 'baik' },
          { name: 'holder_id', label: 'Pemegang', type: 'select', source: 'employees' },
          { name: 'branch_id', label: 'Lokasi kantor', type: 'select', source: 'branches' }, { name: 'note', label: 'Catatan' },
        ]}
        columns={[
          { key: 'name', label: 'Aset', render: (r) => <span><span className="font-medium">{String(r.name)}</span><span className="sub">{String(r.code)}{r.category ? ` · ${r.category}` : ''}</span></span> },
          { key: 'holder_name', label: 'Pemegang', render: (r) => (r.holder_name as string) ?? <span className="text-muted-foreground">Tersedia</span> },
          { key: 'branch_name', label: 'Lokasi', wide: true, render: (r) => (r.branch_name as string) ?? '—' },
          { key: 'value', label: 'Nilai', wide: true, render: (r) => <span className="money">{rupiah(r.value as number)}</span> },
          { key: 'condition_status', label: 'Kondisi', render: (r) => <ReqStatus status={String(r.condition_status)} /> },
        ]} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Rekrutmen                                                           */
/* ------------------------------------------------------------------ */
const STAGES = [
  { value: 'baru', label: 'Baru' }, { value: 'seleksi', label: 'Seleksi' }, { value: 'interview', label: 'Interview' },
  { value: 'tawaran', label: 'Tawaran' }, { value: 'diterima', label: 'Diterima' }, { value: 'ditolak', label: 'Ditolak' },
]
export function RecruitmentPage() {
  const [stage, setStage] = useUrlState<string>('stage', '')
  const [hire, setHire] = useState<{ row: R; reload: () => void } | null>(null)
  const [ptk, setPtk] = useState<R[] | null>(null)
  useEffect(() => { api<R[]>('/api/hris/requests?scope=all&type=ptk').then(setPtk).catch(() => setPtk([])) }, [])
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Rekrutmen" description="Permintaan tenaga kerja (PTK) dan pipeline kandidat sampai menjadi pegawai dengan NIP baru." />
      <Card title="Permintaan tenaga kerja" description="Diajukan lewat Pengajuan → Permintaan Tenaga Kerja." flush>
        {!ptk ? <div className="p-5"><Skeleton rows={2} /></div> : ptk.length === 0 ? <EmptyState title="Belum ada PTK" /> : (
          <Paged items={ptk} filters={[{ label: 'Status', get: (r) => stLabel(r.status) }, { label: 'Divisi', get: (r) => (r.department as string) ?? null }]}>{(pageRows) => (
            <table className="rtable">
              <thead><tr><th>Nomor</th><th>Ringkasan</th><th>Pemohon</th><th>Status</th></tr></thead>
              <tbody>{pageRows.map((r) => (
                <tr key={r.id}><td data-primary className="font-medium">{String(r.request_no)}</td><td data-label="Ringkasan">{String(r.summary ?? '—')}</td><td data-label="Pemohon">{String(r.user_name)}</td><td data-label="Status"><ReqStatus status={String(r.status)} /></td></tr>
              ))}</tbody>
            </table>
          )}</Paged>
        )}
      </Card>
      <div className="flex flex-wrap gap-2">
        {[{ value: '', label: 'Semua' }, ...STAGES].map((s) => (
          <button key={s.value} onClick={() => setStage(s.value)} className={cn('h-8 rounded-full border px-3 text-[13px] font-medium transition-colors hover:bg-accent', stage === s.value && 'border-primary bg-primary/10 text-primary hover:bg-primary/10')}>{s.label}</button>
        ))}
      </div>
      <CrudTable<R> entity="candidates" filters={stage ? { stage } : {}} title="Kandidat" addLabel="Tambah kandidat" searchKeys={['name', 'position', 'email']}
        fields={[
          { name: 'name', label: 'Nama lengkap', required: true }, { name: 'position', label: 'Posisi dilamar' },
          { name: 'email', label: 'Email' }, { name: 'phone', label: 'Telepon' },
          { name: 'source', label: 'Sumber', type: 'select', options: ['Jobstreet', 'LinkedIn', 'Referensi', 'Walk-in', 'Media sosial', 'Lainnya'].map((x) => ({ value: x, label: x })) },
          { name: 'stage', label: 'Tahap', type: 'select', required: true, options: STAGES, defaultValue: 'baru' },
          { name: 'score', label: 'Nilai (0–100)', type: 'number' },
          { name: 'notes', label: 'Catatan interview', type: 'textarea' },
        ]}
        columns={[
          { key: 'name', label: 'Kandidat', render: (r) => <span className="flex items-center gap-3"><Avatar name={String(r.name)} size={32} /><span><span className="block font-medium">{String(r.name)}</span><span className="sub">{(r.position as string) ?? '—'}</span></span></span> },
          { key: 'source', label: 'Sumber', wide: true, render: (r) => (r.source as string) ?? '—' },
          { key: 'score', label: 'Nilai', render: (r) => (r.score != null ? String(r.score) : '—') },
          { key: 'stage', label: 'Tahap', render: (r) => <ReqStatus status={String(r.stage)} /> },
        ]}
        rowActions={(r, reload) => r.hired_user_id
          ? <Link href={`/hris/pegawai/${r.hired_user_id}`} className="text-[13px] font-medium text-primary hover:underline">Lihat pegawai</Link>
          : (r.stage === 'tawaran' || r.stage === 'diterima') ? <Button size="sm" variant="secondary" icon={<UserCheck />} onClick={() => setHire({ row: r, reload })}>Jadikan pegawai</Button> : null} />
      <HireDialog target={hire} onClose={() => setHire(null)} />
    </div>
  )
}

function HireDialog({ target, onClose }: { target: { row: R; reload: () => void } | null; onClose: () => void }) {
  const toast = useToast()
  const { meta, reload: reloadMeta } = useMeta()
  const [v, setV] = useState({ nik: '', email: '', department_id: '', join_date: '', status_pekerjaan_id: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!target) return
    setError('')
    setV({ nik: '', email: String(target.row.email ?? ''), department_id: '', join_date: new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10), status_pekerjaan_id: '' })
    api<{ nik: string }>(`/api/hris/candidates/${target.row.id}/hire`).then((r) => setV((s) => ({ ...s, nik: r.nik }))).catch(() => {})
  }, [target])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!target) return
    setBusy(true); setError('')
    try {
      const res = await api<{ user_id: number }>(`/api/hris/candidates/${target.row.id}/hire`, {
        method: 'POST',
        body: { nik: v.nik, email: v.email, join_date: v.join_date, department_id: v.department_id ? Number(v.department_id) : null, status_pekerjaan_id: v.status_pekerjaan_id ? Number(v.status_pekerjaan_id) : null },
      })
      toast('Akun pegawai dibuat. Atur kata sandinya di menu Karyawan aplikasi Absensi.')
      target.reload(); reloadMeta(); onClose()
      window.location.href = `/hris/pegawai/${res.user_id}`
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  return (
    <Modal open={target !== null} onClose={onClose} title="Jadikan pegawai" description={target ? String(target.row.name) : ''}
      footer={<><Button variant="secondary" onClick={onClose}>Batal</Button><Button type="submit" form="hire-form" loading={busy}>Buat akun pegawai</Button></>}>
      <form id="hire-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {error && <Alert tone="danger" className="sm:col-span-2">{error}</Alert>}
        <Field label="NIP" htmlFor="h-nik" hint="Usulan otomatis, boleh diubah."><Input id="h-nik" required value={v.nik} onChange={(e) => setV({ ...v, nik: e.target.value })} /></Field>
        <Field label="Tanggal bergabung" htmlFor="h-join"><Input id="h-join" type="date" required value={v.join_date} onChange={(e) => setV({ ...v, join_date: e.target.value })} /></Field>
        <Field label="Email kerja" htmlFor="h-email" className="sm:col-span-2"><Input id="h-email" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
        <Field label="Divisi" htmlFor="h-dept">
          <NativeSelect id="h-dept" value={v.department_id} onChange={(e) => setV({ ...v, department_id: e.target.value })}>
            <option value="">—</option>{meta.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </NativeSelect>
        </Field>
        <Field label="Status kerja" htmlFor="h-status">
          <NativeSelect id="h-status" value={v.status_pekerjaan_id} onChange={(e) => setV({ ...v, status_pekerjaan_id: e.target.value })}>
            <option value="">—</option>{(meta.lookups.status_pekerjaan ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </NativeSelect>
        </Field>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Pinjaman                                                            */
/* ------------------------------------------------------------------ */
type Loan = { id: number; name: string; nik: string; principal: number; tenor: number; installment: number; start_period: string; paid_count: number; status: string; request_no: string | null }
export function LoansPage() {
  const [rows, setRows] = useState<Loan[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { api<Loan[]>('/api/hris/loans').then(setRows).catch((e) => setError(errorMessage(e))) }, [])
  const outstanding = (rows ?? []).filter((l) => l.status === 'berjalan').reduce((t, l) => t + Number(l.principal) - Number(l.installment) * l.paid_count, 0)
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Pinjaman pegawai" description="Pinjaman terbentuk otomatis saat pengajuan pinjaman disetujui, lalu dicicil lewat potongan gaji setiap payroll final." />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card flush title="Daftar pinjaman" description={rows ? `Sisa pokok berjalan ${rupiah(outstanding)}` : undefined}>
        {!rows ? <div className="p-5"><Skeleton rows={4} /></div> : rows.length === 0 ? <EmptyState title="Belum ada pinjaman" /> : (
          <Paged items={rows} filters={[{ label: 'Status', get: (r) => stLabel(r.status) }]}>{(pageRows) => (
            <table className="rtable">
              <thead><tr><th>Pegawai</th><th>Pokok</th><th>Cicilan</th><th>Progres</th><th data-wide>Mulai</th><th>Status</th></tr></thead>
              <tbody>
                {pageRows.map((l) => (
                  <tr key={l.id}>
                    <td data-primary><span className="font-medium">{l.name}</span><span className="sub">{l.request_no ?? l.nik}</span></td>
                    <td data-label="Pokok" className="money">{rupiah(l.principal)}</td>
                    <td data-label="Cicilan" className="money">{rupiah(l.installment)} × {l.tenor}</td>
                    <td data-label="Progres">
                      <span className="flex items-center gap-2"><span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted"><span className="block h-full bg-primary" style={{ width: `${(l.paid_count / l.tenor) * 100}%` }} /></span>{l.paid_count}/{l.tenor}</span>
                    </td>
                    <td data-label="Mulai" data-wide>{l.start_period}</td>
                    <td data-label="Status"><ReqStatus status={l.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}</Paged>
        )}
      </Card>
    </div>
  )
}

