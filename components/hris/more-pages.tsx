'use client'

import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BadgeCheck, Download, Fingerprint, GraduationCap, Hash, ReceiptText, Search, Upload, Users, Wallet } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { dateTime, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Badge, Button, Card, EmptyState, Field, PageHeader, Skeleton, StatCard, Tabs, useToast } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { Switch } from '../ui/misc'
import { CrudTable } from './crud'
import { rupiah, Toolbar, useUrlState } from './ui'
import { optionsFor, useMeta } from './use-meta'
import { Paged } from '../pager'

type R = Record<string, unknown> & { id: number }
const thisYear = () => String(new Date().getFullYear())
const yesNo = (v: unknown) => (v ? <Badge tone="success">Ya</Badge> : <span className="text-muted-foreground">Tidak</span>)

/* ------------------------------------------------------------------ */
/* Tambah data pegawai                                                 */
/* ------------------------------------------------------------------ */
export function NewEmployeePage() {
  const toast = useToast()
  const router = useRouter()
  const { meta } = useMeta()
  const [f, setF] = useState<Record<string, string>>({ gender: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k: string) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await api<{ id: number; nip: string }>('/api/hris/employees', { method: 'POST', body: f })
      toast(`Pegawai ditambahkan dengan NIP ${r.nip}.`)
      router.push(`/hris/pegawai/${r.id}`)
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  const sel = (k: string, label: string, source: string) => (
    <Field label={label} htmlFor={`ne-${k}`}>
      <NativeSelect id={`ne-${k}`} value={f[k] ?? ''} onChange={set(k)}>
        <option value="">—</option>
        {optionsFor(meta, source).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </NativeSelect>
    </Field>
  )

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Tambah data pegawai" description="Pegawai baru tercatat di HRIS (data, cuti, payroll). Bila perlu absen lewat aplikasi, aktifkan akunnya di menu Karyawan aplikasi Absensi."
        actions={<Link href="/hris/upload?jenis=pegawai"><Button variant="secondary" icon={<Upload />}>Upload banyak pegawai</Button></Link>} />
      <Card>
        <form onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {error && <Alert tone="danger" className="sm:col-span-2 lg:col-span-3">{error}</Alert>}
          <Field label="Nama lengkap" htmlFor="ne-name"><Input id="ne-name" required maxLength={120} value={f.name ?? ''} onChange={set('name')} /></Field>
          <Field label="NIP" htmlFor="ne-nip" hint="Kosongkan untuk dibuat otomatis berurutan."><Input id="ne-nip" maxLength={30} value={f.nip ?? ''} onChange={set('nip')} /></Field>
          <Field label="Jenis kelamin" htmlFor="ne-gender">
            <NativeSelect id="ne-gender" value={f.gender} onChange={set('gender')}><option value="">—</option><option value="L">Laki-laki</option><option value="P">Perempuan</option></NativeSelect>
          </Field>
          <Field label="Email" htmlFor="ne-email"><Input id="ne-email" type="email" maxLength={150} value={f.email ?? ''} onChange={set('email')} /></Field>
          <Field label="Nomor HP" htmlFor="ne-phone"><Input id="ne-phone" maxLength={30} value={f.phone ?? ''} onChange={set('phone')} /></Field>
          <Field label="Tanggal bergabung" htmlFor="ne-join"><Input id="ne-join" type="date" value={f.join_date ?? ''} onChange={set('join_date')} /></Field>
          {sel('department_id', 'Divisi', 'departments')}
          {sel('jabatan_id', 'Jabatan', 'lookup:jabatan')}
          {sel('level_id', 'Level jabatan', 'lookup:level')}
          {sel('status_pekerjaan_id', 'Status kerja', 'lookup:status_pekerjaan')}
          {sel('branch_id', 'Kantor', 'branches')}
          {sel('atasan_id', 'Atasan langsung', 'employees')}
          <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
            <Link href="/hris/pegawai"><Button variant="secondary" type="button">Batal</Button></Link>
            <Button type="submit" loading={busy}>Simpan pegawai</Button>
          </div>
        </form>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Hasilkan NIP                                                        */
/* ------------------------------------------------------------------ */
export function NipPage() {
  const toast = useToast()
  const [d, setD] = useState<{ next: string; pending: R[] } | null>(null)
  const [pick, setPick] = useState<number[]>([])
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => api<{ next: string; pending: R[] }>('/api/hris/nip').then((r) => { setD(r); setPick([]) }).catch((e) => toast(errorMessage(e), 'danger')), [toast])
  useEffect(() => { load() }, [load])
  const run = async () => {
    setBusy(true)
    try { const r = await api<unknown[]>('/api/hris/nip', { method: 'POST', body: { user_ids: pick } }); toast(`${r.length} NIP dibuat.`); load() } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Hasilkan nomor induk pegawai" description="Berikan NIP berurutan (format 5 digit seperti di Altius) untuk pegawai yang belum memilikinya. Urutan mengikuti tanggal bergabung."
        actions={<Button icon={<Hash />} loading={busy} disabled={!pick.length} onClick={run}>Hasilkan {pick.length || ''} NIP</Button>} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <StatCard label="NIP berikutnya" value={d ? <span className="money">{d.next}</span> : '…'} icon={<Hash />} />
        <StatCard label="Pegawai tanpa NIP" value={d ? d.pending.length : '…'} icon={<Users />} tone="warning" />
      </div>
      <Card flush title="Pegawai belum ber-NIP">
        {!d ? <div className="p-5"><Skeleton rows={4} /></div> : d.pending.length === 0 ? <EmptyState icon={<BadgeCheck />} title="Semua pegawai aktif sudah punya NIP" /> : (
          <Paged items={d.pending} filters={[{ label: 'Divisi', get: (r) => (r.department as string) ?? null }]}>{(pageRows) => (
            <div className="overflow-x-auto"><table className="rtable">
              <thead><tr><th className="w-0"><input type="checkbox" aria-label="Pilih semua" className="size-4 accent-[var(--primary)]" checked={pick.length === d.pending.length}
                onChange={(e) => setPick(e.target.checked ? d.pending.map((p) => p.id) : [])} /></th><th>Nama</th><th>Divisi</th><th>Bergabung</th><th>NIK akun</th></tr></thead>
              <tbody>{pageRows.map((p) => (
                <tr key={p.id}>
                  <td><input type="checkbox" aria-label={`Pilih ${p.name}`} className="size-4 accent-[var(--primary)]" checked={pick.includes(p.id)} onChange={(e) => setPick(e.target.checked ? [...pick, p.id] : pick.filter((x) => x !== p.id))} /></td>
                  <td data-primary className="font-medium">{String(p.name)}</td><td data-label="Divisi">{String(p.department ?? '—')}</td>
                  <td data-label="Bergabung">{p.join_date ? shortDate(String(p.join_date)) : '—'}</td><td data-label="NIK akun" className="money text-muted-foreground">{String(p.nik)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}</Paged>
        )}
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Upload data (pegawai, absensi, shift, SPL)                          */
/* ------------------------------------------------------------------ */
const UPLOADS = {
  pegawai: { title: 'Upload data pegawai', desc: 'Tambah banyak pegawai sekaligus. NIP kosong dibuat otomatis.', cols: ['nip', 'nama', 'email', 'hp', 'divisi', 'jabatan', 'tanggal_masuk', 'jenis_kelamin'], sample: ['', 'Budi Santoso', 'budi@contoh.com', '0812xxxx', 'Produksi', 'Operator', '2026-12-01', 'L'] },
  absensi: { title: 'Upload absensi', desc: 'Data absensi dari mesin finger / rekap manual. Baris yang sudah ada diperbarui.', cols: ['nip', 'tanggal', 'jam_masuk', 'jam_pulang', 'status'], sample: ['00043', '2026-12-01', '07:02', '15:05', 'hadir'] },
  shift: { title: 'Upload shift 1 bulan', desc: 'Jadwal shift per hari per pegawai. Isi kolom shift dengan nama shift (mis. Shift 1) atau OFF.', cols: ['nip', 'tanggal', 'shift'], sample: ['00043', '2026-12-01', 'Shift 1'] },
  lembur: { title: 'Upload pengajuan SPL / lembur', desc: 'Pengajuan lembur massal; tiap baris menjadi pengajuan lembur yang masuk alur persetujuan.', cols: ['nip', 'tanggal', 'mulai', 'selesai', 'tipe', 'uraian'], sample: ['00043', '2026-12-01', '15:00', '18:00', 'Hari Kerja', 'Kejar target produksi'] },
} as const
type UploadKind = keyof typeof UPLOADS
type UploadResult = { total: number; valid: number; results: { baris: number; ok: boolean; pesan: string }[] }

function parseCsv(text: string): Record<string, string>[] {
  const src = text.replace(/^﻿/, '')
  const first = src.split(/\r?\n/, 1)[0] ?? ''
  const delim = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : first.includes('\t') ? '\t' : ','
  const rows: string[][] = []
  let row: string[] = [], cell = '', q = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c; continue }
    if (c === '"') q = true
    else if (c === delim) { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && src[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  const [head, ...body] = rows.filter((r) => r.some((x) => x.trim() !== ''))
  if (!head) return []
  const keys = head.map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''))
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])))
}

export function UploadPage() {
  const toast = useToast()
  const [jenis, setJenis] = useUrlState<UploadKind>('jenis', 'absensi')
  const def = UPLOADS[jenis] ?? UPLOADS.absensi
  const [rows, setRows] = useState<Record<string, string>[] | null>(null)
  const [file, setFile] = useState('')
  const [res, setRes] = useState<UploadResult | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { setRows(null); setRes(null); setFile(''); setSaved(false) }, [jenis])

  const template = () => {
    const csv = '﻿' + [def.cols.join(';'), def.sample.join(';')].join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `template-${jenis}.csv`; a.click(); URL.revokeObjectURL(a.href)
  }
  const send = async (data: Record<string, string>[], simpan: boolean) => {
    setBusy(true)
    try {
      const r = await api<UploadResult>('/api/hris/upload', { method: 'POST', body: { jenis, rows: data, simpan } })
      setRes(r); setSaved(simpan)
      if (simpan) toast(`${r.valid} dari ${r.total} baris tersimpan.`, r.valid === r.total ? 'success' : 'info')
    } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 3_000_000) return toast('File terlalu besar (maks. 3 MB).', 'danger')
    const data = parseCsv(await f.text())
    if (!data.length) return toast('File tidak berisi data. Pastikan baris pertama berisi judul kolom.', 'danger')
    setFile(f.name); setRows(data); send(data, false)
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={def.title} description={def.desc}
        actions={<Button variant="secondary" icon={<Download />} onClick={template}>Unduh template</Button>} />
      <Card>
        <div className="grid gap-4">
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Jenis data" htmlFor="up-j">
              <NativeSelect id="up-j" className="w-64" value={jenis} onChange={(e) => setJenis(e.target.value as UploadKind)}>
                {Object.entries(UPLOADS).map(([k, v]) => <option key={k} value={k}>{v.title}</option>)}
              </NativeSelect>
            </Field>
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-dashed px-4 text-sm font-medium hover:bg-accent">
              <Upload className="size-4" /> {file || 'Pilih file CSV'}
              <input type="file" accept=".csv,text/csv,.txt" className="sr-only" onChange={onFile} />
            </label>
          </div>
          <p className="text-sm text-muted-foreground">Kolom: <span className="font-mono text-xs">{def.cols.join(' ; ')}</span>. Dari Excel, simpan sebagai <b>CSV</b>. File diperiksa dulu sebelum disimpan.</p>
        </div>
      </Card>
      {res && (
        <Card flush title={saved ? 'Hasil penyimpanan' : 'Pratinjau pemeriksaan'} description={`${res.valid} dari ${res.total} baris ${saved ? 'tersimpan' : 'valid'}`}
          actions={!saved && rows ? <Button icon={<BadgeCheck />} loading={busy} disabled={!res.valid} onClick={() => send(rows, true)}>Simpan {res.valid} baris valid</Button> : undefined}>
          <div className="max-h-[28rem] overflow-auto"><table className="rtable">
            <thead><tr><th className="w-0">Baris</th><th className="w-0">Status</th><th>Keterangan</th></tr></thead>
            <tbody>{res.results.map((r) => (
              <tr key={r.baris}><td data-label="Baris" className="money">{r.baris}</td>
                <td data-label="Status">{r.ok ? <Badge tone="success">{saved ? 'Tersimpan' : 'Valid'}</Badge> : <Badge tone="danger">Gagal</Badge>}</td>
                <td data-primary className={cn(!r.ok && 'text-destructive')}>{r.pesan}</td></tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Daftar gaji pegawai & setup user payroll                            */
/* ------------------------------------------------------------------ */
type Sal = { user_id: number; nik: string; name: string; department: string | null; jabatan: string | null; status_kerja: string | null; has_salary: number; base_salary: number | null; tunjangan: number; bpjs_enabled: number | null; in_payroll: number | null; bpjs_kes_base: number | null; bpjs_tk_base: number | null; ptkp_status: string | null; has_bank: number }

export function SalariesPage() {
  const toast = useToast()
  const [tab, setTab] = useUrlState<'gaji' | 'setup'>('tab', 'gaji')
  const [rows, setRows] = useState<Sal[] | null>(null)
  const [q, setQ] = useState('')
  const load = useCallback(() => api<Sal[]>('/api/hris/salaries').then(setRows).catch((e) => toast(errorMessage(e), 'danger')), [toast])
  useEffect(() => { load() }, [load])
  const list = useMemo(() => (rows ?? []).filter((r) => !q || `${r.name} ${r.nik} ${r.department ?? ''}`.toLowerCase().includes(q.toLowerCase())), [rows, q])
  const members = (rows ?? []).filter((r) => r.has_salary && r.in_payroll)
  const toggle = async (ids: number[], v: boolean) => {
    try { await api('/api/hris/salaries', { method: 'PATCH', body: { user_ids: ids, in_payroll: v } }); load() } catch (e) { toast(errorMessage(e), 'danger') }
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={tab === 'gaji' ? 'Daftar gaji pegawai' : 'Setup user payroll'}
        description={tab === 'gaji' ? 'Struktur gaji tiap pegawai: gaji pokok, tunjangan tetap, upah dasar BPJS, dan PTKP. Ubah lewat profil pegawai → Payroll & gaji.' : 'Tentukan pegawai yang ikut proses payroll bulanan. Anggota tetap muncul di payroll walau gajinya nol.'} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'gaji', label: 'Daftar gaji' }, { value: 'setup', label: 'Setup user payroll', count: members.length }]} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Pegawai aktif" value={rows ? rows.length : '…'} icon={<Users />} />
        <StatCard label="Anggota payroll" value={rows ? members.length : '…'} icon={<Wallet />} tone="success" />
        <StatCard label="Ikut BPJS" value={rows ? rows.filter((r) => r.has_salary && r.bpjs_enabled).length : '…'} icon={<BadgeCheck />} tone="info" />
      </div>
      <Card flush>
        <Toolbar>
          <div className="relative w-full sm:w-72"><Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Cari" placeholder="Cari nama / NIP / divisi" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {tab === 'setup' && rows && <div className="flex gap-2 sm:ml-auto">
            <Button size="sm" variant="secondary" onClick={() => toggle(list.map((r) => r.user_id), true)}>Masukkan semua yang tampil</Button>
            <Button size="sm" variant="secondary" onClick={() => toggle(list.map((r) => r.user_id), false)}>Keluarkan semua yang tampil</Button>
          </div>}
        </Toolbar>
        {!rows ? <div className="p-5"><Skeleton rows={6} /></div> : (
          <Paged items={list} search={false} filters={[{ label: 'Divisi', get: (r) => r.department }, { label: 'Status kerja', get: (r) => r.status_kerja }, { label: 'Gaji', get: (r) => (r.has_salary ? 'Sudah diatur' : 'Belum diatur') }]}>{(pageRows) => (
            <div className="overflow-x-auto"><table className="rtable">
              <thead><tr><th>NIP</th><th>Nama</th>{tab === 'gaji' ? <><th>Gaji pokok</th><th>Tunjangan tetap</th><th data-wide>Upah BPJS Kes / TK</th><th>BPJS</th><th data-wide>PTKP</th></> : <><th data-wide>Status kerja</th><th>Struktur gaji</th><th>Ikut payroll</th></>}</tr></thead>
              <tbody>{pageRows.map((r) => (
                <tr key={r.user_id}>
                  <td data-label="NIP" className="money text-muted-foreground">{r.nik}</td>
                  <td data-primary><Link href={`/hris/pegawai/${r.user_id}`} className="font-medium hover:underline">{r.name}</Link><span className="sub">{r.department ?? r.jabatan ?? ''}</span></td>
                  {tab === 'gaji' ? <>
                    <td data-label="Gaji pokok" className="money">{r.has_salary ? rupiah(r.base_salary) : <span className="text-muted-foreground">Belum diisi</span>}</td>
                    <td data-label="Tunjangan" className="money">{r.has_salary ? rupiah(r.tunjangan) : '—'}</td>
                    <td data-label="Upah BPJS" data-wide className="money text-xs">{r.bpjs_kes_base != null || r.bpjs_tk_base != null ? `${rupiah(r.bpjs_kes_base ?? 0)} / ${rupiah(r.bpjs_tk_base ?? 0)}` : 'Ikut gaji'}</td>
                    <td data-label="BPJS">{yesNo(r.has_salary && r.bpjs_enabled)}</td>
                    <td data-label="PTKP" data-wide>{r.ptkp_status ?? 'TK/0'}</td>
                  </> : <>
                    <td data-label="Status" data-wide>{r.status_kerja ?? '—'}</td>
                    <td data-label="Struktur">{r.has_salary ? <Badge tone="success">Ada</Badge> : <Badge>Belum</Badge>}</td>
                    <td data-label="Ikut payroll"><Switch aria-label={`Ikut payroll ${r.name}`} checked={Boolean(r.has_salary && r.in_payroll)} onCheckedChange={(c: boolean) => toggle([r.user_id], c)} /></td>
                  </>}
                </tr>
              ))}</tbody>
            </table></div>
          )}</Paged>
        )}
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Monitoring & pengaturan saldo klaim                                 */
/* ------------------------------------------------------------------ */
type ClaimRow = { id: number; nik: string; name: string; department: string | null; items: { category: string; quota: number | null; used: number; pending: number; remaining: number | null }[] }

export function ClaimBalancePage({ canSetup }: { canSetup: boolean }) {
  const [tab, setTab] = useUrlState<'monitoring' | 'atur'>('tab', 'monitoring')
  const [year, setYear] = useState(thisYear())
  const [d, setD] = useState<{ categories: string[]; rows: ClaimRow[] } | null>(null)
  const { meta } = useMeta()
  useEffect(() => { if (tab === 'monitoring') { setD(null); api<{ categories: string[]; rows: ClaimRow[] }>(`/api/hris/claim-balances?year=${year}`).then(setD).catch(() => setD({ categories: [], rows: [] })) } }, [year, tab])
  const cats = (meta.lookups.kategori_klaim ?? []).map((c) => ({ value: c.name, label: c.name }))

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={tab === 'monitoring' ? 'Monitoring saldo klaim' : 'Pengaturan saldo klaim'}
        description="Plafon klaim per kategori per tahun (bisa dibedakan per level jabatan), dibandingkan dengan klaim yang sudah disetujui."
        actions={<Input type="number" aria-label="Tahun" className="w-28" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} />} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'monitoring', label: 'Monitoring' }, ...(canSetup ? [{ value: 'atur' as const, label: 'Pengaturan plafon' }] : [])]} />
      {tab === 'monitoring' ? (
        <Card flush>
          {!d ? <div className="p-5"><Skeleton rows={6} /></div> : d.categories.length === 0 ? <EmptyState icon={<ReceiptText />} title="Belum ada plafon maupun klaim di tahun ini" description="Atur plafon di tab Pengaturan plafon." /> : (
            <Paged items={d.rows} filters={[{ label: 'Divisi', get: (r) => r.department }]}>{(pageRows) => (
              <div className="overflow-x-auto"><table className="rtable">
                <thead><tr><th>NIP</th><th>Nama</th>{d.categories.map((c) => <th key={c}>{c}<span className="block text-[11px] font-normal text-muted-foreground">terpakai / plafon</span></th>)}</tr></thead>
                <tbody>{pageRows.map((r) => (
                  <tr key={r.id}>
                    <td data-label="NIP" className="money text-muted-foreground">{r.nik}</td>
                    <td data-primary className="font-medium">{r.name}<span className="sub">{r.department ?? ''}</span></td>
                    {r.items.map((it) => (
                      <td key={it.category} data-label={it.category} className="money text-sm">
                        <span className={cn(it.remaining != null && it.remaining < 0 && 'text-destructive')}>{rupiah(it.used)}</span>
                        <span className="text-muted-foreground"> / {it.quota == null ? '∞' : rupiah(it.quota)}</span>
                        {it.pending > 0 && <span className="block text-[11px] text-warning">+{rupiah(it.pending)} menunggu</span>}
                      </td>
                    ))}
                  </tr>
                ))}</tbody>
              </table></div>
            )}</Paged>
          )}
        </Card>
      ) : (
        <CrudTable<R> entity="claim_quotas" title={`Plafon klaim ${year}`} addLabel="Tambah plafon" filters={{ year }}
          fields={[
            { name: 'year', label: 'Tahun', type: 'number', required: true, defaultValue: year },
            { name: 'category', label: 'Kategori klaim', type: 'select', options: cats, required: true },
            { name: 'level_id', label: 'Level jabatan', type: 'select', source: 'lookup:level', hint: 'Kosongkan untuk semua level.' },
            { name: 'amount', label: 'Plafon setahun', type: 'money', required: true }, { name: 'note', label: 'Catatan', wide: true },
          ]}
          columns={[
            { key: 'category', label: 'Kategori', primary: true }, { key: 'level_name', label: 'Level', render: (r) => (r.level_name as string) ?? 'Semua level' },
            { key: 'amount', label: 'Plafon', render: (r) => <span className="money font-medium">{rupiah(r.amount as number)}</span> },
            { key: 'note', label: 'Catatan', wide: true, render: (r) => (r.note as string) ?? '—' },
          ]} />
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Pembelajaran                                                        */
/* ------------------------------------------------------------------ */
const TRAIN_STATUS = [{ value: 'rencana', label: 'Rencana' }, { value: 'berjalan', label: 'Berjalan' }, { value: 'selesai', label: 'Selesai' }, { value: 'batal', label: 'Batal' }]
const TRAIN_TONE: Record<string, 'info' | 'warning' | 'success' | 'neutral'> = { rencana: 'info', berjalan: 'warning', selesai: 'success', batal: 'neutral' }

export function TrainingPage() {
  const [tab, setTab] = useUrlState<'riwayat' | 'pantau'>('tab', 'riwayat')
  const [year, setYear] = useState(thisYear())
  const [rows, setRows] = useState<R[] | null>(null)
  const { meta } = useMeta()
  const load = useCallback(() => api<R[]>(`/api/hris/master/trainings?year=${year}`).then(setRows).catch(() => setRows([])), [year])
  useEffect(() => { load() }, [load])
  const done = (rows ?? []).filter((r) => r.status === 'selesai')
  const perPerson = useMemo(() => {
    const m = new Map<number, { name: string; department: string | null; n: number; hours: number; done: number; last: string | null }>()
    for (const e of meta.employees) m.set(e.id, { name: e.name, department: e.department, n: 0, hours: 0, done: 0, last: null })
    for (const r of rows ?? []) {
      const p = m.get(Number(r.user_id)); if (!p) continue
      p.n++; if (r.status === 'selesai') { p.done++; p.hours += Number(r.hours ?? 0) }
      if (!p.last || String(r.start_date) > p.last) p.last = String(r.start_date)
    }
    return [...m.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name))
  }, [rows, meta.employees])

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={tab === 'riwayat' ? 'Riwayat pembelajaran' : 'Pantau pembelajaran pegawai'}
        description="Catatan pelatihan, sertifikasi, dan kursus pegawai beserta jam belajarnya."
        actions={<Input type="number" aria-label="Tahun" className="w-28" min={2000} max={2100} value={year} onChange={(e) => setYear(e.target.value)} />} />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'riwayat', label: 'Riwayat' }, { value: 'pantau', label: 'Pantau per pegawai' }]} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Pelatihan" value={rows ? rows.length : '…'} icon={<GraduationCap />} />
        <StatCard label="Selesai" value={rows ? done.length : '…'} icon={<BadgeCheck />} tone="success" />
        <StatCard label="Total jam belajar" value={rows ? done.reduce((t, r) => t + Number(r.hours ?? 0), 0).toLocaleString('id-ID') : '…'} icon={<GraduationCap />} tone="info" />
      </div>
      {tab === 'riwayat' ? (
        <CrudTable<R> entity="trainings" title={`Pembelajaran ${year}`} addLabel="Catat pembelajaran" filters={{ year }} onChanged={load}
          searchKeys={['user_name', 'title', 'provider', 'category']} emptyText="Belum ada pembelajaran di tahun ini."
          fields={[
            { name: 'user_id', label: 'Pegawai', type: 'select', source: 'employees', required: true, wide: true },
            { name: 'title', label: 'Judul pelatihan', required: true, wide: true },
            { name: 'provider', label: 'Penyelenggara' }, { name: 'category', label: 'Kategori', hint: 'Mis. K3, Teknis, Soft skill.' },
            { name: 'start_date', label: 'Mulai', type: 'date', required: true }, { name: 'end_date', label: 'Selesai', type: 'date' },
            { name: 'hours', label: 'Jam belajar', type: 'number' }, { name: 'status', label: 'Status', type: 'select', options: TRAIN_STATUS, required: true, defaultValue: 'rencana' },
            { name: 'score', label: 'Nilai', type: 'number' }, { name: 'certificate_no', label: 'No. sertifikat' },
            { name: 'cost', label: 'Biaya', type: 'money' }, { name: 'note', label: 'Catatan', wide: true },
          ]}
          columns={[
            { key: 'title', label: 'Pelatihan', primary: true, render: (r) => <span><span className="font-medium">{String(r.title)}</span><span className="sub">{[r.provider, r.category].filter(Boolean).join(' · ')}</span></span> },
            { key: 'user_name', label: 'Pegawai', render: (r) => String(r.user_name) },
            { key: 'start_date', label: 'Tanggal', wide: true, render: (r) => `${shortDate(String(r.start_date))}${r.end_date ? ` – ${shortDate(String(r.end_date))}` : ''}` },
            { key: 'hours', label: 'Jam', render: (r) => (r.hours != null ? Number(r.hours).toLocaleString('id-ID') : '—') },
            { key: 'status', label: 'Status', render: (r) => <Badge tone={TRAIN_TONE[String(r.status)]}>{TRAIN_STATUS.find((s) => s.value === r.status)?.label}</Badge> },
          ]} />
      ) : (
        <Card flush>
          <Paged items={perPerson}>{(pageRows) => (
            <div className="overflow-x-auto"><table className="rtable">
              <thead><tr><th>Pegawai</th><th>Pelatihan</th><th>Selesai</th><th>Jam belajar</th><th data-wide>Terakhir</th></tr></thead>
              <tbody>{pageRows.map((p) => (
                <tr key={p.id}><td data-primary className="font-medium">{p.name}<span className="sub">{p.department ?? ''}</span></td>
                  <td data-label="Pelatihan">{p.n}</td><td data-label="Selesai">{p.done}</td>
                  <td data-label="Jam" className={cn('money', p.hours === 0 && 'text-muted-foreground')}>{p.hours.toLocaleString('id-ID')}</td>
                  <td data-label="Terakhir" data-wide>{p.last ? shortDate(p.last) : '—'}</td></tr>
              ))}</tbody>
            </table></div>
          )}</Paged>
        </Card>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Master jam kerja, dispensasi, WFO                                   */
/* ------------------------------------------------------------------ */
const DAYS = ['', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

export function WorkHoursPage() {
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Master jam kerja" description="Jam kerja / shift beserta istirahat dan toleransi terlambat. Dipakai bersama aplikasi Absensi untuk menghitung keterlambatan." />
      <CrudTable<R> entity="shifts" addLabel="Tambah jam kerja" searchKeys={['name']}
        fields={[
          { name: 'name', label: 'Nama', required: true }, { name: 'late_tolerance_minutes', label: 'Toleransi terlambat (menit)', type: 'number', defaultValue: 0 },
          { name: 'start_time', label: 'Jam masuk', type: 'time', required: true }, { name: 'end_time', label: 'Jam pulang', type: 'time', required: true },
          { name: 'break_start', label: 'Istirahat mulai', type: 'time' }, { name: 'break_end', label: 'Istirahat selesai', type: 'time' },
          { name: 'work_days', label: 'Hari kerja', hint: '1=Senin … 7=Minggu, pisahkan koma. Mis. 1,2,3,4,5,6', defaultValue: '1,2,3,4,5' },
          { name: 'is_off', label: 'Jadwal libur (OFF)', type: 'switch', defaultValue: false },
        ]}
        columns={[
          { key: 'name', label: 'Jam kerja', primary: true, render: (r) => <span><span className="font-medium">{String(r.name)}</span>{r.is_default ? <span className="sub">Bawaan</span> : null}</span> },
          { key: 'start_time', label: 'Jam', render: (r) => (r.is_off ? <Badge>OFF</Badge> : <span className="money">{String(r.start_time)}–{String(r.end_time)}</span>) },
          { key: 'break_start', label: 'Istirahat', wide: true, render: (r) => (r.break_start ? `${r.break_start}–${r.break_end}` : '—') },
          { key: 'late_tolerance_minutes', label: 'Toleransi', render: (r) => `${r.late_tolerance_minutes} mnt` },
          { key: 'work_days', label: 'Hari', wide: true, render: (r) => String(r.work_days).split(',').map((d) => DAYS[Number(d)]).join(', ') },
          { key: 'members', label: 'Pegawai', render: (r) => String(r.members) },
        ]} />
    </div>
  )
}

export function DispensationPage() {
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Dispensasi jam kerja" description="Tambahan toleransi terlambat pada tanggal tertentu, mis. bulan Ramadan, banjir, atau acara perusahaan. Langsung dipakai saat pegawai absen masuk." />
      <CrudTable<R> entity="dispensations" addLabel="Tambah dispensasi" searchKeys={['name', 'user_name', 'department_name']}
        fields={[
          { name: 'name', label: 'Keterangan', required: true, wide: true },
          { name: 'date_from', label: 'Dari tanggal', type: 'date', required: true }, { name: 'date_to', label: 'Sampai tanggal', type: 'date', required: true },
          { name: 'extra_minutes', label: 'Tambahan toleransi (menit)', type: 'number', required: true, defaultValue: 30 },
          { name: 'department_id', label: 'Khusus divisi', type: 'select', source: 'departments', hint: 'Kosongkan untuk semua divisi.' },
          { name: 'user_id', label: 'Khusus pegawai', type: 'select', source: 'employees', hint: 'Kosongkan untuk semua pegawai.' },
        ]}
        columns={[
          { key: 'name', label: 'Dispensasi', primary: true, render: (r) => <span className="font-medium">{String(r.name)}</span> },
          { key: 'date_from', label: 'Tanggal', render: (r) => `${shortDate(String(r.date_from))} – ${shortDate(String(r.date_to))}` },
          { key: 'extra_minutes', label: 'Tambahan', render: (r) => `+${r.extra_minutes} mnt` },
          { key: 'user_name', label: 'Berlaku untuk', render: (r) => (r.user_name as string) ?? (r.department_name as string) ?? 'Semua pegawai' },
        ]} />
    </div>
  )
}

export function WfoPage() {
  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Master WFO" description="Daftar pegawai yang bekerja dari kantor/lokasi tertentu pada rentang tanggal (Work From Office), termasuk lokasi absennya." />
      <CrudTable<R> entity="wfo" addLabel="Tambah jadwal WFO" searchKeys={['user_name', 'nik', 'location_name', 'note']}
        fields={[
          { name: 'user_id', label: 'Pegawai', type: 'select', source: 'employees', required: true, wide: true },
          { name: 'date_from', label: 'Dari tanggal', type: 'date', required: true }, { name: 'date_to', label: 'Sampai tanggal', type: 'date', required: true },
          { name: 'location_id', label: 'Lokasi kantor', type: 'select', source: 'locations' }, { name: 'note', label: 'Catatan' },
        ]}
        columns={[
          { key: 'user_name', label: 'Pegawai', primary: true, render: (r) => <span><span className="font-medium">{String(r.user_name)}</span><span className="sub">{String(r.nik)}</span></span> },
          { key: 'date_from', label: 'Tanggal', render: (r) => `${shortDate(String(r.date_from))} – ${shortDate(String(r.date_to))}` },
          { key: 'location_name', label: 'Lokasi', render: (r) => (r.location_name as string) ?? '—' },
          { key: 'note', label: 'Catatan', wide: true, render: (r) => (r.note as string) ?? '—' },
        ]} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Mesin absensi (Fingerspot / ADMS)                                   */
/* ------------------------------------------------------------------ */
export function DevicesPage() {
  const [tab, setTab] = useUrlState<'monitoring' | 'mesin'>('tab', 'monitoring')
  const [rows, setRows] = useState<R[] | null>(null)
  const [emp, setEmp] = useState<R[] | null>(null)
  const load = useCallback(() => api<R[]>('/api/hris/master/devices').then(setRows).catch(() => setRows([])), [])
  useEffect(() => { load(); api<R[]>('/api/hris/employees?status=active').then(setEmp).catch(() => setEmp([])) }, [load])
  const online = (r: R) => r.last_seen && Date.now() - Date.parse(String(r.last_seen).replace(' ', 'T') + '+07:00') < 15 * 60_000
  const withFinger = (emp ?? []).filter((e) => e.finger_id).length

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={tab === 'monitoring' ? 'Monitoring mesin absensi' : 'Master mesin absensi'}
        description="Mesin finger (Fingerspot/ADMS) yang terhubung ke server, kapan terakhir mengirim data, dan pemetaan ID finger pegawai." />
      <Tabs value={tab} onChange={setTab} items={[{ value: 'monitoring', label: 'Monitoring' }, { value: 'mesin', label: 'Daftar mesin', count: rows?.length }]} />
      {tab === 'monitoring' ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatCard label="Mesin terdaftar" value={rows ? rows.length : '…'} icon={<Fingerprint />} />
            <StatCard label="Online (15 menit)" value={rows ? rows.filter(online).length : '…'} icon={<Fingerprint />} tone="success" />
            <StatCard label="Pegawai ber-ID finger" value={emp ? `${withFinger} / ${emp.length}` : '…'} icon={<Users />} tone="info" />
          </div>
          <Alert tone="info">Mesin mengirim ke alamat <span className="font-mono text-xs">https://absensi.pandawaamerta.co.id/iclock</span>. Data jam absen dari mesin belum ditulis otomatis ke absensi; gunakan menu Upload absensi untuk memasukkan rekap mesin.</Alert>
          <Card flush title="Status mesin">
            {!rows ? <div className="p-5"><Skeleton rows={3} /></div> : rows.length === 0 ? <EmptyState icon={<Fingerprint />} title="Belum ada mesin yang terhubung" description="Mesin akan muncul otomatis begitu menghubungi server." /> : (
              <Paged items={rows}>{(pageRows) => (
                <div className="overflow-x-auto"><table className="rtable">
                  <thead><tr><th>Mesin</th><th>Status</th><th>Terakhir terhubung</th><th data-wide>IP</th><th data-wide>Koneksi</th></tr></thead>
                  <tbody>{pageRows.map((r) => (
                    <tr key={r.id}><td data-primary className="font-medium">{String(r.name ?? r.serial)}<span className="sub">{String(r.serial)}{r.location ? ` · ${r.location}` : ''}</span></td>
                      <td data-label="Status">{online(r) ? <Badge tone="success">Online</Badge> : <Badge tone="warning">Offline</Badge>}</td>
                      <td data-label="Terakhir">{r.last_seen ? dateTime(String(r.last_seen)) : '—'}</td>
                      <td data-label="IP" data-wide className="money text-xs">{String(r.last_ip ?? '—')}</td>
                      <td data-label="Koneksi" data-wide>{Number(r.hits ?? 0).toLocaleString('id-ID')}×</td></tr>
                  ))}</tbody>
                </table></div>
              )}</Paged>
            )}
          </Card>
        </>
      ) : (
        <CrudTable<R> entity="devices" addLabel="Daftarkan mesin" onChanged={load} searchKeys={['serial', 'name', 'location']}
          fields={[{ name: 'serial', label: 'Nomor seri (SN)', required: true }, { name: 'name', label: 'Nama mesin' }, { name: 'location', label: 'Lokasi', wide: true }]}
          columns={[
            { key: 'serial', label: 'Nomor seri', primary: true, render: (r) => <span className="money font-medium">{String(r.serial)}</span> },
            { key: 'name', label: 'Nama', render: (r) => (r.name as string) ?? '—' }, { key: 'location', label: 'Lokasi', render: (r) => (r.location as string) ?? '—' },
            { key: 'last_seen', label: 'Terakhir terhubung', render: (r) => (r.last_seen ? dateTime(String(r.last_seen)) : 'Belum pernah') },
          ]} />
      )}
    </div>
  )
}
