'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { Alert, Button, Card, ConfirmDialog, EmptyState, Field, Modal, Skeleton, useToast } from '../kit'
import { Input, NativeSelect, Textarea } from '../ui/input'
import { Switch } from '../ui/misc'
import { DL } from './ui'
import { RowActions } from '../row-actions'
import { optionsFor, useMeta } from './use-meta'
import { Paged } from '../pager'
import { longDate } from '@/lib/format'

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

  const [view, setView] = useState<T | null>(null)
  const shown = rows
  // Teks dari kolom yang terlihat (render → teks) atau searchKeys
  const labelOf = useCallback((f: CrudField, raw: unknown): string | null => {
    if (raw == null || raw === '') return null
    if (f.type === 'switch') return raw && raw !== 0 && raw !== '0' ? 'Ya' : 'Tidak'
    if (f.type === 'select') {
      const opts = f.options ?? optionsFor(meta, f.source ?? '').map((o) => ({ value: String(o.id), label: o.name }))
      return opts.find((o) => o.value === String(raw))?.label ?? String(raw)
    }
    if (f.type === 'date') return longDate(String(raw).slice(0, 10))
    if (f.type === 'money') return `Rp ${Math.round(Number(raw)).toLocaleString('id-ID')}`
    return String(raw)
  }, [meta])
  const autoFilters = useMemo(() => fields.filter((f) => (f.type === 'select' || f.type === 'switch') && !(fixed && f.name in fixed)).slice(0, 3)
    .map((f) => ({ label: f.label, get: (r: T) => labelOf(f, r[f.name]) })), [fields, fixed, labelOf])
  const searchText = useCallback((r: T) => [
    ...(searchKeys ?? []).map((k) => String(r[k] ?? '')),
    ...fields.map((f) => labelOf(f, r[f.name]) ?? ''),
  ].join(' '), [searchKeys, fields, labelOf])

  return (
    <Card flush title={title} description={description}
      actions={!readOnly ? <Button size="sm" icon={<Plus />} onClick={() => openForm('new')}>{addLabel}</Button> : undefined}>
      {error && <div className="p-4"><Alert tone="danger">{error}</Alert></div>}
      {!shown ? <div className="p-5"><Skeleton rows={5} /></div> : shown.length === 0 ? (
        <EmptyState title={emptyText ?? 'Belum ada data'} description={!readOnly ? `Klik "${addLabel}" untuk menambahkan.` : undefined} />
      ) : (
        <Paged items={shown} search={searchText} filters={autoFilters}>{(pageRows) => (
          <table className="rtable">
            <thead>
              <tr>
                {columns.map((c) => <th key={c.key} data-wide={c.wide || undefined} className={c.className}>{c.label}</th>)}
                <th className="w-0"><span className="sr-only">Aksi</span></th>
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
                  <td data-label="Aksi">
                    <RowActions extra={rowActions?.(r, load)} onView={() => setView(r)}
                      onEdit={readOnly ? undefined : () => openForm(r)} onDelete={readOnly ? undefined : () => setDel(r)} />
                  </td>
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
      <Modal open={view !== null} onClose={() => setView(null)} title="Detail data" size={fields.length > 5 ? 'lg' : 'md'}
        footer={<>
          <Button variant="secondary" onClick={() => setView(null)}>Tutup</Button>
          {!readOnly && view && <Button variant="secondary" icon={<Trash2 />} className="text-destructive" onClick={() => { setDel(view); setView(null) }}>Hapus</Button>}
          {!readOnly && view && <Button icon={<Pencil />} onClick={() => { openForm(view); setView(null) }}>Ubah</Button>}
        </>}>
        {view && <DL items={fields.map((f) => [f.label, labelOf(f, view[f.name])] as [string, ReactNode])} />}
      </Modal>
      <ConfirmDialog open={del !== null} title="Hapus data?" message="Data akan dipindahkan ke Tempat Sampah dan masih bisa dipulihkan oleh admin." confirmLabel="Hapus" loading={busy} onConfirm={remove} onClose={() => setDel(null)} />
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
