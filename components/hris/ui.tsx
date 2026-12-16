'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  ArrowUpDown, Briefcase, CalendarRange, ClockAlert, DoorOpen, HandCoins, LogOut, Package, Palmtree, Plane, Receipt,
  Repeat, Stethoscope, Timer, TriangleAlert, UserPen, UserPlus, FileText, ClipboardClock, Lock, LockOpen, UsersRound } from 'lucide-react'
import { REQUEST_TYPE_MAP } from '@/lib/hris/types'
import { cn } from '@/lib/utils'
import { Badge, type Tone } from '../kit'

const ICONS: Record<string, typeof FileText> = {
  'clock-alert': ClockAlert, 'door-open': DoorOpen, timer: Timer, repeat: Repeat, 'calendar-range': CalendarRange, palmtree: Palmtree,
  stethoscope: Stethoscope, receipt: Receipt, plane: Plane, briefcase: Briefcase, 'hand-coins': HandCoins, 'user-pen': UserPen,
  'log-out': LogOut, 'arrow-up-down': ArrowUpDown, 'triangle-alert': TriangleAlert, 'user-plus': UserPlus, package: Package,
  'clipboard-clock': ClipboardClock, 'users-round': UsersRound, lock: Lock, 'lock-open': LockOpen,
}

const GROUP_TONE: Record<string, string> = {
  Kehadiran: 'bg-primary/10 text-primary',
  'Cuti & Izin': 'bg-success/10 text-success',
  Keuangan: 'bg-warning/10 text-warning',
  Kepegawaian: 'bg-info/10 text-info',
  Aset: 'bg-muted text-muted-foreground',
}

export function TypeIcon({ type, size = 36, className }: { type: string; size?: number; className?: string }) {
  const def = REQUEST_TYPE_MAP[type]
  const Icon = ICONS[def?.icon ?? ''] ?? FileText
  return (
    <span className={cn('grid shrink-0 place-items-center rounded-lg', GROUP_TONE[def?.group ?? ''] ?? 'bg-muted text-muted-foreground', className)} style={{ width: size, height: size }}>
      <Icon style={{ width: size * 0.48, height: size * 0.48 }} />
    </span>
  )
}

export const typeLabel = (t: string) => REQUEST_TYPE_MAP[t]?.label ?? t

const REQ_STATUS: Record<string, { label: string; tone: Tone }> = {
  menunggu: { label: 'Menunggu', tone: 'warning' },
  disetujui: { label: 'Disetujui', tone: 'success' },
  ditolak: { label: 'Ditolak', tone: 'danger' },
  dibatalkan: { label: 'Dibatalkan', tone: 'neutral' },
  dilewati: { label: 'Dilewati', tone: 'neutral' },
  draft: { label: 'Draft', tone: 'neutral' },
  final: { label: 'Final', tone: 'success' },
  terkunci: { label: 'Terkunci', tone: 'info' },
  berjalan: { label: 'Berjalan', tone: 'warning' },
  lunas: { label: 'Lunas', tone: 'success' },
  baik: { label: 'Baik', tone: 'success' },
  perlu_perbaikan: { label: 'Perlu perbaikan', tone: 'warning' },
  rusak: { label: 'Rusak', tone: 'danger' },
  hilang: { label: 'Hilang', tone: 'danger' },
  baru: { label: 'Baru', tone: 'neutral' },
  seleksi: { label: 'Seleksi', tone: 'info' },
  interview: { label: 'Interview', tone: 'primary' },
  tawaran: { label: 'Tawaran', tone: 'warning' },
  diterima: { label: 'Diterima', tone: 'success' },
}

export function ReqStatus({ status }: { status: string }) {
  const s = REQ_STATUS[status] ?? { label: status, tone: 'neutral' as Tone }
  return <Badge tone={s.tone}>{s.label}</Badge>
}

export function rupiah(n: number | string | null | undefined) {
  if (n == null || n === '') return '—'
  return 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID')
}

export function num(n: number | string | null | undefined, digits = 0) {
  if (n == null || n === '') return '—'
  return Number(n).toLocaleString('id-ID', { maximumFractionDigits: digits })
}

export function periodLabel(p: string) {
  const [y, m] = p.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function thisMonth() {
  const d = new Date(Date.now() + 7 * 3600_000)
  return d.toISOString().slice(0, 7)
}

/** Label-nilai ringkas untuk detail. */
export function DL({ items, cols = 2 }: { items: [string, ReactNode][]; cols?: 1 | 2 | 3 }) {
  return (
    <dl className={cn('grid grid-cols-1 gap-x-8', cols >= 2 && 'sm:grid-cols-2', cols === 3 && 'lg:grid-cols-3')}>
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0 border-b border-dashed py-2.5">
          <dt className="text-xs text-muted-foreground">{k}</dt>
          <dd className="mt-0.5 text-sm font-medium break-words">{v === null || v === undefined || v === '' ? '—' : v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Toolbar filter di atas tabel. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div data-toolbar className={cn('grid gap-2.5 border-b px-4 py-3 sm:flex sm:flex-wrap sm:items-center sm:px-5', className)}>{children}</div>
}

/** State yang bisa diisi dari URL (?name=...), agar submenu bisa membuka tab/filter tertentu. */
export function useUrlState<T extends string>(name: string, initial: T): [T, (v: T) => void] {
  const sp = useSearchParams()
  const fromUrl = sp.get(name) as T | null
  const [v, setV] = useState<T>(fromUrl ?? initial)
  useEffect(() => { setV(fromUrl ?? initial) }, [fromUrl, initial])
  return [v, setV]
}
