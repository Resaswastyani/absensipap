'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { cn } from '@/lib/utils'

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
  const btn = 'grid size-8 shrink-0 place-items-center rounded-md text-sm tabular-nums transition-colors hover:bg-muted disabled:pointer-events-none disabled:opacity-40'
  return (
    <div ref={ref} data-noprint className={cn('flex flex-col-reverse items-center gap-3 border-t px-4 py-3 text-sm sm:flex-row sm:justify-between', className)}>
      <div className="flex items-center gap-3 text-muted-foreground">
        <span className="tabular-nums">{p.from.toLocaleString('id-ID')}–{p.to.toLocaleString('id-ID')} dari {p.total.toLocaleString('id-ID')} {label}</span>
        <label className="hidden items-center gap-1.5 sm:flex">
          <span className="sr-only">Baris per halaman</span>
          <select value={p.size} onChange={(e) => p.setSize(Number(e.target.value))}
            className="h-8 rounded-md border bg-background px-2 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s} / halaman</option>)}
          </select>
        </label>
      </div>
      {p.pages > 1 && (
        <nav aria-label="Halaman" className="flex items-center gap-1">
          <button type="button" className={cn(btn, 'hidden sm:grid')} onClick={() => go(1)} disabled={p.page === 1} aria-label="Halaman pertama"><ChevronsLeft className="size-4" /></button>
          <button type="button" className={btn} onClick={() => go(p.page - 1)} disabled={p.page === 1} aria-label="Sebelumnya"><ChevronLeft className="size-4" /></button>
          {pageItems(p.page, p.pages).map((n, i) => n === '…'
            ? <span key={`e${i}`} className="grid size-8 place-items-center text-muted-foreground">…</span>
            : <button key={n} type="button" onClick={() => go(n)} aria-current={n === p.page ? 'page' : undefined}
                className={cn(btn, 'w-auto min-w-8 px-1.5', n === p.page && 'bg-primary font-semibold text-primary-foreground hover:bg-primary')}>{n}</button>)}
          <button type="button" className={btn} onClick={() => go(p.page + 1)} disabled={p.page === p.pages} aria-label="Berikutnya"><ChevronRight className="size-4" /></button>
          <button type="button" className={cn(btn, 'hidden sm:grid')} onClick={() => go(p.pages)} disabled={p.page === p.pages} aria-label="Halaman terakhir"><ChevronsRight className="size-4" /></button>
        </nav>
      )}
    </div>
  )
}

/**
 * Pembungkus tabel ber-halaman: `<Paged items={rows}>{(page) => <table>…page.map(…)…</table>}</Paged>`.
 * Status halaman disimpan di sini, jadi tabel tidak perlu hook sendiri.
 */
export function Paged<T>({ items, size, resetKey, label, children }: { items: readonly T[]; size?: number; resetKey?: unknown; label?: string; children: (rows: T[]) => ReactNode }) {
  const p = usePaged(items, { size, resetKey })
  return <>{children(p.rows)}<Pager p={p} label={label} /></>
}
