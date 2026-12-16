'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, Check, ChevronRight, Plus, Search, X } from 'lucide-react'
import { REQUEST_GROUPS, REQUEST_TYPE_MAP, REQUEST_TYPES, type RequestField, type RequestType } from '@/lib/hris/types'
import { api, errorMessage } from '@/lib/client'
import { dateTime, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Button, Card, EmptyState, Field, Modal, PageHeader, Skeleton, Tabs, useToast } from '../kit'
import { Input, NativeSelect, Textarea } from '../ui/input'
import { DL, ReqStatus, rupiah, thisMonth, Toolbar, TypeIcon, typeLabel, useUrlState } from './ui'
import { optionsFor, useMeta } from './use-meta'
import { Paged } from '../pager'
import { STATUS_LABEL as STL } from '@/lib/format'
import { RowActions } from '../row-actions'
const stLabel = (v: unknown) => (v == null || v === '' ? null : (STL[String(v)] ?? String(v).charAt(0).toUpperCase() + String(v).slice(1)))

export type ReqRow = {
  id: number; request_no: string; type: string; user_id: number; user_name: string; nik: string; department: string | null
  status: string; current_step: number; total_steps: number; start_date: string | null; end_date: string | null
  amount: number | null; summary: string | null; created_at: string; decided_at: string | null; waiting_for: string | null
}

/* ------------------------------------------------------------------ */
/* Field dinamis                                                       */
/* ------------------------------------------------------------------ */
function DynamicInput({ f, value, onChange }: { f: RequestField; value: string; onChange: (v: string) => void }) {
  const { meta } = useMeta()
  const id = `f-${f.name}`
  if (f.type === 'textarea') return <Textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} required={f.required} maxLength={2000} rows={3} />
  if (f.type === 'select') {
    let opts: { value: string; label: string }[] = []
    if (f.options) opts = f.options.map((o) => ({ value: o, label: o }))
    else if (f.lookup) opts = (meta.lookups[f.lookup] ?? []).map((o) => ({ value: f.name.endsWith('_id') ? String(o.id) : o.name, label: o.name }))
    else if (f.source) opts = optionsFor(meta, f.source).map((o) => ({ value: String(o.id), label: o.name }))
    return (
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)} required={f.required}>
        <option value="">{f.required ? 'Pilih…' : '— Tidak ada —'}</option>
        {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </NativeSelect>
    )
  }
  if (f.type === 'money') {
    const shown = value ? Number(value).toLocaleString('id-ID') : ''
    return (
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
        <Input id={id} inputMode="numeric" className="money pl-9" value={shown} required={f.required}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 13))} />
      </div>
    )
  }
  return <Input id={id} type={f.type === 'number' ? 'number' : f.type} step={f.type === 'number' ? 'any' : undefined} min={f.type === 'number' ? 0 : undefined}
    value={value} onChange={(e) => onChange(e.target.value)} required={f.required} maxLength={255} />
}

