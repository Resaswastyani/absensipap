'use client'

import type { ReactNode } from 'react'
import { Eye, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Tip } from './ui/misc'

type Tone = 'default' | 'danger' | 'success'

/** Satu tombol aksi baris: ikon + tooltip di laptop, ikon + teks di HP (kartu). */
export function ActionButton({ icon, label, onClick, tone = 'default', disabled, href, compact }: { icon: ReactNode; label: string; onClick?: () => void; tone?: Tone; disabled?: boolean; href?: string; compact?: boolean }) {
  const cls = cn(
    'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors [&_svg]:size-4',
    compact ? 'size-8 border-transparent px-0' : 'md:size-8 md:border-transparent md:px-0',
    'disabled:pointer-events-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
    tone === 'danger' ? 'text-destructive hover:bg-destructive/10' : tone === 'success' ? 'text-success hover:bg-success/10' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  )
  const inner = <>{icon}<span className={compact ? 'sr-only' : 'md:sr-only'}>{label}</span></>
  const el = href
    ? <a href={href} className={cls} aria-label={label} onClick={(e) => e.stopPropagation()} {...(/^https?:/.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>{inner}</a>
    : <button type="button" className={cls} aria-label={label} disabled={disabled} onClick={(e) => { e.stopPropagation(); onClick?.() }}>{inner}</button>
  return <Tip label={label}>{el}</Tip>
}

/**
 * Kumpulan aksi baris yang seragam: Detail · Ubah · Hapus (+ aksi tambahan).
 * Taruh di <td data-label="Aksi">. Tombol yang tidak diberi handler tidak ditampilkan.
 */
export function RowActions({ onView, onEdit, onDelete, onRestore, extra, deleteLabel = 'Hapus', className, compact }: {
  onView?: () => void; onEdit?: () => void; onDelete?: () => void; onRestore?: () => void; extra?: ReactNode; deleteLabel?: string; className?: string
  /** Ikon saja di semua ukuran layar (untuk daftar, bukan tabel) */
  compact?: boolean
}) {
  return (
    <div className={cn('flex items-center justify-end', compact ? 'gap-0.5' : 'flex-wrap gap-1.5 md:flex-nowrap md:gap-0.5', className)} onClick={(e) => e.stopPropagation()}>
      {extra}
      {onView && <ActionButton icon={<Eye />} label="Detail" onClick={onView} compact={compact} />}
      {onEdit && <ActionButton icon={<Pencil />} label="Ubah" onClick={onEdit} compact={compact} />}
      {onRestore && <ActionButton icon={<RotateCcw />} label="Pulihkan" tone="success" onClick={onRestore} compact={compact} />}
      {onDelete && <ActionButton icon={<Trash2 />} label={deleteLabel} tone="danger" onClick={onDelete} compact={compact} />}
    </div>
  )
}
