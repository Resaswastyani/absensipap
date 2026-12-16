'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { Alert, Button, Card, ConfirmDialog, EmptyState, Field, Modal, Skeleton, useToast } from '../kit'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { Input, NativeSelect, Textarea } from '../ui/input'
import { Switch } from '../ui/misc'
import { Toolbar } from './ui'
import { optionsFor, useMeta } from './use-meta'
import { Paged } from '../pager'

export type CrudField = {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'time' | 'textarea' | 'select' | 'switch' | 'money' | 'month'
  source?: string // untuk select: 'branches', 'employees', 'lookup:jabatan', ...
  options?: { value: string; label: string }[]
  required?: boolean
  hint?: string
  wide?: boolean
  defaultValue?: string | number | boolean
}

export type CrudColumn<T> = { key: string; label: string; render?: (row: T) => ReactNode; primary?: boolean; wide?: boolean; className?: string }

type Row = Record<string, unknown> & { id: number }

export function CrudTable<T extends Row>({
  entity, title, description, fields, columns, filters, fixed, searchKeys, addLabel = 'Tambah', emptyText, rowActions, onChanged, readOnly,
}: {
  entity: string
  title?: string
  description?: string
  fields: CrudField[]
  columns: CrudColumn<T>[]
  filters?: Record<string, string>
  fixed?: Record<string, string | number> // nilai yang selalu dikirim (mis. category)
  searchKeys?: string[]
  addLabel?: string
  emptyText?: string
  rowActions?: (row: T, reload: () => void) => ReactNode
  onChanged?: () => void
  readOnly?: boolean
}) {
  const toast = useToast()
  const { meta, reload: reloadMeta } = useMeta()
  const [rows, setRows] = useState<T[] | null>(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<T | 'new' | null>(null)
  const [values, setValues] = useState<Record<string, string | boolean>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [del, setDel] = useState<T | null>(null)
  const filterKey = JSON.stringify(filters ?? {})

  const load = useCallback(async () => {
    const p = new URLSearchParams(JSON.parse(filterKey))
    try { setRows(await api<T[]>(`/api/hris/master/${entity}?${p}`)); setError('') } catch (e) { setError(errorMessage(e)) }
  }, [entity, filterKey])
  useEffect(() => { setRows(null); load() }, [load])

  const openForm = (row: T | 'new') => {
    const v: Record<string, string | boolean> = {}
    for (const f of fields) {
      const raw = row === 'new' ? f.defaultValue : row[f.name]
      v[f.name] = f.type === 'switch' ? Boolean(raw ?? false) && raw !== 0 : raw == null ? '' : String(raw)
    }
    setValues(v); setFormError(''); setEditing(row)
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true); setFormError('')
    const body: Record<string, unknown> = { ...fixed }
    for (const f of fields) {
      const v = values[f.name]
      body[f.name] = f.type === 'switch' ? Boolean(v) : v === '' ? null : v
    }
    try {
      if (editing === 'new') await api(`/api/hris/master/${entity}`, { method: 'POST', body })
      else if (editing) await api(`/api/hris/master/${entity}/${editing.id}`, { method: 'PUT', body })
      toast('Tersimpan.')
      setEditing(null); load(); reloadMeta(); onChanged?.()
    } catch (err) {
      setFormError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!del) return
    setBusy(true)
    try {
      await api(`/api/hris/master/${entity}/${del.id}`, { method: 'DELETE' })
      toast('Data dihapus.'); setDel(null); load(); reloadMeta(); onChanged?.()
    } catch (err) {
      toast(errorMessage(err), 'danger')
    } finally {
      setBusy(false)
    }
  }

  const shown = useMemo(() => {
    if (!rows || !q || !searchKeys?.length) return rows
    const s = q.toLowerCase()
    return rows.filter((r) => searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(s)))
  }, [rows, q, searchKeys])

  return (
    <Card flush title={title} description={description}
      actions={!readOnly ? <Button size="sm" icon={<Plus />} onClick={() => openForm('new')}>{addLabel}</Button> : undefined}>
      {searchKeys?.length ? (
        <Toolbar>
          <div className="relative sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Cari…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Cari" />
          </div>
          {rows && <span className="text-sm text-muted-foreground sm:ml-auto">{shown?.length ?? 0} data</span>}
        </Toolbar>
      ) : null}
      {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
      {!shown ? <div className="p-5"><Skeleton rows={5} /></div> : shown.length === 0 ? (
        <EmptyState title={emptyText ?? 'Belum ada data'} description={!readOnly ? `Klik "${addLabel}" untuk menambahkan.` : undefined} />
      ) : (
        <Paged items={shown}>{(pageRows) => (
          <table className="rtable">
            <thead>
              <tr>
                {columns.map((c) => <th key={c.key} data-wide={c.wide || undefined} className={c.className}>{c.label}</th>)}
                {!readOnly && <th className="w-0"><span className="sr-only">Aksi</span></th>}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => (
                <tr key={r.id}>
                  {columns.map((c, i) => (
                    <td key={c.key} data-primary={(c.primary ?? i === 0) || undefined} data-label={c.label} data-wide={c.wide || undefined} className={c.className}>
                      {c.render ? c.render(r) : (r[c.key] as ReactNode) ?? '—'}
                    </td>
                  ))}
                  {!readOnly && (
                    <td data-label="Aksi">
                      <div className="flex items-center justify-end gap-1">
                        {rowActions?.(r, load)}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label="Aksi"><MoreHorizontal /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => openForm(r)}><Pencil /> Ubah</DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onSelect={() => setDel(r)}><Trash2 /> Hapus</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}</Paged>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? addLabel : 'Ubah data'} size={fields.length > 5 ? 'lg' : 'md'}
        footer={<><Button variant="secondary" onClick={() => setEditing(null)}>Batal</Button><Button type="submit" form={`crud-${entity}`} loading={busy}>Simpan</Button></>}>
        <form id={`crud-${entity}`} onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {formError && <Alert tone="danger" className="sm:col-span-2">{formError}</Alert>}
          {fields.map((f) => (
            <Field key={f.name} label={f.label} hint={f.hint} htmlFor={`c-${f.name}`} className={f.wide || f.type === 'textarea' || fields.length <= 2 ? 'sm:col-span-2' : ''}>
              <CrudInput f={f} value={values[f.name]} onChange={(v) => setValues((s) => ({ ...s, [f.name]: v }))} meta={meta} />
            </Field>
          ))}
        </form>
      </Modal>
      <ConfirmDialog open={del !== null} title="Hapus data?" message="Data yang dihapus tidak dapat dikembalikan. Jika masih dipakai, nonaktifkan saja." confirmLabel="Hapus" loading={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </Card>
  )
}

function CrudInput({ f, value, onChange, meta }: { f: CrudField; value: string | boolean | undefined; onChange: (v: string | boolean) => void; meta: ReturnType<typeof useMeta>['meta'] }) {
  const id = `c-${f.name}`
  const v = typeof value === 'boolean' ? '' : value ?? ''
  switch (f.type) {
    case 'switch':
      return <div className="flex h-10 items-center"><Switch id={id} checked={Boolean(value)} onCheckedChange={(c: boolean) => onChange(c)} /></div>
    case 'textarea':
      return <Textarea id={id} value={v} required={f.required} onChange={(e) => onChange(e.target.value)} rows={4} />
    case 'select': {
      const opts = f.options ?? optionsFor(meta, f.source ?? '').map((o) => ({ value: String(o.id), label: o.name }))
      return (
        <NativeSelect id={id} value={v} required={f.required} onChange={(e) => onChange(e.target.value)}>
          <option value="">{f.required ? 'Pilih…' : '— Tidak ada —'}</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </NativeSelect>
      )
    }
    case 'money':
      return (
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
          <Input id={id} inputMode="numeric" className="money pl-9" required={f.required} value={v ? Number(v).toLocaleString('id-ID') : ''}
            onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 13))} />
        </div>
      )
    default:
      return <Input id={id} type={f.type ?? 'text'} step={f.type === 'number' ? 'any' : undefined} value={v} required={f.required} onChange={(e) => onChange(e.target.value)} />
  }
}