/* ------------------------------------------------------------------ */
/* Buat pengajuan                                                      */
/* ------------------------------------------------------------------ */
export function NewRequestDialog({ open, onClose, onCreated, isAdmin, initialType, forUser }: {
  open: boolean; onClose: () => void; onCreated: () => void; isAdmin: boolean; initialType?: string; forUser?: number
}) {
  const toast = useToast()
  const { meta } = useMeta()
  const [type, setType] = useState<RequestType | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  const [userId, setUserId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [balance, setBalance] = useState<{ remaining: number } | null>(null)

  useEffect(() => {
    if (!open) return
    setType(initialType ? REQUEST_TYPE_MAP[initialType] ?? null : null)
    setValues({}); setError(''); setUserId(forUser ? String(forUser) : '')
  }, [open, initialType, forUser])

  useEffect(() => {
    if (type?.key !== 'cuti' || !open) return
    api<{ remaining: number }[]>('/api/hris/leave-balances?mine=1').then((r) => {
      if (!isAdmin) setBalance(r[0] ?? null)
    }).catch(() => {})
  }, [type, open, isAdmin])

  const available = REQUEST_TYPES.filter((t) => (isAdmin || !t.adminOnly) && (!t.menu || meta.menus.includes(t.menu)))
  const set = (k: string, v: string) => setValues((s) => ({ ...s, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!type) return
    setBusy(true); setError('')
    try {
      const res = await api<{ request_no: string }>('/api/hris/requests', {
        method: 'POST',
        body: { type: type.key, user_id: userId ? Number(userId) : undefined, data: values },
      })
      toast(`Pengajuan ${res.request_no} terkirim.`)
      onCreated(); onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} size="lg"
      title={type ? type.label : 'Buat pengajuan'}
      description={type ? type.description : 'Pilih jenis pengajuan. Persetujuan mengikuti alur yang diatur HR.'}
      footer={type ? (
        <>
          {!initialType && <Button variant="ghost" icon={<ArrowLeft />} onClick={() => setType(null)} type="button">Ganti jenis</Button>}
          <Button variant="secondary" onClick={onClose} type="button">Batal</Button>
          <Button type="submit" form="req-form" loading={busy}>Kirim pengajuan</Button>
        </>
      ) : undefined}>
      {!type ? (
        <div className="grid gap-5">
          {REQUEST_GROUPS.map((g) => {
            const list = available.filter((t) => t.group === g)
            if (!list.length) return null
            return (
              <div key={g} className="grid gap-2">
                <p className="text-xs font-medium text-muted-foreground">{g}</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {list.map((t) => (
                    <button key={t.key} type="button" onClick={() => setType(t)}
                      className="group flex items-center gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none">
                      <TypeIcon type={t.key} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{t.label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{t.description}</span>
                      </span>
                      <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <form id="req-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {error && <Alert tone="danger" className="sm:col-span-2">{error}</Alert>}
          {type.key === 'cuti' && balance && <Alert tone="info" className="sm:col-span-2">Sisa saldo cuti tahunan Anda: <strong>{balance.remaining} hari</strong>. Cuti khusus tidak memotong saldo.</Alert>}
          {isAdmin && (
            <Field label="Diajukan untuk" htmlFor="f-user" className="sm:col-span-2" hint="Kosongkan untuk diri sendiri.">
              <NativeSelect id="f-user" value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">Saya sendiri</option>
                {meta.employees.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.nik}</option>)}
              </NativeSelect>
            </Field>
          )}
          {type.dates !== 'none' && (
            <>
              <Field label={type.dateLabels?.[0] ?? 'Tanggal'} htmlFor="f-start" className={type.dates === 'single' ? 'sm:col-span-2' : ''}>
                <Input id="f-start" type="date" required value={values.start_date ?? ''} onChange={(e) => set('start_date', e.target.value)} />
              </Field>
              {type.dates === 'range' && (
                <Field label={type.dateLabels?.[1] ?? 'Sampai'} htmlFor="f-end">
                  <Input id="f-end" type="date" required min={values.start_date} value={values.end_date ?? ''} onChange={(e) => set('end_date', e.target.value)} />
                </Field>
              )}
            </>
          )}
          {type.fields.filter((f) => isAdmin || !f.adminOnly).map((f) => (
            <Field key={f.name} label={f.required ? f.label : `${f.label} (opsional)`} htmlFor={`f-${f.name}`} hint={f.hint}
              className={f.type === 'textarea' ? 'sm:col-span-2' : ''}>
              <DynamicInput f={f} value={values[f.name] ?? ''} onChange={(v) => set(f.name, v)} />
            </Field>
          ))}
        </form>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Detail + aksi                                                       */
/* ------------------------------------------------------------------ */
type Detail = ReqRow & {
  payload: Record<string, unknown>; position: string | null; created_by: number; created_by_name: string
  steps: { step: number; approver_id: number | null; approver_label: string | null; status: string; note: string | null; decided_at: string | null; decided_by_name: string | null }[]
  balance: { remaining: number; quota: number; used: number; adjustment: number } | null
}

function renderValue(f: RequestField, v: unknown, meta: ReturnType<typeof useMeta>['meta']) {
  if (v == null || v === '') return null
  if (f.type === 'money') return rupiah(Number(v))
  if (f.type === 'date') return shortDate(String(v))
  if (f.type === 'select' && f.name.endsWith('_id')) {
    const src = f.lookup ? `lookup:${f.lookup}` : f.source ?? ''
    return optionsFor(meta, src).find((o) => o.id === Number(v))?.name ?? `#${v}`
  }
  return String(v)
}

export function RequestDetailDialog({ id, onClose, onChanged, me, isAdmin }: { id: number | null; onClose: () => void; onChanged: () => void; me: number; isAdmin: boolean }) {
  const toast = useToast()
  const { meta } = useMeta()
  const [d, setD] = useState<Detail | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) { setD(null); return }
    setNote(''); setError('')
    api<Detail>(`/api/hris/requests/${id}`).then(setD).catch((e) => setError(errorMessage(e)))
  }, [id])

  const act = async (action: 'approve' | 'reject' | 'cancel') => {
    if (!d) return
    if (action === 'reject' && !note.trim()) { setError('Tulis alasan penolakan.'); return }
    setBusy(action); setError('')
    try {
      await api(`/api/hris/requests/${d.id}`, { method: 'POST', body: { action, note } })
      toast(action === 'approve' ? 'Pengajuan disetujui.' : action === 'reject' ? 'Pengajuan ditolak.' : 'Pengajuan dibatalkan.')
      onChanged(); onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const def = d ? REQUEST_TYPE_MAP[d.type] : null
  const step = d?.steps.find((s) => s.step === d.current_step)
  const canDecide = Boolean(d && d.status === 'menunggu' && d.user_id !== me && (isAdmin || step?.approver_id === me))
  const canCancel = Boolean(d && d.status === 'menunggu' && (d.user_id === me || d.created_by === me || isAdmin))

  return (
    <Modal open={id != null} onClose={onClose} size="lg" title={d ? `${typeLabel(d.type)}` : 'Memuat…'} description={d?.request_no}
      footer={d && (canDecide || canCancel) ? (
        <>
          {canCancel && !canDecide && <Button variant="secondary" loading={busy === 'cancel'} onClick={() => act('cancel')}>Batalkan pengajuan</Button>}
          {canDecide && <Button variant="danger" icon={<X />} loading={busy === 'reject'} onClick={() => act('reject')}>Tolak</Button>}
          {canDecide && <Button variant="success" icon={<Check />} loading={busy === 'approve'} onClick={() => act('approve')}>Setujui</Button>}
        </>
      ) : undefined}>
      {error && <Alert tone="danger">{error}</Alert>}
      {!d ? <Skeleton rows={6} /> : (
        <div className="grid gap-5">
          <div className="flex items-center gap-3 rounded-lg border bg-muted/40 p-3">
            <Avatar name={d.user_name} size={40} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{d.user_name}</p>
              <p className="truncate text-xs text-muted-foreground">{d.nik} · {d.position || d.department || '—'}</p>
            </div>
            <ReqStatus status={d.status} />
          </div>

          <DL items={[
            ...(def?.dates !== 'none' && d.start_date ? [[def?.dates === 'range' ? 'Periode' : (def?.dateLabels?.[0] ?? 'Tanggal'),
              d.end_date && d.end_date !== d.start_date ? `${shortDate(d.start_date)} – ${shortDate(d.end_date)}` : shortDate(d.start_date)] as [string, string]] : []),
            ...(d.payload.hari_kerja ? [['Hari kerja', `${d.payload.hari_kerja} hari`] as [string, string]] : []),
            ...(d.type === 'lembur' && d.amount ? [['Durasi', `${String(d.amount).replace('.', ',')} jam`] as [string, string]] : []),
            ...(def?.fields ?? []).filter((f) => f.type !== 'textarea').map((f) => [f.label, renderValue(f, d.payload[f.name], meta)] as [string, React.ReactNode]),
            ['Diajukan', `${dateTime(d.created_at)}${d.created_by !== d.user_id ? ` oleh ${d.created_by_name}` : ''}`],
          ]} />
          {(def?.fields ?? []).filter((f) => f.type === 'textarea' && d.payload[f.name]).map((f) => (
            <div key={f.name}>
              <p className="text-xs text-muted-foreground">{f.label}</p>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line">{String(d.payload[f.name])}</p>
            </div>
          ))}
          {d.balance && <Alert tone="info">Saldo cuti {d.user_name.split(' ')[0]}: sisa <strong>{d.balance.remaining}</strong> dari {d.balance.quota + d.balance.adjustment} hari (terpakai {d.balance.used}).</Alert>}

          <div>
            <p className="mb-3 text-sm font-medium">Alur persetujuan</p>
            <ol className="grid gap-0">
              {d.steps.map((s, i) => {
                const active = d.status === 'menunggu' && s.step === d.current_step
                const dot = s.status === 'disetujui' ? 'bg-success text-white' : s.status === 'ditolak' ? 'bg-destructive text-white' : active ? 'bg-warning text-white' : 'bg-muted text-muted-foreground'
                return (
                  <li key={s.step} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < d.steps.length - 1 && <span className="absolute top-7 bottom-0 left-[13px] w-px bg-border" aria-hidden />}
                    <span className={cn('z-[1] grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold', dot)}>
                      {s.status === 'disetujui' ? <Check className="size-3.5" /> : s.status === 'ditolak' ? <X className="size-3.5" /> : s.step}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-medium">{s.approver_label || 'HR / Admin'}</p>
                      <p className="text-xs text-muted-foreground">
                        {s.status === 'menunggu' ? (active ? 'Menunggu keputusan' : 'Belum diproses') : `${s.status === 'disetujui' ? 'Disetujui' : 'Ditolak'}${s.decided_by_name ? ` oleh ${s.decided_by_name}` : ''} · ${dateTime(s.decided_at)}`}
                      </p>
                      {s.note && <p className="mt-1 rounded-md bg-muted px-2.5 py-1.5 text-[13px]">{s.note}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          </div>

          {canDecide && (
            <Field label="Catatan (wajib bila menolak)" htmlFor="decide-note">
              <Textarea id="decide-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
            </Field>
          )}
        </div>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Daftar pengajuan                                                    */
/* ------------------------------------------------------------------ */
function RequestTable({ rows, onOpen, showUser }: { rows: ReqRow[]; onOpen: (id: number) => void; showUser: boolean }) {
  return (
    <Paged items={rows} placeholder="Cari no. pengajuan, nama, ringkasan…" filters={[{ label: 'Jenis', get: (r) => typeLabel(r.type) }, { label: 'Status', get: (r) => stLabel(r.status) }, ...(showUser ? [{ label: 'Divisi', get: (r: ReqRow) => r.department }] : [])]}>{(pageRows) => (
      <table className="rtable">
        <thead>
          <tr>
            <th>Pengajuan</th>
            {showUser && <th>Pegawai</th>}
            <th>Tanggal</th>
            <th data-wide>Ringkasan</th>
            <th>Status</th>
            <th className="w-0"><span className="sr-only">Buka</span></th>
          </tr>
        </thead>
        <tbody>
          {pageRows.map((r) => (
            <tr key={r.id} className="cursor-pointer" onClick={() => onOpen(r.id)}>
              <td data-primary>
                <div className="flex items-center gap-3">
                  <TypeIcon type={r.type} size={34} />
                  <div className="min-w-0">
                    <span className="block font-medium">{typeLabel(r.type)}</span>
                    <span className="sub">{r.request_no}</span>
                  </div>
                </div>
              </td>
              {showUser && <td data-label="Pegawai"><span>{r.user_name}<span className="sub">{r.department ?? r.nik}</span></span></td>}
              <td data-label="Tanggal">{r.start_date ? (r.end_date && r.end_date !== r.start_date ? `${shortDate(r.start_date)} – ${shortDate(r.end_date)}` : shortDate(r.start_date)) : shortDate(r.created_at)}</td>
              <td data-label="Ringkasan" data-wide className="max-w-64 truncate text-muted-foreground">{r.summary || '—'}</td>
              <td data-label="Status">
                <span className="inline-flex flex-col items-end gap-0.5 md:items-start">
                  <ReqStatus status={r.status} />
                  {r.status === 'menunggu' && r.total_steps > 1 && <span className="text-[11px] text-muted-foreground">Tahap {r.current_step}/{r.total_steps}{r.waiting_for ? ` · ${r.waiting_for}` : ''}</span>}
                </span>
              </td>
              <td data-label="Aksi"><RowActions onView={() => onOpen(r.id)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    )}</Paged>
  )
}

export function RequestsPage({ scope, me, isAdmin }: { scope: 'mine' | 'inbox' | 'all'; me: number; isAdmin: boolean }) {
  const [rows, setRows] = useState<ReqRow[] | null>(null)
  const [error, setError] = useState('')
  const [status, setStatus] = useUrlState<string>('status', '')
  const [type, setType] = useUrlState<string>('type', '')
  const [month, setMonth] = useUrlState<string>('month', scope === 'all' ? thisMonth() : '')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [creatingType, setCreatingType] = useState<string | null>(null)

  const load = useCallback(async () => {
    const p = new URLSearchParams({ scope })
    if (status) p.set('status', status)
    if (type) p.set('type', type)
    if (month) p.set('month', month)
    if (q) p.set('q', q)
    try { setRows(await api<ReqRow[]>(`/api/hris/requests?${p}`)); setError('') } catch (e) { setError(errorMessage(e)) }
  }, [scope, status, type, month, q])
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t) }, [load])

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const r of rows ?? []) c[r.status] = (c[r.status] ?? 0) + 1
    return c
  }, [rows])

  const title = { mine: 'Pengajuan saya', inbox: 'Persetujuan', all: 'Semua transaksi' }[scope]
  const desc = {
    mine: 'Ajukan cuti, izin, lembur, klaim, dinas, dan lainnya. Pantau statusnya di sini.',
    inbox: 'Pengajuan yang menunggu keputusan Anda. Efeknya langsung tercatat ke absensi, saldo cuti, dan payroll.',
    all: 'Seluruh transaksi pegawai. Gunakan filter jenis dan bulan untuk menelusuri.',
  }[scope]

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={title} description={desc}
        actions={scope !== 'inbox' ? <Button icon={<Plus />} onClick={() => setCreating(true)}>Buat pengajuan</Button> : undefined} />

      {scope === 'mine' && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {['cuti', 'izin', 'lembur', 'koreksi_absensi', 'klaim', 'estimasi_dinas', 'izin_keluar', 'perubahan_data'].map((t) => (
            <QuickType key={t} type={t} onClick={() => setCreatingType(t)} />
          ))}
        </div>
      )}

      <Card flush>
        <Toolbar>
          {scope !== 'inbox' && (
            <Tabs value={status || 'semua'} onChange={(v) => setStatus(v === 'semua' ? '' : v)} items={[
              { value: 'semua', label: 'Semua' },
              { value: 'menunggu', label: 'Menunggu', count: !status ? counts.menunggu : undefined },
              { value: 'disetujui', label: 'Disetujui' },
              { value: 'ditolak', label: 'Ditolak' },
            ]} />
          )}
          <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
            {scope === 'all' && (
              <div className="relative col-span-2 sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input className="pl-9" placeholder="Cari nama / nomor" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" />
              </div>
            )}
            <NativeSelect value={type} onChange={(e) => setType(e.target.value)} aria-label="Jenis" className="sm:w-48">
              <option value="">Semua jenis</option>
              {REQUEST_TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </NativeSelect>
            {scope !== 'inbox' && <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Bulan" className="sm:w-40" />}
          </div>
        </Toolbar>
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {!rows ? <div className="p-5"><Skeleton rows={6} /></div>
          : rows.length === 0 ? <EmptyState title={scope === 'inbox' ? 'Tidak ada yang menunggu' : 'Belum ada pengajuan'} description={scope === 'inbox' ? 'Semua pengajuan sudah diproses.' : 'Pengajuan yang Anda buat akan muncul di sini.'} />
          : <RequestTable rows={rows} onOpen={setOpen} showUser={scope !== 'mine'} />}
      </Card>

      <NewRequestDialog open={creating || creatingType !== null} initialType={creatingType ?? undefined} isAdmin={isAdmin}
        onClose={() => { setCreating(false); setCreatingType(null) }} onCreated={load} />
      <RequestDetailDialog id={open} onClose={() => setOpen(null)} onChanged={load} me={me} isAdmin={isAdmin} />
    </div>
  )
}

function QuickType({ type, onClick }: { type: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2 rounded-xl border bg-card px-2 py-3 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.03] focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none">
      <TypeIcon type={type} size={36} />
      <span className="text-xs leading-tight font-medium">{typeLabel(type).replace('Rencana ', '').replace('Perubahan ', 'Ubah ')}</span>
    </button>
  )
}
