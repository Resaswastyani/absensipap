'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeftRight, ChevronRight, CornerDownLeft, Fingerprint, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Search, Sun, UserRound, X } from 'lucide-react'
import { api } from '@/lib/client'
import { cn } from '@/lib/utils'
import { Avatar, ToastProvider } from '../kit'
import { Button } from '../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { Tip } from '../ui/misc'
import { HRIS_MOBILE, HRIS_MODULES, type HrisModule, type HrisNavItem } from './nav'
import { MetaProvider } from './use-meta'

export type HrisUser = { id: number; name: string; subtitle: string; role: 'admin' | 'employee'; menus: string[] }
type Entry = { it: HrisNavItem; mod: HrisModule; section?: string }

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  useEffect(() => { setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light') }, [])
  const toggle = () => {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('pap-theme', next) } catch { /* abaikan */ }
  }
  return { theme, toggle }
}

function useInboxCount(pathname: string) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let alive = true
    api<unknown[]>('/api/hris/requests?scope=inbox').then((r) => { if (alive) setN(r.length) }).catch(() => {})
    return () => { alive = false }
  }, [pathname])
  return n
}

/** Panel menu bisa disembunyikan agar tabel lebar punya ruang; pilihan diingat per perangkat. */
function usePanel() {
  const [open, setOpen] = useState(true)
  useEffect(() => { try { if (localStorage.getItem('pap-hris-panel') === '0') setOpen(false) } catch { /* abaikan */ } }, [])
  const set = (v: boolean) => { setOpen(v); try { localStorage.setItem('pap-hris-panel', v ? '1' : '0') } catch { /* abaikan */ } }
  return [open, set] as const
}

