'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search, SearchX, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Input, NativeSelect } from './ui/input'

export const PAGE_SIZES = [10, 25, 50, 100] as const

export type Paged<T> = {
  rows: T[]
  page: number
  pages: number
  total: number
  size: number
  from: number
  to: number
  setPage: (p: number) => void
  setSize: (s: number) => void
}

/**
 * Pagination di sisi klien untuk daftar/tabel.
 * Halaman kembali ke 1 saat jumlah data berubah (mis. filter/pencarian diganti) atau `resetKey` berubah.
 */
export function usePaged<T>(all: readonly T[] | null | undefined, opts: { size?: number; resetKey?: unknown } = {}): Paged<T> {
  const list = all ?? []
  const [size, setSizeState] = useState<number>(opts.size ?? 25)
  const [page, setPageState] = useState(1)
  const total = list.length
  const pages = Math.max(1, Math.ceil(total / size))
  useEffect(() => { setPageState(1) }, [total, opts.resetKey])
  const cur = Math.min(page, pages)
  const start = (cur - 1) * size
  return {
    rows: list.slice(start, start + size),
    page: cur, pages, total, size,
    from: total ? start + 1 : 0,
    to: Math.min(total, start + size),
    setPage: (p) => setPageState(Math.min(Math.max(1, p), pages)),
    setSize: (s) => { setSizeState(s); setPageState(1) },
  }
}

/** Nomor halaman ringkas: 1 … 4 5 6 … 12 */
function pageItems(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1)
  const out: (number | '…')[] = [1]
  const a = Math.max(2, page - 1), b = Math.min(pages - 1, page + 1)
  if (a > 2) out.push('…')
  for (let i = a; i <= b; i++) out.push(i)
  if (b < pages - 1) out.push('…')
  out.push(pages)
  return out
}

/** Bilah navigasi halaman di bawah tabel. Tersembunyi bila data ≤ ukuran halaman terkecil. */
export function Pager<T>({ p, className, label = 'data' }: { p: Paged<T>; className?: string; label?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  if (p.total <= PAGE_SIZES[0]) return null
  const go = (n: number) => {
    p.setPage(n)
    // Bawa awal tabel kembali ke layar bila sudah tergulir lewat
    const box = ref.current?.parentElement
    if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
  const btn = 'grid size-8 shrink-0 place-items-center rounded-md text-sm tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40'
  return (
    <div ref={ref} data-noprint className={cn('flex flex-col-reverse items-center gap-3 border-t px-4 py-3 text-sm sm:flex-row sm:justify-between sm:px-5', className)}>
      <div className="flex items-center gap-3 text-muted-foreground">
        <span className="tabular-nums">{p.from.toLocaleString('id-ID')}–{p.to.toLocaleString('id-ID')} dari {p.total.toLocaleString('id-ID')} {label}</span>
        <label className="hidden items-center gap-1.5 sm:flex">
          <span className="sr-only">Baris per halaman</span>
          <NativeSelect value={p.size} onChange={(e) => p.setSize(Number(e.target.value))} className="h-8 w-auto text-foreground">
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s} / halaman</option>)}
          </NativeSelect>
        </label>
      </div>
      {p.pages > 1 && (
        <nav aria-label="Halaman" className="flex items-center gap-1">
          <button type="button" className={cn(btn, 'hidden sm:grid')} onClick={() => go(1)} disabled={p.page === 1} aria-label="Halaman pertama"><ChevronsLeft className="size-4" /></button>
          <button type="button" className={btn} onClick={() => go(p.page - 1)} disabled={p.page === 1} aria-label="Sebelumnya"><ChevronLeft className="size-4" /></button>
          {pageItems(p.page, p.pages).map((n, i) => n === '…'
            ? <span key={`e${i}`} className="grid size-8 place-items-center text-muted-foreground">…</span>
            : <button key={n} type="button" onClick={() => go(n)} aria-current={n === p.page ? 'page' : undefined}
                className={cn(btn, 'w-auto min-w-8 px-1.5', n === p.page && 'bg-primary font-semibold text-primary-foreground shadow-xs hover:bg-primary hover:text-primary-foreground')}>{n}</button>)}
          <button type="button" className={btn} onClick={() => go(p.page + 1)} disabled={p.page === p.pages} aria-label="Berikutnya"><ChevronRight className="size-4" /></button>
          <button type="button" className={cn(btn, 'hidden sm:grid')} onClick={() => go(p.pages)} disabled={p.page === p.pages} aria-label="Halaman terakhir"><ChevronsRight className="size-4" /></button>
        </nav>
      )}
    </div>
  )
}

export type PagedFilter<T> = { label: string; get: (row: T) => string | number | null | undefined; all?: string }

