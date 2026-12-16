'use client'

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, Briefcase, Building2, CalendarCheck, CalendarDays, ChevronRight, Download, IdCard, Mail, MapPin, Package, Pencil, Phone, Plus, Search, Trash2, UserPlus, UserRound, Users, Wallet } from 'lucide-react'
import { PERSONAL_FIELDS, PTKP_STATUSES } from '@/lib/hris/types'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, PageHeader, Skeleton, Tabs, useToast } from '../kit'
import { Input, NativeSelect, Textarea } from '../ui/input'
import { Switch } from '../ui/misc'
import { DL, ReqStatus, rupiah, Toolbar } from './ui'
import { optionsFor, useMeta, type Opt } from './use-meta'
import { Paged } from '../pager'
import { RowActions } from '../row-actions'

type Emp = {
  id: number; nik: string; name: string; email: string | null; phone: string | null; is_active: number; hris_only?: number; position: string | null; department: string | null
  finger_id: string | null; gender: string | null; join_date: string | null; contract_end: string | null; branch: string | null; jabatan: string | null
  level: string | null; status_kerja: string | null; atasan: string | null; has_salary: number
}

function tenure(join: string | null) {
  if (!join) return null
  const months = Math.floor((Date.now() - Date.parse(join)) / (30.4375 * 86400000))
  if (months < 0) return 'Belum bergabung'
  const y = Math.floor(months / 12), m = months % 12
  return [y ? `${y} th` : '', m ? `${m} bln` : ''].filter(Boolean).join(' ') || '< 1 bln'
}

