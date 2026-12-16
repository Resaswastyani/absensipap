'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, Bot, HelpCircle, Monitor, RefreshCw, Smartphone, Tablet, Trash2, Users } from 'lucide-react'
import { activityCategory, activityTitle, DEVICE_TYPE_LABEL, resourceLabel } from '@/lib/activity-labels'
import { api, errorMessage } from '@/lib/client'
import { dateTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Modal, PageHeader, Skeleton, useToast } from '../kit'
import { Paged } from '../pager'
import { RowActions } from '../row-actions'
import { Input, NativeSelect } from '../ui/input'
import { DL } from './ui'

/* ------------------------------------------------------------------ */
/* Log aktivitas                                                       */
/* ------------------------------------------------------------------ */
type Log = {
  id: number; user_id: number | null; user_name: string | null; role: string | null; action: string; entity: string | null; entity_id: number | null
  detail: string | null; ip: string | null; method: string | null; path: string | null; device_type: string | null; device: string | null
  os: string | null; browser: string | null; user_agent: string | null; created_at: string
}
type LogData = { rows: Log[]; users: { id: number; name: string }[]; from: string; to: string; truncated: boolean }
type LogRow = Log & { title: string; category: string; deviceLabel: string }

const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
const daysAgo = (n: number) => new Date(Date.now() + 7 * 3600e3 - n * 86400e3).toISOString().slice(0, 10)

export function DeviceIcon({ type, className }: { type: string | null; className?: string }) {
  const I = type === 'mobile' ? Smartphone : type === 'tablet' ? Tablet : type === 'desktop' ? Monitor : type === 'bot' ? Bot : HelpCircle
  return <I className={className} />
}

const CAT_TONE: Record<string, 'success' | 'danger' | 'info' | 'warning' | 'neutral'> = {
  'Akun & login': 'info', Absensi: 'success', 'Ekspor & cetak': 'neutral', Hapus: 'danger', 'Tempat sampah': 'warning', 'Tambah / kirim': 'success', Persetujuan: 'info', Ubah: 'warning',
}

