'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Pencil, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { HR_MENUS } from '@/lib/hris/menus'
import { api, errorMessage } from '@/lib/client'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Modal, PageHeader, Skeleton, useToast } from '../kit'
import { Input, Textarea } from '../ui/input'
import { useMeta } from './use-meta'

type Role = { id: number; name: string; description: string | null; menus: string[]; users: { id: number; name: string; nik: string }[] }
type Form = { name: string; description: string; menus: string[]; user_ids: number[] }

const GROUPS = [...new Set(HR_MENUS.map((m) => m.group))]
const LABEL = Object.fromEntries(HR_MENUS.map((m) => [m.key, m.label])) as Record<string, string>

export function RolesPage() {
  const toast = useToast()
  const [rows, setRows] = useState<Role[] | null>(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Role | 'new' | null>(null)
  const [del, setDel] = useState<Role | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try { setRows(await api<Role[]>('/api/hris/roles')); setError('') } catch (e) { setError(errorMessage(e)) }
  }, [])
  useEffect(() => { load() }, [load])

  const remove = async () => {
    if (!del) return
    setBusy(true)
    try { await api(`/api/hris/roles/${del.id}`, { method: 'DELETE' }); toast('Role dihapus.'); setDel(null); load() } catch (e) { toast(errorMessage(e), 'danger') } finally { setBusy(false) }
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Role & hak akses"
        description="Beri pegawai akses ke menu HR tertentu tanpa menjadikannya administrator, seperti Master Role di Altius. Pegawai tanpa role hanya melihat menu Saya."
        actions={<Button icon={<Plus />} onClick={() => setEditing('new')}>Tambah role</Button>} />
      {error && <Alert tone="danger">{error}</Alert>}
      <Alert tone="info">Administrator selalu memiliki semua menu. Satu pegawai hanya bisa memegang satu role; perubahan berlaku saat halaman dimuat ulang.</Alert>
      {!rows ? <Skeleton rows={4} /> : rows.length === 0 ? (
        <Card><EmptyState icon={<ShieldCheck />} title="Belum ada role" description="Buat role, pilih menunya, lalu tetapkan pegawai." /></Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {rows.map((r) => (
            <Card key={r.id} title={r.name} description={r.description ?? undefined}
              actions={<div className="flex gap-1">
                <Button variant="ghost" size="icon-sm" aria-label={`Ubah ${r.name}`} onClick={() => setEditing(r)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Hapus ${r.name}`} onClick={() => setDel(r)}><Trash2 /></Button>
              </div>}>
              <div className="grid gap-4">
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Menu ({r.menus.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {r.menus.length ? r.menus.map((m) => <Badge key={m} tone="info" dot={false}>{LABEL[m] ?? m}</Badge>) : <span className="text-sm text-muted-foreground">Hanya menu Saya</span>}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Pegawai ({r.users.length})</p>
                  {r.users.length ? (
                    <div className="flex flex-wrap gap-2">
                      {r.users.map((u) => <span key={u.id} className="flex items-center gap-2 rounded-full border py-0.5 pr-3 pl-0.5 text-[13px]"><Avatar name={u.name} size={22} />{u.name}</span>)}
                    </div>
                  ) : <span className="text-sm text-muted-foreground">Belum ada pegawai</span>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <RoleEditor role={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load() }} />
      <ConfirmDialog open={del !== null} title="Hapus role?" loading={busy} onConfirm={remove} onClose={() => setDel(null)}
        message={<>Role <b>{del?.name}</b> dihapus dan {del?.users.length ?? 0} pegawai pemegangnya kembali hanya melihat menu Saya.</>} />
    </div>
  )
}

function RoleEditor({ role, onClose, onSaved }: { role: Role | 'new' | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const { meta } = useMeta()
  const [f, setF] = useState<Form>({ name: '', description: '', menus: [], user_ids: [] })
  const [q, setQ] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!role) return
    setError(''); setQ('')
    setF(role === 'new' ? { name: '', description: '', menus: [], user_ids: [] }
      : { name: role.name, description: role.description ?? '', menus: role.menus, user_ids: role.users.map((u) => u.id) })
  }, [role])

  const people = useMemo(() => {
    const s = q.trim().toLowerCase()
    const list = s ? meta.employees.filter((e) => e.name.toLowerCase().includes(s) || e.nik?.toLowerCase().includes(s)) : meta.employees
    return [...list].sort((a, b) => Number(f.user_ids.includes(b.id)) - Number(f.user_ids.includes(a.id)))
  }, [meta.employees, q, f.user_ids])

  const toggle = <K extends 'menus' | 'user_ids'>(k: K, v: Form[K][number]) =>
    setF((p) => ({ ...p, [k]: (p[k] as unknown[]).includes(v) ? (p[k] as unknown[]).filter((x) => x !== v) : [...p[k], v] }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const body = { ...f, description: f.description || null }
      if (role === 'new') await api('/api/hris/roles', { method: 'POST', body })
      else if (role) await api(`/api/hris/roles/${role.id}`, { method: 'PUT', body })
      toast('Role tersimpan.'); onSaved()
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }

  return (
    <Modal open={role !== null} onClose={onClose} size="lg" title={role === 'new' ? 'Tambah role' : 'Ubah role'}
      footer={<><Button variant="secondary" onClick={onClose}>Batal</Button><Button type="submit" form="role-form" loading={busy}>Simpan</Button></>}>
      <form id="role-form" onSubmit={submit} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {error && <Alert tone="danger" className="sm:col-span-2">{error}</Alert>}
        <Field label="Nama role" htmlFor="r-name"><Input id="r-name" value={f.name} required maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Keterangan" htmlFor="r-desc"><Textarea id="r-desc" rows={1} value={f.description} maxLength={255} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>

        <div className="grid gap-3 sm:col-span-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Menu yang boleh dibuka ({f.menus.length})</span>
            <button type="button" className="text-[13px] font-medium text-primary" onClick={() => setF({ ...f, menus: f.menus.length === HR_MENUS.length ? [] : HR_MENUS.map((m) => m.key) })}>
              {f.menus.length === HR_MENUS.length ? 'Kosongkan' : 'Pilih semua'}
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {GROUPS.map((g) => (
              <div key={g} className="rounded-lg border p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">{g}</p>
                <div className="grid gap-1">
                  {HR_MENUS.filter((m) => m.group === g).map((m) => (
                    <label key={m.key} className="flex cursor-pointer items-start gap-2 rounded px-1.5 py-1 text-sm hover:bg-accent">
                      <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" checked={f.menus.includes(m.key)} onChange={() => toggle('menus', m.key)} />
                      <span>{m.label}{'hint' in m && <span className="block text-xs text-muted-foreground">{m.hint}</span>}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-2 sm:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">Pegawai pemegang role ({f.user_ids.length})</span>
            <div className="relative w-56">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Cari pegawai" placeholder="Cari nama / NIK" className="h-8 pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          <div className="grid max-h-60 grid-cols-1 gap-1 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
            {people.map((u) => (
              <label key={u.id} className={cn('flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent', f.user_ids.includes(u.id) && 'bg-primary/5')}>
                <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={f.user_ids.includes(u.id)} onChange={() => toggle('user_ids', u.id)} />
                <span className="truncate">{u.name}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Pegawai yang sudah memegang role lain akan dipindahkan ke role ini. Akun administrator diabaikan.</p>
        </div>
      </form>
    </Modal>
  )
}
