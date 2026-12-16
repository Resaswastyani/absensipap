'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Pencil, Search } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Button, Card, EmptyState, Field, Modal, PageHeader, Skeleton, useToast } from '../kit'
import { Input, NativeSelect } from '../ui/input'
import { NewRequestDialog } from './requests'
import { periodLabel, thisMonth, Toolbar } from './ui'
import { useMeta } from './use-meta'
import { Paged } from '../pager'

type Bal = { user_id: number; name: string; nik?: string; department?: string | null; join_date?: string | null; year: number; quota: number; used: number; adjustment: number; remaining: number }

/* ------------------------------------------------------------------ */
/* Saldo cuti                                                          */
/* ------------------------------------------------------------------ */
export function LeavePage({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast()
  const [year, setYear] = useState(new Date().getFullYear())
  const [rows, setRows] = useState<Bal[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Bal | null>(null)
  const [form, setForm] = useState({ quota: '', adjustment: '', used: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [newLeave, setNewLeave] = useState(false)

  const load = useCallback(() => {
    setRows(null)
    api<Bal[]>(`/api/hris/leave-balances?year=${year}`).then(setRows).catch((e) => setError(errorMessage(e)))
  }, [year])
  useEffect(() => { load() }, [load])

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!edit) return
    setBusy(true)
    try {
      await api('/api/hris/leave-balances', { method: 'PUT', body: { user_id: edit.user_id, year, quota: Number(form.quota), adjustment: Number(form.adjustment), used: Number(form.used), note: form.note } })
      toast('Saldo cuti diperbarui.'); setEdit(null); load()
    } catch (err) { toast(errorMessage(err), 'danger') } finally { setBusy(false) }
  }

  const shown = useMemo(() => (rows ?? []).filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || (r.nik ?? '').includes(q)), [rows, q])
  const mine = !isAdmin ? rows?.[0] : null

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title={isAdmin ? 'Monitoring saldo cuti' : 'Saldo cuti'}
        description={isAdmin ? 'Saldo cuti tahunan seluruh pegawai. Hak cuti dihitung dari kebijakan (masa kerja & level) dan otomatis berkurang saat cuti tahunan disetujui.' : 'Hak cuti tahunan Anda dan pemakaiannya.'}
        actions={<>
          <div className="flex items-center gap-1 rounded-md border bg-background p-0.5">
            <Button variant="ghost" size="icon-sm" aria-label="Tahun sebelumnya" onClick={() => setYear(year - 1)}><ChevronLeft /></Button>
            <span className="w-14 text-center text-sm font-medium">{year}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Tahun berikutnya" onClick={() => setYear(year + 1)}><ChevronRight /></Button>
          </div>
          <Button onClick={() => setNewLeave(true)}>Ajukan cuti</Button>
        </>} />
      {error && <Alert tone="danger">{error}</Alert>}

      {!isAdmin ? (
        !mine ? <Card><Skeleton rows={3} /></Card> : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            {[
              ['Hak cuti', mine.quota, 'text-foreground'], ['Penyesuaian', mine.adjustment, 'text-foreground'],
              ['Terpakai', mine.used, 'text-warning'], ['Sisa', mine.remaining, 'text-success'],
            ].map(([l, val, c]) => (
              <Card key={String(l)}><p className="text-sm text-muted-foreground">{l}</p><p className={cn('mt-1 text-3xl font-semibold', String(c))}>{val}<span className="ml-1 text-sm font-normal text-muted-foreground">hari</span></p></Card>
            ))}
          </div>
        )
      ) : (
        <Card flush>
          <Toolbar>
            <div className="relative sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Cari pegawai" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari pegawai" />
            </div>
            {rows && <span className="text-sm text-muted-foreground sm:ml-auto">Total sisa {rows.reduce((t, r) => t + r.remaining, 0)} hari · {rows.length} pegawai</span>}
          </Toolbar>
          {!rows ? <div className="p-5"><Skeleton rows={8} /></div> : shown.length === 0 ? <EmptyState title="Tidak ada data" /> : (
            <Paged items={shown} search={false} filters={[{ label: 'Divisi', get: (r) => r.department }]}>{(pageRows) => (
              <table className="rtable">
                <thead><tr><th>Pegawai</th><th data-wide>Bergabung</th><th>Hak</th><th>Penyesuaian</th><th>Terpakai</th><th>Sisa</th><th className="w-0" /></tr></thead>
                <tbody>
                  {pageRows.map((r) => {
                    const total = r.quota + r.adjustment
                    return (
                      <tr key={r.user_id}>
                        <td data-primary><span className="flex items-center gap-3"><Avatar name={r.name} size={32} /><span><span className="block font-medium">{r.name}</span><span className="sub">{r.department ?? r.nik}</span></span></span></td>
                        <td data-label="Bergabung" data-wide>{shortDate(r.join_date)}</td>
                        <td data-label="Hak">{r.quota}</td>
                        <td data-label="Penyesuaian">{r.adjustment > 0 ? `+${r.adjustment}` : r.adjustment}</td>
                        <td data-label="Terpakai">{r.used}</td>
                        <td data-label="Sisa">
                          <span className="flex items-center gap-2">
                            <span className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-muted md:block"><span className="block h-full rounded-full bg-success" style={{ width: `${total > 0 ? Math.max(0, (r.remaining / total) * 100) : 0}%` }} /></span>
                            <span className={cn('font-semibold', r.remaining <= 0 && 'text-destructive')}>{r.remaining}</span>
                          </span>
                        </td>
                        <td data-label="Aksi"><Button variant="ghost" size="icon-sm" aria-label={`Ubah saldo ${r.name}`} onClick={() => { setEdit(r); setForm({ quota: String(r.quota), adjustment: String(r.adjustment), used: String(r.used), note: '' }) }}><Pencil /></Button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}</Paged>
          )}
        </Card>
      )}

      <Modal open={edit !== null} onClose={() => setEdit(null)} title="Ubah saldo cuti" description={edit ? `${edit.name} · ${year}` : ''}
        footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Batal</Button><Button type="submit" form="bal-form" loading={busy}>Simpan</Button></>}>
        <form id="bal-form" onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Hak cuti" htmlFor="b-q"><Input id="b-q" type="number" step="0.5" min={0} required value={form.quota} onChange={(e) => setForm({ ...form, quota: e.target.value })} /></Field>
          <Field label="Penyesuaian (±)" htmlFor="b-a" hint="Carry-over, kompensasi."><Input id="b-a" type="number" step="0.5" required value={form.adjustment} onChange={(e) => setForm({ ...form, adjustment: e.target.value })} /></Field>
          <Field label="Terpakai" htmlFor="b-u"><Input id="b-u" type="number" step="0.5" min={0} required value={form.used} onChange={(e) => setForm({ ...form, used: e.target.value })} /></Field>
          <Field label="Catatan" htmlFor="b-n" className="sm:col-span-3"><Input id="b-n" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
        </form>
      </Modal>
      <NewRequestDialog open={newLeave} initialType="cuti" isAdmin={isAdmin} onClose={() => setNewLeave(false)} onCreated={load} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Jadwal & roster                                                     */
/* ------------------------------------------------------------------ */
type Roster = {
  month: string; start: string; end: string
  users: { id: number; name: string; nik: string; department: string | null; default_shift: string | null }[]
  cells: { user_id: number; date: string; shift_id: number | null; is_off: number; source: string | null; shift_name: string | null; start_time: string | null }[]
  holidays: { date: string; name: string }[]
}

const DOW = ['M', 'S', 'S', 'R', 'K', 'J', 'S']

export function RosterPage({ isAdmin }: { isAdmin: boolean }) {
  const toast = useToast()
  const { meta } = useMeta()
  const [month, setMonth] = useState(thisMonth())
  const [dept, setDept] = useState('')
  const [d, setD] = useState<Roster | null>(null)
  const [error, setError] = useState('')
  const [assign, setAssign] = useState(false)
  const [form, setForm] = useState({ user_ids: [] as number[], start: '', end: '', mode: 'shift', shift_id: '', weekdays: [1, 2, 3, 4, 5] })
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    const p = new URLSearchParams({ month }); if (dept) p.set('department', dept)
    api<Roster>(`/api/hris/roster?${p}`).then(setD).catch((e) => setError(errorMessage(e)))
  }, [month, dept])
  useEffect(() => { load() }, [load])

  const days = useMemo(() => {
    if (!d) return []
    const out: string[] = []
    for (let x = new Date(`${d.start}T00:00:00Z`); x.toISOString().slice(0, 10) <= d.end; x.setUTCDate(x.getUTCDate() + 1)) out.push(x.toISOString().slice(0, 10))
    return out
  }, [d])
  const cellMap = useMemo(() => new Map((d?.cells ?? []).map((c) => [`${c.user_id}|${c.date}`, c])), [d])
  const holidayMap = useMemo(() => new Map((d?.holidays ?? []).map((h) => [h.date, h.name])), [d])
  const shiftAbbr = (name: string | null) => (name ?? '').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase()

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number)
    setMonth(new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await api<{ updated: number }>('/api/hris/roster', { method: 'PUT', body: { ...form, shift_id: form.shift_id ? Number(form.shift_id) : null } })
      toast(`${r.updated} jadwal diperbarui.`); setAssign(false); load()
    } catch (err) { toast(errorMessage(err), 'danger') } finally { setBusy(false) }
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Jadwal & roster" description="Jadwal kerja per hari. Jadwal di sini mengalahkan shift bawaan saat pegawai absen; pengajuan tukar shift/WFH/OFF yang disetujui masuk otomatis."
        actions={isAdmin ? <Button onClick={() => { setForm({ user_ids: [], start: `${month}-01`, end: d?.end ?? `${month}-28`, mode: 'shift', shift_id: '', weekdays: [1, 2, 3, 4, 5] }); setAssign(true) }}>Atur jadwal</Button> : undefined} />
      {error && <Alert tone="danger">{error}</Alert>}
      <Card flush>
        <Toolbar>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label="Bulan sebelumnya" onClick={() => shiftMonth(-1)}><ChevronLeft /></Button>
            <span className="w-36 text-center text-sm font-medium">{periodLabel(month)}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Bulan berikutnya" onClick={() => shiftMonth(1)}><ChevronRight /></Button>
          </div>
          {isAdmin && (
            <NativeSelect value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Divisi" className="sm:ml-auto sm:w-48">
              <option value="">Semua divisi</option>{meta.departments.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </NativeSelect>
          )}
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground sm:ml-auto">
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-primary/15" /> Shift khusus</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-info/15" /> WFH</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-muted-foreground/20" /> OFF</span>
            <span className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-destructive/12" /> Libur</span>
          </div>
        </Toolbar>
        {!d ? <div className="p-5"><Skeleton rows={6} /></div> : d.users.length === 0 ? <EmptyState title="Tidak ada pegawai" /> : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  <th className="sticky left-0 z-10 min-w-44 border-b bg-muted px-4 py-2 text-left text-[13px] font-medium text-muted-foreground">Pegawai</th>
                  {days.map((x) => {
                    const dow = new Date(`${x}T00:00:00Z`).getUTCDay()
                    return (
                      <th key={x} title={holidayMap.get(x)} className={cn('min-w-9 border-b bg-muted px-0.5 py-1.5 text-center font-medium', (dow === 0 || dow === 6) && 'text-muted-foreground', holidayMap.has(x) && 'text-destructive')}>
                        <span className="block text-[10px]">{DOW[dow]}</span>{Number(x.slice(8))}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {d.users.map((u) => (
                  <tr key={u.id}>
                    <td className="sticky left-0 z-10 border-b bg-card px-4 py-2"><span className="block truncate text-[13px] font-medium">{u.name}</span><span className="block truncate text-[11px] text-muted-foreground">{u.default_shift ?? 'Shift default'}</span></td>
                    {days.map((x) => {
                      const c = cellMap.get(`${u.id}|${x}`)
                      const dow = new Date(`${x}T00:00:00Z`).getUTCDay()
                      const hol = holidayMap.has(x)
                      const label = c ? (c.is_off ? 'OFF' : c.source === 'WFH' ? 'WFH' : shiftAbbr(c.shift_name)) : ''
                      return (
                        <td key={x} title={c ? `${c.is_off ? 'OFF' : c.source === 'WFH' ? 'WFH' : c.shift_name ?? ''}` : hol ? holidayMap.get(x) : undefined}
                          className={cn('border-b border-l border-l-border/50 p-0.5 text-center',
                            hol && 'bg-destructive/[0.06]', !hol && (dow === 0 || dow === 6) && 'bg-muted/50')}>
                          {label && (
                            <span className={cn('block rounded px-0.5 py-1 text-[10px] font-semibold',
                              c?.is_off ? 'bg-muted-foreground/20 text-muted-foreground' : c?.source === 'WFH' ? 'bg-info/15 text-info' : 'bg-primary/15 text-primary')}>{label}</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={assign} onClose={() => setAssign(false)} title="Atur jadwal" size="lg"
        footer={<><Button variant="secondary" onClick={() => setAssign(false)}>Batal</Button><Button type="submit" form="roster-form" loading={busy}>Terapkan</Button></>}>
        <form id="roster-form" onSubmit={submit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Dari" htmlFor="r-s"><Input id="r-s" type="date" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></Field>
          <Field label="Sampai" htmlFor="r-e"><Input id="r-e" type="date" required min={form.start} value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></Field>
          <Field label="Jenis" htmlFor="r-m">
            <NativeSelect id="r-m" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
              <option value="shift">Shift tertentu</option><option value="wfh">WFH</option><option value="off">OFF / libur</option><option value="clear">Hapus jadwal khusus</option>
            </NativeSelect>
          </Field>
          {form.mode === 'shift' && (
            <Field label="Shift" htmlFor="r-sh">
              <NativeSelect id="r-sh" required value={form.shift_id} onChange={(e) => setForm({ ...form, shift_id: e.target.value })}>
                <option value="">Pilih…</option>{meta.shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)})</option>)}
              </NativeSelect>
            </Field>
          )}
          <div className="grid gap-2 sm:col-span-2">
            <span className="text-sm font-medium">Hari berlaku</span>
            <div className="flex flex-wrap gap-1.5">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((l, i) => {
                const n = i + 1, on = form.weekdays.includes(n)
                return <button type="button" key={l} onClick={() => setForm({ ...form, weekdays: on ? form.weekdays.filter((x) => x !== n) : [...form.weekdays, n] })}
                  className={cn('h-8 w-12 rounded-md border text-[13px] font-medium', on ? 'border-primary bg-primary/10 text-primary' : 'text-muted-foreground')}>{l}</button>
              })}
            </div>
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <div className="flex items-center justify-between"><span className="text-sm font-medium">Pegawai ({form.user_ids.length})</span>
              <button type="button" className="text-[13px] font-medium text-primary" onClick={() => setForm({ ...form, user_ids: form.user_ids.length === d?.users.length ? [] : (d?.users ?? []).map((u) => u.id) })}>{form.user_ids.length === d?.users.length ? 'Kosongkan' : 'Pilih semua'}</button></div>
            <div className="grid max-h-60 grid-cols-1 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
              {(d?.users ?? []).map((u) => (
                <label key={u.id} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent">
                  <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={form.user_ids.includes(u.id)}
                    onChange={(e) => setForm({ ...form, user_ids: e.target.checked ? [...form.user_ids, u.id] : form.user_ids.filter((x) => x !== u.id) })} />
                  <span className="truncate">{u.name}</span>
                </label>
              ))}
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