export function ActivityLog({ embedded = false }: { embedded?: boolean }) {
  const [from, setFrom] = useState(daysAgo(6))
  const [to, setTo] = useState(today())
  const [user, setUser] = useState('')
  const [type, setType] = useState('')
  const [d, setD] = useState<LogData | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<LogRow | null>(null)
  const qs = `from=${from}&to=${to}${user ? `&user=${user}` : ''}${type ? `&type=${type}` : ''}`
  const load = useCallback(() => {
    if (!from || !to || from > to) return
    setD(null); setError('')
    api<LogData>(`/api/hris/activity?${qs}`).then(setD).catch((e) => setError(errorMessage(e)))
  }, [qs, from, to])
  useEffect(() => { load() }, [load])

  const rows = useMemo<LogRow[]>(() => (d?.rows ?? []).map((r) => ({
    ...r, title: activityTitle(r), category: activityCategory(r),
    deviceLabel: r.device ? `${r.device}` : r.device_type ? DEVICE_TYPE_LABEL[r.device_type] : 'Belum tercatat',
  })), [d])
  const stats = useMemo(() => ({
    total: rows.length,
    users: new Set(rows.map((r) => r.user_id).filter(Boolean)).size,
    mobile: rows.filter((r) => r.device_type === 'mobile' || r.device_type === 'tablet').length,
    desktop: rows.filter((r) => r.device_type === 'desktop').length,
  }), [rows])

  const range = (n: number) => { setFrom(daysAgo(n)); setTo(today()) }

  return (
    <div className="grid grid-cols-1 gap-6">
      {!embedded && <PageHeader title="Log aktivitas" description="Semua aksi semua pengguna: login, tambah, ubah, hapus, persetujuan, ekspor — lengkap dengan perangkat yang dipakai." />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([[Activity, 'Aktivitas', stats.total], [Users, 'Pengguna aktif', stats.users], [Smartphone, 'Dari HP / tablet', stats.mobile], [Monitor, 'Dari komputer', stats.desktop]] as const).map(([I, l, v]) => (
          <div key={l} className="flex items-center gap-3 rounded-xl border bg-card p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><I className="size-5" /></span>
            <div className="min-w-0"><p className="truncate text-xs text-muted-foreground">{l}</p><p className="text-xl font-semibold tabular-nums">{d ? v.toLocaleString('id-ID') : '—'}</p></div>
          </div>
        ))}
      </div>
      <Card flush title={embedded ? 'Log aktivitas' : undefined} description={embedded ? 'Semua aksi semua pengguna beserta perangkatnya.' : undefined}>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 border-b p-4 sm:flex sm:flex-wrap sm:items-center">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex">
            <Input type="date" className="min-w-0 sm:w-40" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" />
            <span className="text-sm text-muted-foreground">s/d</span>
            <Input type="date" className="min-w-0 sm:w-40" value={to} min={from} max={today()} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" />
          </div>
          <div className="flex gap-1">
            {([['Hari ini', 0], ['7 hari', 6], ['30 hari', 29]] as const).map(([l, n]) => (
              <button key={l} type="button" onClick={() => range(n)} className={cn('h-9 rounded-md px-2.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground', from === daysAgo(n) && to === today() && 'bg-muted font-medium text-foreground')}>{l}</button>
            ))}
          </div>
          <NativeSelect aria-label="Pengguna" className="sm:w-52" value={user} onChange={(e) => setUser(e.target.value)}>
            <option value="">Semua pengguna</option>
            {d?.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Jenis perangkat" className="sm:w-40" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Semua perangkat</option>
            {Object.entries(DEVICE_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </NativeSelect>
          <Button size="sm" variant="ghost" icon={<RefreshCw />} onClick={load} className="sm:ml-auto">Muat ulang</Button>
        </div>
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {d?.truncated && <div className="px-4 pt-4"><Alert tone="warning">Menampilkan 5.000 aktivitas terbaru. Persempit rentang tanggal untuk melihat semuanya.</Alert></div>}
        {!d ? <div className="p-5"><Skeleton rows={8} /></div> : rows.length === 0 ? <EmptyState icon={<Activity />} title="Belum ada aktivitas pada rentang ini" /> : (
          <Paged items={rows} label="aktivitas" resetKey={qs} placeholder="Cari aktivitas, pengguna, perangkat, IP…"
            search={(r) => `${r.title} ${r.user_name ?? ''} ${r.deviceLabel} ${r.os ?? ''} ${r.browser ?? ''} ${r.ip ?? ''} ${r.path ?? ''}`}
            filters={[
              { label: 'Kategori', get: (r) => r.category },
              { label: 'Perangkat', get: (r) => r.device ?? null },
              { label: 'Sistem operasi', get: (r) => r.os ?? null, all: 'Semua OS' },
              { label: 'Browser', get: (r) => r.browser ?? null },
            ]}>
            {(page) => (
              <table className="rtable">
                <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Perangkat</th><th data-wide>IP</th><th className="w-0"><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {page.map((r) => (
                    <tr key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
                      <td data-label="Waktu" className="whitespace-nowrap tabular-nums text-muted-foreground">{dateTime(r.created_at)}</td>
                      <td data-primary>
                        <span className="flex items-center gap-2.5">
                          <Avatar name={r.user_name ?? '?'} size={30} />
                          <span className="min-w-0"><span className="block truncate font-medium">{r.user_name ?? 'Tanpa akun'}</span>{r.role && <span className="sub">{r.role === 'admin' ? 'Admin' : 'Pegawai'}</span>}</span>
                        </span>
                      </td>
                      <td data-label="Aktivitas">
                        <span className="flex flex-col items-end gap-1 md:items-start">
                          <span className="font-medium">{r.title}</span>
                          <Badge tone={CAT_TONE[r.category] ?? 'neutral'}>{r.category}</Badge>
                        </span>
                      </td>
                      <td data-label="Perangkat">
                        <span className="inline-flex items-center gap-2 text-left">
                          <DeviceIcon type={r.device_type} className="size-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0"><span className="block truncate">{r.deviceLabel}</span>{(r.os || r.browser) && <span className="sub">{[r.os, r.browser].filter(Boolean).join(' · ')}</span>}</span>
                        </span>
                      </td>
                      <td data-label="IP" data-wide><code className="font-mono text-xs">{r.ip ?? '—'}</code></td>
                      <td data-label="Aksi"><RowActions onView={() => setOpen(r)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Paged>
        )}
      </Card>

      <Modal open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? ''} size="lg"
        footer={<Button variant="secondary" onClick={() => setOpen(null)}>Tutup</Button>}>
        {open && (
          <div className="grid gap-4">
            <DL items={[
              ['Waktu', dateTime(open.created_at)], ['Pengguna', open.user_name ?? 'Tanpa akun'], ['Kategori', open.category],
              ['Objek', open.entity ? `${resourceLabel(open.entity)}${open.entity_id ? ` #${open.entity_id}` : ''}` : null],
              ['Jenis perangkat', open.device_type ? DEVICE_TYPE_LABEL[open.device_type] ?? open.device_type : 'Belum tercatat'],
              ['Perangkat', open.device], ['Sistem operasi', open.os], ['Browser', open.browser], ['Alamat IP', open.ip],
              ['Permintaan', open.method && open.path ? `${open.method} ${open.path}` : null],
            ]} />
            {open.user_agent && (
              <div><p className="mb-1 text-xs text-muted-foreground">User-Agent</p><code className="block rounded-md bg-muted p-2.5 font-mono text-xs break-all">{open.user_agent}</code></div>
            )}
            {open.detail && (
              <div><p className="mb-1 text-xs text-muted-foreground">Rincian</p><code className="block rounded-md bg-muted p-2.5 font-mono text-xs break-all">{open.detail}</code></div>
            )}
            <p className="text-xs text-muted-foreground">Model HP Android terbaca bila browsernya mendukung (Chrome/Edge). iPhone hanya tercatat sebagai &ldquo;iPhone&rdquo; karena Apple tidak mengirim model perangkat.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tempat sampah                                                       */
/* ------------------------------------------------------------------ */
type TrashRow = { id: number; entity_table: string; entity_id: number; kind: string; label: string | null; row_count: number; deleted_at: string; deleted_by_name: string | null }

export function TrashPage() {
  const toast = useToast()
  const [rows, setRows] = useState<TrashRow[] | null>(null)
  const [error, setError] = useState('')
  const [act, setAct] = useState<{ row: TrashRow; mode: 'restore' | 'purge' } | null>(null)
  const [view, setView] = useState<TrashRow | null>(null)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => api<TrashRow[]>('/api/hris/trash').then(setRows).catch((e) => setError(errorMessage(e))), [])
  useEffect(() => { load() }, [load])

  const run = async () => {
    if (!act) return
    setBusy(true)
    try {
      await api(`/api/hris/trash/${act.row.id}${act.mode === 'restore' ? '' : ''}`, { method: act.mode === 'restore' ? 'POST' : 'DELETE' })
      toast(act.mode === 'restore' ? `"${act.row.label ?? act.row.kind}" dipulihkan.` : 'Dihapus permanen.')
      setAct(null); setView(null); load()
    } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Tempat sampah" description="Data yang dihapus disimpan di sini beserta data terkaitnya, dan bisa dipulihkan kapan saja." />
      <Card flush>
        {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
        {!rows ? <div className="p-5"><Skeleton rows={6} /></div> : rows.length === 0 ? <EmptyState icon={<Trash2 />} title="Tempat sampah kosong" description="Data yang dihapus akan muncul di sini dan bisa dipulihkan." /> : (
          <Paged items={rows} label="data" placeholder="Cari nama data…"
            filters={[{ label: 'Jenis', get: (r) => r.kind }, { label: 'Dihapus oleh', get: (r) => r.deleted_by_name, all: 'Semua penghapus' }]}>
            {(page) => (
              <table className="rtable">
                <thead><tr><th>Data</th><th>Jenis</th><th data-wide>Data terkait</th><th>Dihapus oleh</th><th>Waktu hapus</th><th className="w-0"><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {page.map((r) => (
                    <tr key={r.id}>
                      <td data-primary><span className="font-medium">{r.label ?? `${r.kind} #${r.entity_id}`}</span><span className="sub">ID {r.entity_id}</span></td>
                      <td data-label="Jenis"><Badge tone="neutral" dot={false}>{r.kind}</Badge></td>
                      <td data-label="Data terkait" data-wide className="tabular-nums text-muted-foreground">{r.row_count > 1 ? `${r.row_count - 1} baris ikut tersimpan` : '—'}</td>
                      <td data-label="Dihapus oleh">{r.deleted_by_name ?? '—'}</td>
                      <td data-label="Waktu hapus" className="whitespace-nowrap text-muted-foreground">{dateTime(r.deleted_at)}</td>
                      <td data-label="Aksi">
                        <RowActions onView={() => setView(r)} onRestore={() => setAct({ row: r, mode: 'restore' })} onDelete={() => setAct({ row: r, mode: 'purge' })} deleteLabel="Hapus permanen" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Paged>
        )}
      </Card>

      <Modal open={view !== null} onClose={() => setView(null)} title={view?.label ?? view?.kind ?? ''}
        footer={view && <>
          <Button variant="secondary" onClick={() => setView(null)}>Tutup</Button>
          <Button onClick={() => setAct({ row: view, mode: 'restore' })}>Pulihkan</Button>
        </>}>
        {view && <DL items={[['Jenis', view.kind], ['ID asal', String(view.entity_id)], ['Tabel', view.entity_table], ['Data terkait', view.row_count > 1 ? `${view.row_count - 1} baris (ikut dipulihkan)` : 'Tidak ada'], ['Dihapus oleh', view.deleted_by_name], ['Waktu hapus', dateTime(view.deleted_at)]]} />}
      </Modal>
      <ConfirmDialog open={act?.mode === 'restore'} title="Pulihkan data?" confirmLabel="Pulihkan" loading={busy} onClose={() => setAct(null)} onConfirm={run}
        message={`"${act?.row.label ?? act?.row.kind}" akan dikembalikan${(act?.row.row_count ?? 1) > 1 ? ` beserta ${(act?.row.row_count ?? 1) - 1} data terkait` : ''}.`} />
      <ConfirmDialog open={act?.mode === 'purge'} title="Hapus permanen?" confirmLabel="Hapus permanen" loading={busy} onClose={() => setAct(null)} onConfirm={run}
        message={`"${act?.row.label ?? act?.row.kind}" akan dihapus selamanya dan TIDAK bisa dipulihkan lagi.`} />
    </div>
  )
}