export function HrisShell({ user, children }: { user: HrisUser; children: ReactNode }) {
  const pathname = usePathname()
  const search = useSearchParams()
  const { theme, toggle } = useTheme()
  const inbox = useInboxCount(pathname)
  const [drawer, setDrawer] = useState(false)
  const [palette, setPalette] = useState(false)
  const [panelOpen, setPanelOpen] = usePanel()
  const isAdmin = user.role === 'admin'
  const backHref = isAdmin ? '/admin' : '/karyawan'

  const allowed = (i: HrisNavItem) => isAdmin || (!i.adminOnly && (!i.menu || user.menus.includes(i.menu)))
  const modules = useMemo(() => HRIS_MODULES
    .map((m) => ({ ...m, sections: m.sections.map((s) => ({ ...s, items: s.items.filter(allowed) })).filter((s) => s.items.length > 0) }))
    .filter((m) => m.sections.length > 0),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [isAdmin, user.menus.join(',')])
  const entries: Entry[] = useMemo(() => modules.flatMap((mod) => mod.sections.flatMap((s) => s.items.map((it) => ({ it, mod, section: s.label })))), [modules])

  // Menu aktif: path + query yang paling spesifik cocok.
  const score = (i: HrisNavItem) => {
    const [path, qs] = i.href.split('?')
    if (i.exact ? pathname !== path : !(pathname === path || pathname.startsWith(`${path}/`))) return -1
    let n = 0
    for (const [k, v] of new URLSearchParams(qs ?? '')) { if ((search.get(k) ?? '') !== v) return -1; n++ }
    return n + (pathname === path ? 0.5 : 0)
  }
  const current = entries.reduce<{ e: Entry | null; s: number }>((acc, e) => { const sc = score(e.it); return sc > acc.s ? { e, s: sc } : acc }, { e: null, s: -1 }).e
  const isActive = (i: HrisNavItem) => Boolean(current && i.href === current.it.href)

  const [picked, setPicked] = useState<string | null>(null)
  useEffect(() => { setPicked(null); setDrawer(false) }, [pathname, search])
  const shownKey = picked ?? current?.mod.key ?? modules[0]?.key
  const shown = modules.find((m) => m.key === shownKey) ?? modules[0]

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette(true) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (!drawer) return
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false) }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [drawer])

  const logout = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }) } catch { /* tetap keluar */ }
    window.location.href = '/login'
  }

  const pickModule = (key: string) => { setPicked(key); if (!panelOpen) setPanelOpen(true) }

  const rail = (inDrawer: boolean) => (
    <div className="hris-rail flex w-[72px] shrink-0 flex-col items-center gap-1 py-3">
      <Link href="/hris" className="mb-3 grid size-10 place-items-center rounded-xl bg-white shadow-sm" aria-label="PAP People — Beranda">
        <img src="/logo-mark.png" alt="" width={512} height={512} className="size-7" />
      </Link>
      <nav className="flex flex-1 flex-col items-center gap-1" aria-label="Modul HRIS">
        {modules.map((m) => {
          const Icon = m.icon
          const on = m.key === shown?.key
          const here = m.key === current?.mod.key
          return (
            <button key={m.key} type="button" onClick={() => pickModule(m.key)} aria-pressed={on} aria-label={m.label} title={m.label}
              className={cn('rail-btn relative flex w-14 flex-col items-center gap-1 rounded-xl py-2 text-[10.5px] font-medium', on && 'is-on')}>
              <Icon className="size-[19px]" />
              <span className="max-w-full truncate leading-none">{m.short}</span>
              {here && !on && <span className="absolute top-1.5 right-2.5 size-1.5 rounded-full bg-[#38bdf8]" aria-hidden />}
              {m.key === 'saya' && inbox > 0 && <span className="absolute top-1 right-1.5 min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] leading-4 font-semibold text-white">{inbox}</span>}
            </button>
          )
        })}
      </nav>
      <Tip label="Ke aplikasi Absensi">
        <Link href={backHref} className="rail-btn grid size-11 place-items-center rounded-xl" aria-label="Ke aplikasi Absensi"><Fingerprint className="size-[19px]" /></Link>
      </Tip>
      {!inDrawer && (
        <Tip label={panelOpen ? 'Sembunyikan panel menu' : 'Tampilkan panel menu'}>
          <button type="button" onClick={() => setPanelOpen(!panelOpen)} className="rail-btn grid size-11 place-items-center rounded-xl" aria-label={panelOpen ? 'Sembunyikan panel menu' : 'Tampilkan panel menu'}>
            {panelOpen ? <PanelLeftClose className="size-[18px]" /> : <PanelLeftOpen className="size-[18px]" />}
          </button>
        </Tip>
      )}
    </div>
  )

  const panel = shown && (
    <div className="hris-panel flex min-w-0 flex-1 flex-col">
      {/* Judul modul sejajar dengan header aplikasi */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b pr-12 pl-4 md:h-16 lg:pr-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><shown.icon className="size-[17px]" /></span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[14px] font-semibold tracking-tight">{shown.label}</span>
          <span className="block truncate text-[11.5px] text-muted-foreground">{shown.description}</span>
        </span>
      </div>
      <nav className="flex-1 overflow-y-auto px-2.5 pt-2 pb-6" aria-label={`Menu ${shown.label}`}>
        {shown.sections.map((s, i) => (
          <div key={s.label ?? i} className={cn(i > 0 && 'mt-4')}>
            {s.label && <p className="panel-section px-2.5 pt-1 pb-1.5">{s.label}</p>}
            <ul className="grid gap-0.5">
              {s.items.map((it) => {
                const Icon = it.icon ?? shown.icon
                const active = isActive(it)
                return (
                  <li key={it.href}>
                    <Link href={it.href} aria-current={active ? 'page' : undefined}
                      className={cn('panel-link relative flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px]', active && 'is-active')}>
                      <Icon className="panel-icon size-4 shrink-0" />
                      <span className="min-w-0 flex-1 truncate">{it.label}</span>
                      {it.badge === 'inbox' && inbox > 0 && <span className="rounded-full bg-primary px-1.5 text-[10.5px] leading-[18px] font-semibold text-primary-foreground tabular-nums">{inbox}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  )

  const sideW = panelOpen ? 'lg:pl-[calc(72px+15.5rem)]' : 'lg:pl-[72px]'

  return (
    <ToastProvider>
      <MetaProvider>
        <div className="min-h-dvh">
          {/* Rel modul + panel menu: laptop & desktop */}
          <aside className="fixed inset-y-0 left-0 z-30 hidden lg:flex" aria-label="Navigasi HRIS">
            {rail(false)}
            {panelOpen && <div className="flex w-[15.5rem] border-r bg-card">{panel}</div>}
          </aside>

          {/* Laci menu: HP & tablet */}
          {drawer && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu HRIS">
              <button className="absolute inset-0 animate-in bg-black/45 backdrop-blur-[2px] fade-in" aria-label="Tutup menu" onClick={() => setDrawer(false)} />
              <aside className="absolute inset-y-0 left-0 flex w-[min(22rem,92vw)] animate-in bg-card shadow-2xl duration-200 slide-in-from-left">
                {rail(true)}
                <div className="relative flex min-w-0 flex-1">
                  <button className="absolute top-2.5 right-2 z-10 grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted" onClick={() => setDrawer(false)} aria-label="Tutup menu"><X className="size-5" /></button>
                  {panel}
                </div>
              </aside>
            </div>
          )}

          <div className={cn('flex min-h-dvh flex-col transition-[padding] duration-200', sideW)}>
            <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-md sm:px-6 md:h-16 lg:px-8">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setDrawer(true)} aria-label="Buka menu"><Menu /></Button>
              <Link href="/hris" className="grid size-8 shrink-0 place-items-center rounded-lg bg-white shadow-sm ring-1 ring-border lg:hidden" aria-label="Beranda HRIS">
                <img src="/logo-mark.png" alt="" width={512} height={512} className="size-6" />
              </Link>
              <nav aria-label="Lokasi" className="flex min-w-0 items-center gap-1.5 text-sm">
                {current && current.mod.key !== 'saya' && <>
                  <button type="button" onClick={() => { pickModule(current.mod.key); setDrawer(true) }} className="hidden shrink-0 text-muted-foreground hover:text-foreground sm:inline lg:pointer-events-none">{current.mod.label}</button>
                  <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:block" />
                </>}
                <span className="truncate font-semibold">{current?.it.label ?? 'PAP People'}</span>
              </nav>

              <button type="button" onClick={() => setPalette(true)}
                className="ml-auto flex h-9 items-center gap-2 rounded-full border bg-muted/40 px-3 text-sm text-muted-foreground transition-colors hover:bg-muted md:ml-6 md:w-72 lg:w-80">
                <Search className="size-4 shrink-0" />
                <span className="hidden md:inline">Cari menu atau fitur…</span>
                <kbd className="ml-auto hidden rounded border bg-background px-1.5 text-[10px] font-medium md:inline">Ctrl K</kbd>
              </button>

              <div className="flex shrink-0 items-center gap-1 md:ml-auto">
                <Tip label={theme === 'light' ? 'Mode gelap' : 'Mode terang'}>
                  <Button variant="ghost" size="icon" onClick={toggle} aria-label="Ganti tema">{theme === 'light' ? <Moon /> : <Sun />}</Button>
                </Tip>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2.5 rounded-full p-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 xl:pr-3" aria-label="Menu akun">
                      <Avatar name={user.name} size={32} />
                      <span className="hidden max-w-44 text-left leading-tight xl:block">
                        <span className="block truncate text-sm font-medium">{user.name}</span>
                        <span className="block truncate text-[11px] text-muted-foreground">{user.subtitle}</span>
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuLabel className="font-normal">
                      <p className="truncate font-medium">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.subtitle}</p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild><Link href="/hris/profil"><UserRound /> Profil saya</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href={backHref}><ArrowLeftRight /> Ke aplikasi Absensi</Link></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={logout}><LogOut /> Keluar</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:px-8 lg:pt-7 2xl:max-w-[96rem]">{children}</main>
          </div>

          {/* Navigasi bawah: HP */}
          <nav aria-label="Navigasi cepat" className="fixed inset-x-3 bottom-3 z-30 mb-[env(safe-area-inset-bottom)] rounded-2xl border bg-card/95 shadow-lg backdrop-blur-md md:hidden">
            <div className="flex items-stretch justify-around px-1.5 py-1.5">
              {HRIS_MOBILE.map((it) => {
                const Icon = it.icon ?? Menu
                const active = isActive(it)
                return (
                  <Link key={it.href} href={it.href} aria-current={active ? 'page' : undefined}
                    className={cn('relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors', active && 'bg-primary/10 text-primary')}>
                    <Icon className="size-[19px]" />
                    <span className="max-w-full truncate">{it.label}</span>
                    {it.badge === 'inbox' && inbox > 0 && <span className="absolute top-0.5 right-[calc(50%-20px)] min-w-4 rounded-full bg-rose-500 px-1 text-center text-[10px] leading-4 font-semibold text-white">{inbox}</span>}
                  </Link>
                )
              })}
              <button onClick={() => setDrawer(true)} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] font-medium text-muted-foreground">
                <Menu className="size-[19px]" />
                <span>Menu</span>
              </button>
            </div>
          </nav>

          {palette && <CommandPalette entries={entries} onClose={() => setPalette(false)} />}
        </div>
      </MetaProvider>
    </ToastProvider>
  )
}

/** Pencarian cepat (Ctrl/⌘ K): lompat ke menu mana pun dengan keyboard. */
function CommandPalette({ entries, onClose }: { entries: Entry[]; onClose: () => void }) {
  const router = useRouter()
  const [q, setQ] = useState('')
  const [idx, setIdx] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const results = (words.length
    ? entries.filter((e) => { const hay = `${e.it.label} ${e.section ?? ''} ${e.mod.label}`.toLowerCase(); return words.every((w) => hay.includes(w)) })
    : entries.filter((e) => e.mod.key === 'saya')
  ).filter((e, i, arr) => arr.findIndex((x) => x.it.href === e.it.href) === i).slice(0, 40)
  useEffect(() => { setIdx(0) }, [q])
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${idx}"]`)?.scrollIntoView({ block: 'nearest' }) }, [idx])

  const go = (e?: Entry) => { if (!e) return; onClose(); router.push(e.it.href) }
  const onKey = (ev: React.KeyboardEvent) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); setIdx((i) => Math.min(results.length - 1, i + 1)) }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); setIdx((i) => Math.max(0, i - 1)) }
    else if (ev.key === 'Enter') { ev.preventDefault(); go(results[idx]) }
    else if (ev.key === 'Escape') onClose()
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-3 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Cari menu">
      <button className="absolute inset-0 animate-in bg-black/40 backdrop-blur-[2px] fade-in" aria-label="Tutup pencarian" onClick={onClose} />
      <div className="relative w-full max-w-xl animate-in overflow-hidden rounded-2xl border bg-popover shadow-2xl duration-150 zoom-in-95" onKeyDown={onKey}>
        <label className="flex items-center gap-3 border-b px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ketik nama menu, mis. “cuti”, “payroll”, “laporan lembur”…"
            className="h-13 min-w-0 flex-1 bg-transparent py-4 text-[15px] outline-none placeholder:text-muted-foreground" aria-label="Kata kunci" />
          <kbd className="rounded border px-1.5 text-[10px] text-muted-foreground">Esc</kbd>
        </label>
        <ul ref={listRef} className="max-h-[52vh] overflow-y-auto p-2" role="listbox" aria-label="Hasil">
          {!words.length && <li className="px-3 pt-1 pb-2 text-[11px] font-medium text-muted-foreground">Menu pribadi</li>}
          {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">Tidak ada menu “{q}”.</li>}
          {results.map((e, i) => {
            const Icon = e.it.icon ?? e.mod.icon
            return (
              <li key={e.it.href} data-i={i} role="option" aria-selected={i === idx}>
                <button type="button" onMouseMove={() => setIdx(i)} onClick={() => go(e)}
                  className={cn('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left', i === idx && 'bg-primary/10')}>
                  <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground', i === idx && 'bg-primary text-primary-foreground')}><Icon className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{e.it.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{e.mod.label}{e.section ? ` · ${e.section}` : ''}</span>
                  </span>
                  {i === idx && <CornerDownLeft className="size-4 shrink-0 text-muted-foreground" />}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