/** Teks pencarian bawaan: semua nilai teks/angka di baris (bertingkat satu level). */
function rowText(row: unknown): string {
  if (row == null) return ''
  if (typeof row !== 'object') return String(row)
  return Object.values(row as Record<string, unknown>).map((v) => (v == null || typeof v === 'object' ? '' : String(v))).join(' ')
}

/**
 * Pembungkus tabel: pencarian + filter + halaman.
 * `<Paged items={rows} filters={[{ label: 'Status', get: (r) => r.status }]}>{(page) => <table>…</table>}</Paged>`
 * - search: true (bawaan) = cari di semua kolom; fungsi = teks yang dicari; false = tanpa kotak cari (halaman punya pencarian sendiri).
 * - filters: pilihan filter dibentuk otomatis dari nilai unik di data.
 */
export function Paged<T>({ items, size, resetKey, label, children, search = true, filters, placeholder = 'Cari…', toolbar }: {
  items: readonly T[]; size?: number; resetKey?: unknown; label?: string; children: (rows: T[]) => ReactNode
  search?: boolean | ((row: T) => string); filters?: PagedFilter<T>[]; placeholder?: string; toolbar?: ReactNode
}) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Record<number, string>>({})
  const opts = useMemo(() => (filters ?? []).map((f) => {
    const vals = new Map<string, number>()
    for (const r of items) { const v = f.get(r); if (v != null && v !== '') vals.set(String(v), (vals.get(String(v)) ?? 0) + 1) }
    return [...vals.entries()].sort((a, b) => a[0].localeCompare(b[0], 'id', { numeric: true }))
  }), [items, filters])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const text = typeof search === 'function' ? search : rowText
    return items.filter((r) => {
      for (const [i, v] of Object.entries(sel)) { if (v && String(filters?.[Number(i)]?.get(r) ?? '') !== v) return false }
      return !needle || needle.split(/\s+/).every((w) => text(r).toLowerCase().includes(w))
    })
  }, [items, q, sel, search, filters])
  const active = !!q || Object.values(sel).some(Boolean)
  const clear = () => { setQ(''); setSel({}) }
  const p = usePaged(shown, { size, resetKey: `${String(resetKey)}|${q}|${JSON.stringify(sel)}` })
  const showBar = (search !== false || (filters?.length ?? 0) > 0 || toolbar) && items.length > 0
  return (
    <>
      {showBar && (
        <div data-noprint data-paged-bar className="flex flex-col gap-2.5 border-b px-4 py-3 sm:px-5 md:flex-row md:flex-wrap md:items-center">
          {search !== false && (
            <label className="relative block md:w-72 lg:w-80">
              <span className="sr-only">{placeholder}</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="h-9 pl-9" />
            </label>
          )}
          {(filters?.length || toolbar) ? (
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap md:contents">
              {(filters ?? []).map((f, i) => (
                <NativeSelect key={f.label} aria-label={f.label} value={sel[i] ?? ''} onChange={(e) => setSel((s) => ({ ...s, [i]: e.target.value }))}
                  className={cn('h-9 min-w-0 sm:w-auto sm:max-w-56', sel[i] ? 'border-primary/50 bg-primary/5 text-foreground' : 'text-muted-foreground')}>
                  <option value="">{f.all ?? `Semua ${f.label.toLowerCase()}`}</option>
                  {opts[i]?.map(([v, n]) => <option key={v} value={v}>{v} ({n})</option>)}
                </NativeSelect>
              ))}
              {toolbar}
            </div>
          ) : null}
          <div className="flex items-center justify-between gap-2 md:ml-auto md:justify-end">
            {active && (
              <button type="button" onClick={clear} className="inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
                <X className="size-4" /> Reset
              </button>
            )}
            <span className="ml-auto text-sm text-muted-foreground tabular-nums md:ml-0">
              {active ? <><b className="font-semibold text-foreground">{shown.length.toLocaleString('id-ID')}</b> dari {items.length.toLocaleString('id-ID')}</> : items.length.toLocaleString('id-ID')} {label ?? 'data'}
            </span>
          </div>
        </div>
      )}
      {shown.length === 0 && items.length > 0 ? (
        <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground"><SearchX className="size-5" /></span>
          <p className="font-medium">Tidak ada data yang cocok</p>
          <p className="text-sm text-muted-foreground">Ubah kata kunci atau filter.</p>
          <button type="button" onClick={clear} className="mt-1 text-sm font-medium text-primary hover:underline">Hapus pencarian &amp; filter</button>
        </div>
      ) : children(p.rows)}
      <Pager p={p} label={label} />
    </>
  )
}