/* ------------------------------------------------------------------ */
/* Direktori                                                           */
/* ------------------------------------------------------------------ */
export function EmployeeDirectory() {
  const { meta } = useMeta()
  const [rows, setRows] = useState<Emp[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [dept, setDept] = useState('')
  const [branch, setBranch] = useState('')
  const [status, setStatus] = useState('active')

  const load = useCallback(async () => {
    const p = new URLSearchParams({ status })
    if (q) p.set('q', q)
    if (dept) p.set('department', dept)
    if (branch) p.set('branch', branch)
    try { setRows(await api<Emp[]>(`/api/hris/employees?${p}`)); setError('') } catch (e) { setError(errorMessage(e)) }
  }, [q, dept, branch, status])
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t) }, [load])

  const incomplete = (rows ?? []).filter((r) => !r.join_date || !r.jabatan || !r.status_kerja).length

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Pegawai" description="Data kepegawaian lengkap: jabatan, status kerja, atasan, BPJS, rekening, dan gaji."
        actions={<>
          <Button variant="secondary" icon={<Download />} onClick={() => { window.location.href = '/api/hris/reports?type=pegawai&format=csv' }}>Unduh CSV</Button>
          <Link href="/admin/karyawan" className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"><UserPlus className="size-4" />Tambah akun</Link>
        </>} />
      {incomplete > 0 && <Alert tone="warning"><strong>{incomplete} pegawai</strong> belum lengkap data HR-nya (tanggal bergabung, jabatan, atau status kerja). Lengkapi agar saldo cuti dan payroll akurat.</Alert>}
      <Card flush>
        <Toolbar>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Cari nama, NIP, email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari pegawai" />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:ml-auto sm:flex">
            <NativeSelect value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Divisi" className="sm:w-44">
              <option value="">Semua divisi</option>{meta.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </NativeSelect>
            <NativeSelect value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Kantor" className="sm:w-44">
              <option value="">Semua kantor</option>{meta.branches.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </NativeSelect>
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="sm:w-36">
              <option value="active">Aktif</option><option value="inactive">Nonaktif</option><option value="all">Semua</option>
            </NativeSelect>
          </div>
        </Toolbar>
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {!rows ? <div className="p-5"><Skeleton rows={8} /></div> : rows.length === 0 ? <EmptyState title="Tidak ada pegawai" /> : (
          <Paged items={rows} search={false} filters={[{ label: 'Status kerja', get: (r) => r.status_kerja }, { label: 'Jabatan', get: (r) => r.jabatan ?? r.position }]}>{(pageRows) => (
            <table className="rtable">
              <thead><tr><th>Pegawai</th><th>Jabatan</th><th data-wide>Kantor</th><th>Status kerja</th><th data-wide>Masa kerja</th><th data-wide>Atasan</th><th className="w-0" /></tr></thead>
              <tbody>
                {pageRows.map((r) => (
                  <tr key={r.id} className="cursor-pointer" onClick={() => { window.location.href = `/hris/pegawai/${r.id}` }}>
                    <td data-primary>
                      <span className="flex items-center gap-3">
                        <Avatar name={r.name} size={36} />
                        <span className="min-w-0">
                          <Link href={`/hris/pegawai/${r.id}`} className="block font-medium hover:underline" onClick={(e) => e.stopPropagation()}>{r.name}</Link>
                          <span className="sub">{r.nik}{r.department ? ` · ${r.department}` : ''}{r.hris_only ? ' · Khusus HRIS' : ''}</span>
                        </span>
                      </span>
                    </td>
                    <td data-label="Jabatan">{r.jabatan ?? r.position ?? '—'}<span className="sub">{r.level ?? ''}</span></td>
                    <td data-label="Kantor" data-wide>{r.branch ?? '—'}</td>
                    <td data-label="Status kerja">
                      {r.status_kerja ? <Badge tone={r.status_kerja === 'Tetap' ? 'success' : r.status_kerja === 'Kontrak' ? 'warning' : 'info'}>{r.status_kerja}</Badge> : <span className="text-muted-foreground">—</span>}
                      {r.contract_end && <span className="sub">s.d. {shortDate(r.contract_end)}</span>}
                    </td>
                    <td data-label="Masa kerja" data-wide>{tenure(r.join_date) ?? '—'}</td>
                    <td data-label="Atasan" data-wide>{r.atasan ?? '—'}</td>
                    <td data-label="Aksi"><RowActions onView={() => { window.location.href = `/hris/pegawai/${r.id}` }} onEdit={() => { window.location.href = `/hris/pegawai/${r.id}?ubah=1` }} /></td>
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

/* ------------------------------------------------------------------ */
/* Profil pegawai                                                      */
/* ------------------------------------------------------------------ */
type ProfileData = {
  user: { id: number; nik: string; name: string; email: string | null; phone: string | null; role: string; is_active: number; hris_only?: number; position: string | null; department_id: number | null; department: string | null; shift_id: number | null; shift_name: string | null }
  profile: (Record<string, unknown> & { personal: Record<string, unknown> }) | null
  salary: { base_salary: number; overtime_rate: number | null; bpjs_enabled: boolean; in_payroll?: boolean; bpjs_kes_base?: number | null; bpjs_tk_base?: number | null; components: Comp[] } | null
  balance: { year: number; quota: number; used: number; adjustment: number; remaining: number }
  subordinates: { id: number; name: string; position: string | null }[]
  assets: { id: number; code: string; name: string; condition_status: string }[]
  loans: { id: number; principal: number; tenor: number; installment: number; paid_count: number; start_period: string; status: string }[]
}
type Comp = { code?: string; name: string; kind: 'pendapatan' | 'potongan'; amount: number; taxable: boolean }

const P_FIELDS: { name: string; label: string; type?: 'date' | 'select' | 'text'; source?: string; options?: string[]; section: 'pekerjaan' | 'pribadi' | 'payroll' }[] = [
  { name: 'branch_id', label: 'Kantor', type: 'select', source: 'branches', section: 'pekerjaan' },
  { name: 'department_id', label: 'Divisi', type: 'select', source: 'departments', section: 'pekerjaan' },
  { name: 'departemen_id', label: 'Departemen', type: 'select', source: 'lookup:departemen', section: 'pekerjaan' },
  { name: 'sub_divisi_id', label: 'Sub divisi', type: 'select', source: 'lookup:sub_divisi', section: 'pekerjaan' },
  { name: 'jabatan_id', label: 'Jabatan', type: 'select', source: 'lookup:jabatan', section: 'pekerjaan' },
  { name: 'level_id', label: 'Level jabatan', type: 'select', source: 'lookup:level', section: 'pekerjaan' },
  { name: 'grade_id', label: 'Grade', type: 'select', source: 'lookup:grade', section: 'pekerjaan' },
  { name: 'status_pekerjaan_id', label: 'Status kerja', type: 'select', source: 'lookup:status_pekerjaan', section: 'pekerjaan' },
  { name: 'atasan_id', label: 'Atasan langsung', type: 'select', source: 'employees', section: 'pekerjaan' },
  { name: 'shift_id', label: 'Jam kerja / shift', type: 'select', source: 'shifts', section: 'pekerjaan' },
  { name: 'finger_id', label: 'ID mesin finger', section: 'pekerjaan' },
  { name: 'join_date', label: 'Tanggal bergabung', type: 'date', section: 'pekerjaan' },
  { name: 'permanent_date', label: 'Tanggal pengangkatan', type: 'date', section: 'pekerjaan' },
  { name: 'contract_end', label: 'Akhir kontrak', type: 'date', section: 'pekerjaan' },
  { name: 'resign_date', label: 'Tanggal resign', type: 'date', section: 'pekerjaan' },
  { name: 'gender', label: 'Jenis kelamin', type: 'select', options: ['L', 'P'], section: 'pribadi' },
  { name: 'birth_place', label: 'Tempat lahir', section: 'pribadi' },
  { name: 'birth_date', label: 'Tanggal lahir', type: 'date', section: 'pribadi' },
  { name: 'marital_status', label: 'Status menikah', type: 'select', options: ['Belum Menikah', 'Menikah', 'Cerai Hidup', 'Cerai Mati'], section: 'pribadi' },
  { name: 'ptkp_status', label: 'Status PTKP', type: 'select', options: PTKP_STATUSES, section: 'payroll' },
  { name: 'npwp', label: 'NPWP', section: 'payroll' },
  { name: 'bpjs_kesehatan', label: 'No. BPJS Kesehatan', section: 'payroll' },
  { name: 'bpjs_ketenagakerjaan', label: 'No. BPJS Ketenagakerjaan', section: 'payroll' },
  { name: 'bank_id', label: 'Bank', type: 'select', source: 'lookup:bank', section: 'payroll' },
  { name: 'bank_account', label: 'No. rekening', section: 'payroll' },
  { name: 'bank_account_name', label: 'Nama pemilik rekening', section: 'payroll' },
]

function nameOf(opts: Opt[], id: unknown) {
  return opts.find((o) => o.id === Number(id))?.name ?? null
}

/** Keadaan kosong ringkas untuk kartu kecil. */
function MiniEmpty({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-3 px-5 py-5 text-sm text-muted-foreground">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted [&_svg]:size-4">{icon}</span>{text}
    </div>
  )
}

export function EmployeeProfile({ id, isAdmin, self = false }: { id: number | 'me'; isAdmin: boolean; self?: boolean }) {
  const { meta } = useMeta()
  const [d, setD] = useState<ProfileData | null>(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'ringkas' | 'pekerjaan' | 'pribadi' | 'payroll'>('ringkas')
  const [editing, setEditing] = useState(false)
  // Dibuka dari tombol "Ubah" di daftar pegawai: langsung ke formulir
  useEffect(() => { if (isAdmin && !self && new URLSearchParams(window.location.search).get('ubah') === '1') setEditing(true) }, [isAdmin, self])
  const load = useCallback(() => api<ProfileData>(`/api/hris/employees/${id}`).then(setD).catch((e) => setError(errorMessage(e))), [id])
  useEffect(() => { load() }, [load])

  if (error) return <Alert tone="danger">{error}</Alert>
  if (!d) return <Card><Skeleton rows={8} /></Card>
  const p = d.profile ?? ({ personal: {} } as NonNullable<ProfileData['profile']>)
  const show = (f: (typeof P_FIELDS)[number]): ReactNode => {
    const v = f.name === 'department_id' ? d.user.department_id : f.name === 'shift_id' ? d.user.shift_id : p[f.name]
    if (v == null || v === '') return null
    if (f.type === 'date') return shortDate(String(v))
    if (f.source) return nameOf(optionsFor(meta, f.source), v) ?? `#${v}`
    if (f.name === 'gender') return v === 'L' ? 'Laki-laki' : 'Perempuan'
    return String(v)
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      {!self && <Link href="/hris/pegawai" className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Semua pegawai</Link>}
      <section className="overflow-hidden rounded-xl border bg-card shadow-xs">
        <div aria-hidden className="relative h-20 overflow-hidden bg-[#0d2231] sm:h-24 dark:bg-[#0f1f2c]">
          <div className="absolute -top-20 right-10 size-56 rounded-full bg-[#1ea7dc]/25 blur-3xl" />
          <img src="/logo-mark.png" alt="" width={512} height={512} className="pointer-events-none absolute top-1/2 right-4 size-40 -translate-y-1/2 -rotate-12 opacity-[0.08] brightness-0 invert select-none sm:right-10 sm:size-48" />
        </div>
        <div className="px-5 pb-5 sm:px-6">
          <div className="relative -mt-10 flex flex-col gap-3 sm:-mt-12 sm:flex-row sm:items-start sm:gap-5">
            <span className="w-fit shrink-0 rounded-full bg-card p-1 shadow-sm"><Avatar name={d.user.name} size={84} /></span>
            <div className="min-w-0 flex-1 sm:pt-16">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl leading-tight font-semibold tracking-tight sm:text-2xl">{d.user.name}</h1>
                {!d.user.is_active && <Badge tone="danger">Nonaktif</Badge>}
                {!!d.user.hris_only && <Badge tone="neutral">Khusus HRIS</Badge>}
                {typeof p.status_kerja === 'string' && <Badge tone="info">{p.status_kerja}</Badge>}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0">
                {(p.jabatan ?? d.user.position) && <span className="inline-flex items-center gap-1.5"><Briefcase />{String(p.jabatan ?? d.user.position)}</span>}
                {d.user.department && <span className="inline-flex items-center gap-1.5"><Building2 />{d.user.department}</span>}
                {!!p.branch_name && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin /><span className="truncate">{String(p.branch_name)}</span></span>}
              </div>
            </div>
            {isAdmin && !self && <Button icon={<Pencil />} onClick={() => setEditing(true)} className="w-full sm:mt-16 sm:w-auto">Ubah data</Button>}
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
            {([
              [IdCard, 'NIP', d.user.nik || '—', null],
              [CalendarDays, 'Bergabung', p.join_date ? shortDate(String(p.join_date)) : '—', p.join_date ? tenure(String(p.join_date)) : null],
              [CalendarCheck, `Saldo cuti ${d.balance.year}`, `${d.balance.remaining} hari`, `dari ${Number(d.balance.quota) + Number(d.balance.adjustment)} hari`],
              [UserRound, 'Atasan', (p.atasan_name as string) || '—', null],
            ] as const).map(([Icon, label, value, sub]) => (
              <div key={label} className="min-w-0 bg-card px-4 py-3">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><Icon className="size-3.5" />{label}</dt>
                <dd className="mt-1 truncate text-sm font-semibold">{value}{sub && <span className="block truncate text-xs font-normal text-muted-foreground sm:ml-1.5 sm:inline">{sub}</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {editing ? <ProfileEditor d={d} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); load() }} /> : (
        <>
          <Tabs value={tab} onChange={setTab} items={[
            { value: 'ringkas', label: 'Ringkasan' }, { value: 'pekerjaan', label: 'Pekerjaan' }, { value: 'pribadi', label: 'Data diri' }, { value: 'payroll', label: 'Payroll' },
          ]} />
          {tab === 'ringkas' && (() => {
            const total = Number(d.balance.quota) + Number(d.balance.adjustment)
            const used = Number(d.balance.used)
            const pct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
            return (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              <Card title={`Saldo cuti ${d.balance.year}`} description="Cuti tahunan">
                <div className="flex items-end justify-between gap-3">
                  <p className="flex items-baseline gap-1.5"><span className="text-4xl font-semibold tracking-tight tabular-nums">{d.balance.remaining}</span><span className="text-sm text-muted-foreground">hari tersisa</span></p>
                  <span className="pb-1 text-xs text-muted-foreground">{pct}% terpakai</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Cuti terpakai">
                  <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {([['Hak', d.balance.quota], ['Penyesuaian', d.balance.adjustment], ['Terpakai', d.balance.used]] as const).map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-muted/60 px-3 py-2.5">
                      <p className="truncate text-[11px] text-muted-foreground">{k}</p>
                      <p className="mt-0.5 font-semibold tabular-nums">{v}</p>
                    </div>
                  ))}
                </div>
              </Card>
              <Card title="Kontak" flush>
                <ul className="divide-y">
                  {([
                    [Mail, 'Email', d.user.email, d.user.email ? `mailto:${d.user.email}` : null],
                    [Phone, 'Telepon', d.user.phone, d.user.phone ? `tel:${d.user.phone}` : null],
                    [UserRound, 'Atasan', (p.atasan_name as string) || null, null],
                  ] as const).map(([Icon, label, value, href]) => (
                    <li key={label} className="flex items-center gap-3 px-5 py-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><Icon className="size-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        {value ? (href ? <a href={href} className="block truncate text-sm font-medium hover:text-primary hover:underline">{value}</a> : <p className="truncate text-sm font-medium">{value}</p>) : <p className="text-sm text-muted-foreground">—</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Bawahan langsung" flush actions={d.subordinates.length > 0 ? <Badge tone="neutral" dot={false}>{d.subordinates.length}</Badge> : undefined}>
                {d.subordinates.length === 0 ? <MiniEmpty icon={<Users />} text="Tidak ada bawahan langsung" /> : (
                  <ul className="max-h-64 divide-y overflow-y-auto">{d.subordinates.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-5 py-2.5"><Avatar name={s.name} size={30} />
                      <div className="min-w-0 flex-1">
                        {isAdmin ? <Link href={`/hris/pegawai/${s.id}`} className="block truncate text-sm font-medium hover:underline">{s.name}</Link> : <span className="block truncate text-sm font-medium">{s.name}</span>}
                        {s.position && <span className="block truncate text-xs text-muted-foreground">{s.position}</span>}
                      </div></li>
                  ))}</ul>
                )}
              </Card>
              <Card title="Aset dipegang" flush className="xl:col-span-2" actions={d.assets.length > 0 ? <Badge tone="neutral" dot={false}>{d.assets.length}</Badge> : undefined}>
                {d.assets.length === 0 ? <MiniEmpty icon={<Package />} text="Tidak ada aset yang dipegang" /> : (
                  <ul className="divide-y">{d.assets.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-sm"><span className="min-w-0 flex-1 truncate">{a.name}<span className="ml-2 text-xs text-muted-foreground">{a.code}</span></span><ReqStatus status={a.condition_status} /></li>
                  ))}</ul>
                )}
              </Card>
              <Card title="Pinjaman" flush actions={d.loans.length > 0 ? <Badge tone="neutral" dot={false}>{d.loans.length}</Badge> : undefined}>
                {d.loans.length === 0 ? <MiniEmpty icon={<Wallet />} text="Tidak ada pinjaman" /> : (
                  <ul className="divide-y">{d.loans.map((l) => (
                    <li key={l.id} className="flex items-center gap-3 px-5 py-2.5 text-sm"><span className="money flex-1">{rupiah(l.principal)}<span className="ml-2 text-xs text-muted-foreground">{l.paid_count}/{l.tenor}</span></span><ReqStatus status={l.status} /></li>
                  ))}</ul>
                )}
              </Card>
            </div>
            )
          })()}
          {tab === 'pekerjaan' && <Card><DL cols={3} items={P_FIELDS.filter((f) => f.section === 'pekerjaan').map((f) => [f.label, show(f)])} /></Card>}
          {tab === 'pribadi' && (
            <Card>
              <DL cols={3} items={[
                ...P_FIELDS.filter((f) => f.section === 'pribadi').map((f) => [f.label, show(f)] as [string, ReactNode]),
                ...PERSONAL_FIELDS.map((f) => {
                  const v = p.personal?.[f.name]
                  return [f.label, v == null || v === '' ? null : f.type === 'date' ? shortDate(String(v)) : String(v)] as [string, ReactNode]
                }),
              ]} />
            </Card>
          )}
          {tab === 'payroll' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card title="Pajak, BPJS & rekening"><DL items={P_FIELDS.filter((f) => f.section === 'payroll').map((f) => [f.label, show(f)])} /></Card>
              {isAdmin && (
                <Card title="Struktur gaji">
                  {!d.salary ? <EmptyState title="Gaji belum diatur" description="Klik Ubah data untuk mengisi gaji pokok dan tunjangan." /> : (
                    <div className="grid gap-4">
                      <DL items={[['Gaji pokok', rupiah(d.salary.base_salary)], ['Payroll bulanan', d.salary.in_payroll === false ? 'Tidak ikut' : 'Ikut'], ['Upah lembur/jam', d.salary.overtime_rate ? rupiah(d.salary.overtime_rate) : 'Otomatis (1/173)'], ['BPJS', d.salary.bpjs_enabled ? (d.salary.bpjs_tk_base || d.salary.bpjs_kes_base ? `Diikutkan · upah dasar ${rupiah(Number(d.salary.bpjs_tk_base || d.salary.bpjs_kes_base))}` : 'Diikutkan') : 'Tidak']]} />
                      {d.salary.components.length > 0 && (
                        <ul className="divide-y rounded-lg border">{d.salary.components.map((c, i) => (
                          <li key={i} className="flex items-center justify-between px-3 py-2 text-sm"><span>{c.name}</span><span className={cn('money font-medium', c.kind === 'potongan' && 'text-destructive')}>{c.kind === 'potongan' ? '−' : ''}{rupiah(c.amount)}</span></li>
                        ))}</ul>
                      )}
                    </div>
                  )}
                </Card>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Editor                                                              */
/* ------------------------------------------------------------------ */
function ProfileEditor({ d, onCancel, onSaved }: { d: ProfileData; onCancel: () => void; onSaved: () => void }) {
  const toast = useToast()
  const { meta } = useMeta()
  const p = d.profile ?? ({ personal: {} } as NonNullable<ProfileData['profile']>)
  const init: Record<string, string> = { name: d.user.name, email: d.user.email ?? '', phone: d.user.phone ?? '' }
  for (const f of P_FIELDS) {
    const v = f.name === 'department_id' ? d.user.department_id : f.name === 'shift_id' ? d.user.shift_id : p[f.name]
    init[f.name] = v == null ? '' : String(v)
  }
  const [v, setV] = useState(init)
  const [attend, setAttend] = useState(d.user.hris_only ? 'tidak' : 'ya')
  const [personal, setPersonal] = useState<Record<string, string>>(Object.fromEntries(PERSONAL_FIELDS.map((f) => [f.name, p.personal?.[f.name] == null ? '' : String(p.personal[f.name])])))
  const [salary, setSalary] = useState({
    base_salary: d.salary ? String(d.salary.base_salary) : '', overtime_rate: d.salary?.overtime_rate ? String(d.salary.overtime_rate) : '',
    bpjs_enabled: d.salary?.bpjs_enabled ?? true, in_payroll: d.salary?.in_payroll ?? true, bpjs_kes_base: d.salary?.bpjs_kes_base ? String(d.salary.bpjs_kes_base) : '', bpjs_tk_base: d.salary?.bpjs_tk_base ? String(d.salary.bpjs_tk_base) : '', components: d.salary?.components ?? [] as Comp[],
  })
  const [section, setSection] = useState<'pekerjaan' | 'pribadi' | 'payroll'>('pekerjaan')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [compAdd, setCompAdd] = useState('')

  const [componentsMaster, setComponentsMaster] = useState<{ code: string; name: string; kind: 'pendapatan' | 'potongan'; taxable: number; is_active: number }[]>([])
  useEffect(() => { api<typeof componentsMaster>('/api/hris/master/salary_components').then((r) => setComponentsMaster(r.filter((c) => c.is_active))).catch(() => {}) }, [])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    // Pertahankan kunci data diri lain (mis. dari impor Altius) yang tidak ada di formulir
    const known = new Set(PERSONAL_FIELDS.map((f) => f.name))
    const extra = Object.fromEntries(Object.entries(p.personal ?? {}).filter(([k, x]) => !known.has(k) && x != null))
    const profile: Record<string, unknown> = { name: v.name, email: v.email, phone: v.phone, personal: { ...extra, ...Object.fromEntries(Object.entries(personal).filter(([, x]) => x !== '')) } }
    if (d.user.role === 'employee') profile.ikut_absensi = attend === 'ya'
    for (const f of P_FIELDS) profile[f.name] = v[f.name] === '' ? null : v[f.name]
    const body = {
      profile,
      salary: salary.base_salary !== '' ? {
        base_salary: Number(salary.base_salary), overtime_rate: salary.overtime_rate ? Number(salary.overtime_rate) : null,
        bpjs_enabled: salary.bpjs_enabled, in_payroll: salary.in_payroll, bpjs_kes_base: salary.bpjs_kes_base ? Number(salary.bpjs_kes_base) : null, bpjs_tk_base: salary.bpjs_tk_base ? Number(salary.bpjs_tk_base) : null, components: salary.components.filter((c) => c.name && Number(c.amount) >= 0),
      } : null,
    }
    try { await api(`/api/hris/employees/${d.user.id}`, { method: 'PUT', body }); toast('Data pegawai tersimpan.'); onSaved() } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }

  const input = (f: (typeof P_FIELDS)[number]) => {
    const id = `pe-${f.name}`
    if (f.type === 'select') {
      const opts = f.options ? f.options.map((o) => ({ value: o, label: o === 'L' ? 'Laki-laki' : o === 'P' ? 'Perempuan' : o }))
        : optionsFor(meta, f.source ?? '').filter((o) => !(f.name === 'atasan_id' && o.id === d.user.id)).map((o) => ({ value: String(o.id), label: o.name }))
      return <NativeSelect id={id} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })}><option value="">—</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</NativeSelect>
    }
    return <Input id={id} type={f.type ?? 'text'} value={v[f.name]} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
  }

  return (
    <form onSubmit={save} className="grid grid-cols-1 gap-6">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav className="grid content-start gap-0.5 max-lg:grid-cols-3" aria-label="Bagian">
          {([['pekerjaan', 'Pekerjaan'], ['pribadi', 'Data diri'], ['payroll', 'Payroll & gaji']] as const).map(([k, l]) => (
            <button type="button" key={k} onClick={() => setSection(k)} className={cn('rounded-md px-3 py-2 text-left text-sm transition-colors hover:bg-accent max-lg:text-center', section === k && 'bg-primary/10 font-medium text-primary hover:bg-primary/10')}>{l}</button>
          ))}
        </nav>
        <Card>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {section === 'pekerjaan' && (
              <>
                <Field label="Nama lengkap" htmlFor="pe-name"><Input id="pe-name" required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></Field>
                <Field label="Email" htmlFor="pe-email"><Input id="pe-email" type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></Field>
                <Field label="Telepon" htmlFor="pe-phone"><Input id="pe-phone" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} /></Field>
                {P_FIELDS.filter((f) => f.section === 'pekerjaan').map((f) => <Field key={f.name} label={f.label} htmlFor={`pe-${f.name}`}>{input(f)}</Field>)}
                {d.user.role === 'employee' && (
                  <Field label="Ikut absensi aplikasi" htmlFor="pe-attend" hint={attend === 'ya' ? 'Muncul di dashboard absensi. Atur kata sandi lewat menu Karyawan di aplikasi Absensi.' : 'Hanya tercatat di HRIS; tidak bisa login dan tidak dihitung di absensi.'}>
                    <NativeSelect id="pe-attend" value={attend} onChange={(e) => setAttend(e.target.value)}><option value="ya">Ya, ikut absensi</option><option value="tidak">Tidak, khusus HRIS</option></NativeSelect>
                  </Field>
                )}
              </>
            )}
            {section === 'pribadi' && (
              <>
                {P_FIELDS.filter((f) => f.section === 'pribadi').map((f) => <Field key={f.name} label={f.label} htmlFor={`pe-${f.name}`}>{input(f)}</Field>)}
                {PERSONAL_FIELDS.map((f) => {
                  const id = `pp-${f.name}`
                  const set = (x: string) => setPersonal({ ...personal, [f.name]: x })
                  return (
                    <Field key={f.name} label={f.label} htmlFor={id} className={f.type === 'textarea' ? 'sm:col-span-2 xl:col-span-3' : ''}>
                      {f.type === 'textarea' ? <Textarea id={id} rows={2} value={personal[f.name]} onChange={(e) => set(e.target.value)} />
                        : f.type === 'select' ? (
                          <NativeSelect id={id} value={personal[f.name]} onChange={(e) => set(e.target.value)}>
                            <option value="">—</option>
                            {(f.options ?? (meta.lookups[f.lookup ?? ''] ?? []).map((o) => o.name)).map((o) => <option key={o} value={o}>{o}</option>)}
                          </NativeSelect>
                        ) : <Input id={id} type={f.type ?? 'text'} value={personal[f.name]} onChange={(e) => set(e.target.value)} />}
                    </Field>
                  )
                })}
              </>
            )}
            {section === 'payroll' && (
              <>
                {P_FIELDS.filter((f) => f.section === 'payroll').map((f) => <Field key={f.name} label={f.label} htmlFor={`pe-${f.name}`}>{input(f)}</Field>)}
                <div className="border-t pt-4 sm:col-span-2 xl:col-span-3"><p className="text-sm font-medium">Struktur gaji</p><p className="text-xs text-muted-foreground">Hanya terlihat oleh HR/admin.</p></div>
                <Field label="Gaji pokok" htmlFor="sal-base">
                  <div className="relative"><span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
                    <Input id="sal-base" inputMode="numeric" className="money pl-9" value={salary.base_salary ? Number(salary.base_salary).toLocaleString('id-ID') : ''} onChange={(e) => setSalary({ ...salary, base_salary: e.target.value.replace(/\D/g, '') })} /></div>
                </Field>
                <Field label="Upah lembur per jam" htmlFor="sal-ot" hint="Kosongkan untuk 1/173 × upah.">
                  <div className="relative"><span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
                    <Input id="sal-ot" inputMode="numeric" className="money pl-9" value={salary.overtime_rate ? Number(salary.overtime_rate).toLocaleString('id-ID') : ''} onChange={(e) => setSalary({ ...salary, overtime_rate: e.target.value.replace(/\D/g, '') })} /></div>
                </Field>
                <Field label="Ikut payroll bulanan" htmlFor="sal-inpay" hint="Tetap tampil di payroll walau gaji bulan itu nol."><div className="flex h-10 items-center"><Switch id="sal-inpay" checked={salary.in_payroll} onCheckedChange={(c: boolean) => setSalary({ ...salary, in_payroll: c })} /></div></Field>
                <Field label="Ikut BPJS" htmlFor="sal-bpjs"><div className="flex h-10 items-center"><Switch id="sal-bpjs" checked={salary.bpjs_enabled} onCheckedChange={(c: boolean) => setSalary({ ...salary, bpjs_enabled: c })} /></div></Field>
                {([['bpjs_kes_base', 'Upah dasar BPJS Kesehatan'], ['bpjs_tk_base', 'Upah dasar BPJS Ketenagakerjaan']] as const).map(([k, l]) => (
                  <Field key={k} label={l} htmlFor={`sal-${k}`} hint="Kosongkan keduanya untuk memakai gaji pokok + tunjangan tetap. Bila hanya satu diisi, program yang kosong tidak dipotong.">
                    <div className="relative"><span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
                      <Input id={`sal-${k}`} inputMode="numeric" className="money pl-9" value={salary[k] ? Number(salary[k]).toLocaleString('id-ID') : ''} onChange={(e) => setSalary({ ...salary, [k]: e.target.value.replace(/\D/g, '') })} /></div>
                  </Field>
                ))}
                <div className="grid gap-2 sm:col-span-2 xl:col-span-3">
                  <p className="text-sm font-medium">Tunjangan & potongan tetap</p>
                  {salary.components.length === 0 && <p className="text-sm text-muted-foreground">Belum ada komponen.</p>}
                  {salary.components.map((c, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_9rem_auto] items-center gap-2">
                      <span className="truncate text-sm">{c.name} <span className={cn('text-xs', c.kind === 'potongan' ? 'text-destructive' : 'text-success')}>{c.kind}</span></span>
                      <Input inputMode="numeric" className="money" aria-label={`Nominal ${c.name}`} value={c.amount ? Number(c.amount).toLocaleString('id-ID') : ''}
                        onChange={(e) => setSalary({ ...salary, components: salary.components.map((x, j) => j === i ? { ...x, amount: Number(e.target.value.replace(/\D/g, '')) } : x) })} />
                      <Button type="button" variant="ghost" size="icon-sm" aria-label="Hapus" onClick={() => setSalary({ ...salary, components: salary.components.filter((_, j) => j !== i) })}><Trash2 /></Button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <NativeSelect value={compAdd} onChange={(e) => setCompAdd(e.target.value)} aria-label="Komponen" className="sm:w-72">
                      <option value="">Pilih komponen…</option>
                      {componentsMaster.filter((m) => !salary.components.some((c) => c.code === m.code)).map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
                    </NativeSelect>
                    <Button type="button" variant="secondary" icon={<Plus />} disabled={!compAdd} onClick={() => {
                      const m = componentsMaster.find((x) => x.code === compAdd)
                      if (m) setSalary({ ...salary, components: [...salary.components, { code: m.code, name: m.name, kind: m.kind, taxable: Boolean(m.taxable), amount: 0 }] })
                      setCompAdd('')
                    }}>Tambah</Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </Card>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="secondary" onClick={onCancel}>Batal</Button>
        <Button type="submit" loading={busy}>Simpan perubahan</Button>
      </div>
    </form>
  )
}
