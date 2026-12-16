'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { ArrowLeftRight, ChevronDown, ChevronRight, Fingerprint, House, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react'
import { api } from '@/lib/client'
import { cn } from '@/lib/utils'
import { Avatar, ToastProvider } from '../kit'
import { Button } from '../ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '../ui/dropdown-menu'
import { Tip } from '../ui/misc'
import { HRIS_MOBILE, HRIS_NAV, type HrisNavItem } from './nav'
import { MetaProvider } from './use-meta'

export type HrisUser = { id: number; name: string; subtitle: string; role: 'admin' | 'employee'; menus: string[] }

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

export function HrisShell({ user, children }: { user: HrisUser; children: ReactNode }) {
  const pathname = usePathname()
  const { theme, toggle } = useTheme()
  const inbox = useInboxCount(pathname)
  const [drawer, setDrawer] = useState(false)
  const isAdmin = user.role === 'admin'
  const allowed = (i: HrisNavItem) => isAdmin || (!i.adminOnly && (!i.menu || user.menus.includes(i.menu)))
  const groups = HRIS_NAV.map((g) => ({ ...g, items: g.items.filter(allowed) })).filter((g) => g.items.length > 0)
  const search = useSearchParams()
  // Cocokkan path + query: submenu dengan filter paling spesifik yang cocok menjadi aktif
  const score = (i: HrisNavItem) => {
    const [path, qs] = i.href.split('?')
    if (i.exact ? pathname !== path : !(pathname === path || pathname.startsWith(`${path}/`))) return -1
    const want = new URLSearchParams(qs ?? '')
    let n = 0
    for (const [k, v] of want) { if ((search.get(k) ?? '') !== v) return -1; n++ }
    return n + (pathname === path ? 0.5 : 0)
  }
  const allItems = groups.flatMap((g) => g.items)
  const best = allItems.reduce<{ it: HrisNavItem | null; s: number }>((acc, it) => { const sc = score(it); return sc > acc.s ? { it, s: sc } : acc }, { it: null, s: -1 }).it
  const isActive = (i: HrisNavItem) => Boolean(best && i.href === best.href)
  const current = best
  const activeGroup = groups.find((g) => best && g.items.includes(best))?.label
  const [open, setOpen] = useState<Record<string, boolean>>({})
  useEffect(() => { if (activeGroup) setOpen((o) => ({ ...o, [activeGroup]: true })) }, [activeGroup])
  const backHref = isAdmin ? '/admin' : '/karyawan'

  useEffect(() => { setDrawer(false) }, [pathname])

  const logout = async () => {
    try { await api('/api/auth/logout', { method: 'POST' }) } catch { /* tetap keluar */ }
    window.location.href = '/login'
  }

  const [q, setQ] = useState('')
  const query = q.trim().toLowerCase()
  const matches = query ? groups.flatMap((g) => g.items.filter((it) => `${it.label} ${g.flat ? '' : g.label}`.toLowerCase().includes(query)).map((it) => ({ it, group: g }))) : []
  useEffect(() => { setQ('') }, [pathname, search])

  const link = (it: HrisNavItem, sub: boolean, groupLabel?: string) => {
    const Icon = it.icon
    const active = isActive(it)
    return (
      <Link key={`${groupLabel ?? ''}${it.href}`} href={it.href} aria-current={active ? 'page' : undefined}
        className={cn('side-link relative flex items-center gap-3 rounded-lg font-medium transition-colors',
          sub ? 'min-h-8 py-1.5 pr-3 pl-[42px] text-[13px]' : 'min-h-9 px-3 py-1.5 text-[13.5px]')}>
        {Icon && <Icon className="size-[17px] shrink-0 opacity-90" />}
        <span className={cn('min-w-0', sub ? 'leading-snug' : 'truncate')}>
          {it.label}
          {groupLabel && <span className="side-group block text-[11px] font-normal">{groupLabel}</span>}
        </span>
        {it.badge === 'inbox' && inbox > 0 && (
          <span className="ml-auto rounded-full bg-[#1ea7dc] px-1.5 text-[11px] leading-[18px] font-semibold text-white">{inbox}</span>
        )}
      </Link>
    )
  }

  const searchBox = (
    <div className="px-3 pt-1 pb-2">
      <label className="side-search flex h-9 items-center gap-2 rounded-lg px-2.5 text-[13px]">
        <Search className="size-4 shrink-0 opacity-60" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari menu…" aria-label="Cari menu"
          className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-[var(--side-muted)]" />
        {q && <button type="button" onClick={() => setQ('')} aria-label="Hapus pencarian" className="opacity-70 hover:opacity-100"><X className="size-3.5" /></button>}
      </label>
    </div>
  )

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pt-2 pb-4" aria-label="Navigasi HRIS">
      {query ? (
        matches.length === 0
          ? <p className="side-group px-3 py-6 text-center text-[13px]">Menu “{q}” tidak ditemukan.</p>
          : matches.map(({ it, group }) => link({ ...it, icon: it.icon ?? group.icon }, false, group.flat ? undefined : group.label))
      ) : groups.map((g, gi) => {
        if (g.flat) return <div key={g.label} className="mb-3 grid gap-0.5">{g.items.map((it) => link(it, false))}</div>
        const Icon = g.icon
        const isOpen = Boolean(open[g.label])
        const hasActive = g.label === activeGroup
        return (
          <div key={g.label} className="grid gap-0.5">
            {gi > 0 && groups[gi - 1].flat && <p className="side-group mb-1 px-3 text-[11px] font-semibold tracking-wider uppercase">Administrasi HR</p>}
            <button type="button" onClick={() => setOpen((o) => ({ ...o, [g.label]: !isOpen }))} aria-expanded={isOpen}
              className={cn('side-link flex h-9 w-full items-center gap-3 rounded-lg px-3 text-left text-[13.5px] font-medium transition-colors', hasActive && 'text-white')}>
              <Icon className="size-[17px] shrink-0 opacity-90" />
              <span className="truncate">{g.label}</span>
              {hasActive && !isOpen && <span className="size-1.5 shrink-0 rounded-full bg-[#1ea7dc]" aria-hidden />}
              <ChevronDown className={cn('ml-auto size-3.5 shrink-0 opacity-60 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && <div className="side-tree relative grid gap-0.5 pb-1">{g.items.map((it) => link(it, true))}</div>}
          </div>
        )
      })}
    </nav>
  )

  const brand = (
    <div className="flex h-16 shrink-0 items-center gap-3 px-5">
      <span className="brand-mark" style={{ width: 34, height: 34 }}><img src="/logo-mark.png" alt="" width={512} height={512} /></span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[15px] font-semibold text-white">PAP People</span>
        <span className="side-group block truncate text-xs">Human Resource</span>
      </span>
    </div>
  )

  const switcher = (
    <div className="side-sep border-t p-3">
      <Link href={backHref} className="side-link flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] font-medium" aria-label="Kembali ke Absensi">
        <Fingerprint className="size-[17px] shrink-0" />
        <span className="truncate">Ke aplikasi Absensi</span>
        <ArrowLeftRight className="ml-auto size-3.5 opacity-60" />
      </Link>
    </div>
  )

  const groupOfCurrent = groups.find((g) => !g.flat && g.label === activeGroup && g.label !== 'HRIS')

  return (
    <ToastProvider>
      <MetaProvider>
        <div className="min-h-dvh">
          {/* Sidebar tetap: laptop & desktop */}
          <aside className="hris-side fixed inset-y-0 left-0 z-30 hidden w-64 flex-col lg:flex" aria-label="Navigasi HRIS">
            {brand}
            {searchBox}
            {nav}
            {switcher}
          </aside>

          {/* Menu laci: HP & tablet */}
          {drawer && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu HRIS">
              <button className="absolute inset-0 animate-in bg-black/50 backdrop-blur-[2px] fade-in" aria-label="Tutup menu" onClick={() => setDrawer(false)} />
              <aside className="hris-side absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] animate-in flex-col shadow-2xl duration-200 slide-in-from-left">
                <div className="flex h-16 shrink-0 items-center gap-3 px-5">
                  <span className="brand-mark" style={{ width: 32, height: 32 }}><img src="/logo-mark.png" alt="" width={512} height={512} /></span>
                  <span className="min-w-0 leading-tight">
                    <span className="block text-[15px] font-semibold text-white">PAP People</span>
                    <span className="side-group block truncate text-xs">{user.name}</span>
                  </span>
                  <button className="side-link ml-auto grid size-9 place-items-center rounded-lg" onClick={() => setDrawer(false)} aria-label="Tutup menu"><X className="size-5" /></button>
                </div>
                {searchBox}
                {nav}
                {switcher}
              </aside>
            </div>
          )}

          <div className="flex min-h-dvh flex-col lg:pl-64">
            <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur-md sm:px-6 md:h-16 lg:px-8">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setDrawer(true)} aria-label="Buka menu"><Menu /></Button>
              {/* Identitas perusahaan */}
              <Link href="/hris" className="flex shrink-0 items-center gap-2.5 rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40" aria-label="PT Pandawa Amerta Packindo — Beranda HRIS">
                <span className="brand-mark" style={{ width: 30, height: 30 }}><img src="/logo-mark.png" alt="" width={512} height={512} /></span>
                <span className="hidden leading-tight md:block">
                  <span className="block text-[13px] font-semibold tracking-tight">PT Pandawa Amerta Packindo</span>
                  <span className="block text-[11px] text-muted-foreground">Flexible Plastic Packaging Manufacture</span>
                </span>
              </Link>
              <span className="mx-1 hidden h-7 w-px shrink-0 bg-border sm:block md:mx-2" aria-hidden />
              <nav aria-label="Lokasi" className="flex min-w-0 items-center gap-1.5 text-sm">
                <Link href="/hris" className="hidden rounded text-muted-foreground transition-colors hover:text-foreground hover:underline underline-offset-4 xl:inline">HRIS</Link>
                <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 xl:block" />
                {groupOfCurrent && <>
                  <Link href={groupOfCurrent.items[0].href} className="hidden truncate rounded text-muted-foreground transition-colors hover:text-foreground hover:underline underline-offset-4 xl:inline">{groupOfCurrent.label}</Link>
                  <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 xl:block" />
                </>}
                <span className="truncate font-semibold xl:font-medium">{current?.label ?? 'PAP People'}</span>
              </nav>
              <div className="ml-auto flex shrink-0 items-center gap-1.5">
                <Link href={backHref} className="hidden h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors hover:bg-accent md:inline-flex">
                  <Fingerprint className="size-4 text-primary" /> Absensi
                </Link>
                <Tip label={theme === 'light' ? 'Mode gelap' : 'Mode terang'}>
                  <Button variant="ghost" size="icon" onClick={toggle} aria-label="Ganti tema">{theme === 'light' ? <Moon /> : <Sun />}</Button>
                </Tip>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 rounded-full p-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 xl:rounded-lg xl:pr-2" aria-label="Menu akun">
                      <Avatar name={user.name} size={32} />
                      <span className="hidden max-w-40 truncate text-sm font-medium xl:block">{user.name}</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60">
                    <DropdownMenuLabel className="font-normal">
                      <p className="truncate font-medium">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.subtitle}</p>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild><Link href="/hris/profil">Profil HR saya</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href={backHref}><Fingerprint /> Ke aplikasi Absensi</Link></DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={logout}><LogOut /> Keluar</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:px-8 lg:pt-7 2xl:max-w-[96rem]">{children}</main>
          </div>

          {/* Navigasi bawah: HP */}
          <nav aria-label="Navigasi cepat" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
            <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 py-1.5">
              {HRIS_MOBILE.map((it) => {
                const Icon = it.icon ?? House
                const active = isActive(it)
                return (
                  <Link key={it.href} href={it.href} aria-current={active ? 'page' : undefined} className={cn('relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-1 py-1 text-[11px] font-medium text-muted-foreground transition-colors', active && 'text-primary')}>
                    <span className={cn('grid h-7 w-12 place-items-center rounded-full transition-colors', active && 'bg-primary/12')}><Icon className="size-[19px]" /></span>
                    <span className="max-w-full truncate">{it.label}</span>
                    {it.badge === 'inbox' && inbox > 0 && <span className="absolute top-0 right-[calc(50%-24px)] min-w-4 rounded-full bg-destructive px-1 text-center text-[10px] leading-4 font-semibold text-white">{inbox}</span>}
                  </Link>
                )
              })}
              <button onClick={() => setDrawer(true)} className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-1 py-1 text-[11px] font-medium text-muted-foreground">
                <span className="grid h-7 w-12 place-items-center rounded-full"><Menu className="size-[19px]" /></span>
                <span>Menu</span>
              </button>
            </div>
          </nav>
        </div>
      </MetaProvider>
    </ToastProvider>
  )
}
