'use client'

import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { ArrowLeftRight, ChevronDown, Fingerprint, House, LogOut, Menu, Moon, Sun, X } from 'lucide-react'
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

  const link = (it: HrisNavItem, compact: boolean, sub: boolean) => {
    const Icon = it.icon
    const active = isActive(it)
    return (
      <Link key={it.href} href={it.href} aria-current={active ? 'page' : undefined}
        className={cn('side-link relative flex items-center gap-3 rounded-md font-medium transition-colors',
          sub ? 'min-h-8 py-1.5 pr-3 pl-[42px] text-[13px]' : 'h-9 px-3 text-[13.5px]', compact && !sub && 'justify-center lg:justify-start')}>
        {Icon && <Icon className="size-[17px] shrink-0 opacity-90" />}
        <span className={cn(sub ? 'leading-snug' : 'truncate', compact && !sub && 'hidden lg:inline')}>{it.label}</span>
        {it.badge === 'inbox' && inbox > 0 && (
          <span className={cn('ml-auto rounded-full bg-[#1ea7dc] px-1.5 text-[11px] leading-[18px] font-semibold text-white', compact && 'absolute top-1 right-1 lg:static')}>{inbox}</span>
        )}
      </Link>
    )
  }

  const nav = (compact: boolean) => (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4" aria-label="Navigasi HRIS">
      {groups.map((g, gi) => {
        if (g.flat) {
          return (
            <div key={g.label} className="mb-3 grid gap-0.5">
              {g.items.map((it) => compact
                ? <div key={it.href} className="lg:contents"><div className="lg:hidden"><Tip label={it.label} side="right">{link(it, true, false)}</Tip></div><div className="hidden lg:block">{link(it, true, false)}</div></div>
                : link(it, false, false))}
            </div>
          )
        }
        const Icon = g.icon
        const isOpen = Boolean(open[g.label])
        const hasActive = g.label === activeGroup
        return (
          <div key={g.label} className="grid gap-0.5">
            {gi > 0 && groups[gi - 1].flat && <p className={cn('side-group mb-1 px-3 text-[11px] font-medium', compact && 'hidden lg:block')}>Administrasi HR</p>}
            {/* Mode ringkas (tablet): ikon grup menuju submenu pertama */}
            {compact && <div className="lg:hidden"><Tip label={g.label} side="right">
              <Link href={g.items[0].href} aria-label={g.label} className={cn('side-link flex h-9 items-center justify-center rounded-md')} aria-current={hasActive ? 'page' : undefined}><Icon className="size-[17px]" /></Link>
            </Tip></div>}
            <button type="button" onClick={() => setOpen((o) => ({ ...o, [g.label]: !isOpen }))} aria-expanded={isOpen}
              className={cn('side-link flex h-9 w-full items-center gap-3 rounded-md px-3 text-left text-[13.5px] font-medium transition-colors', hasActive && 'text-white', compact && 'hidden lg:flex')}>
              <Icon className="size-[17px] shrink-0 opacity-90" />
              <span className="truncate">{g.label}</span>
              <ChevronDown className={cn('ml-auto size-3.5 shrink-0 opacity-60 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && <div className={cn('grid gap-0.5 pb-1', compact && 'hidden lg:grid')}>{g.items.map((it) => link(it, compact, true))}</div>}
          </div>
        )
      })}
    </nav>
  )

  const brand = (
    <div className="flex h-16 shrink-0 items-center gap-3 px-[18px] lg:px-5">
      <span className="brand-mark" style={{ width: 34, height: 34 }}><img src="/logo-mark.png" alt="" width={512} height={512} /></span>
      <span className="hidden min-w-0 leading-tight lg:block">
        <span className="block truncate text-[15px] font-semibold text-white">PAP People</span>
        <span className="side-group block truncate text-xs">Human Resource</span>
      </span>
    </div>
  )

  const switcher = (compact: boolean) => (
    <div className="side-sep border-t p-3">
      <Link href={backHref} className={cn('side-link flex h-9 items-center gap-3 rounded-md px-3 text-[13px] font-medium', compact && 'justify-center lg:justify-start')} aria-label="Kembali ke Absensi">
        <Fingerprint className="size-[17px] shrink-0" />
        <span className={cn('truncate', compact && 'hidden lg:inline')}>Ke aplikasi Absensi</span>
        <ArrowLeftRight className={cn('ml-auto size-3.5 opacity-60', compact && 'hidden lg:block')} />
      </Link>
    </div>
  )

  return (
    <ToastProvider>
      <MetaProvider>
        <div className="min-h-dvh">
          <aside className="hris-side fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col md:flex lg:w-60 xl:w-64" aria-label="Navigasi HRIS">
            {brand}
            {nav(true)}
            {switcher(true)}
          </aside>

          {/* Drawer HP */}
          {drawer && (
            <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu HRIS">
              <button className="absolute inset-0 bg-black/40" aria-label="Tutup menu" onClick={() => setDrawer(false)} />
              <aside className="hris-side absolute inset-y-0 left-0 flex w-[min(19rem,86vw)] flex-col shadow-2xl">
                <div className="flex h-14 items-center gap-3 px-4">
                  <span className="brand-mark" style={{ width: 30, height: 30 }}><img src="/logo-mark.png" alt="" width={512} height={512} /></span>
                  <span className="text-[15px] font-semibold text-white">PAP People</span>
                  <button className="side-link ml-auto grid size-9 place-items-center rounded-md" onClick={() => setDrawer(false)} aria-label="Tutup menu"><X className="size-5" /></button>
                </div>
                {nav(false)}
                {switcher(false)}
              </aside>
            </div>
          )}

          <div className="flex min-h-dvh flex-col md:pl-[72px] lg:pl-60 xl:pl-64">
            <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur sm:px-6 md:h-16 lg:px-8">
              <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setDrawer(true)} aria-label="Buka menu"><Menu /></Button>
              <span className="text-[15px] font-semibold md:hidden">PAP People</span>
              <div className="hidden min-w-0 items-center gap-2 text-sm md:flex">
                <span className="text-muted-foreground">HRIS</span>
                <span className="text-muted-foreground/50">/</span>
                <span className="truncate font-medium">{current?.label ?? ''}</span>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                <Link href={backHref} className="hidden h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition-colors hover:bg-accent sm:inline-flex">
                  <Fingerprint className="size-4 text-primary" /> Absensi
                </Link>
                <Tip label={theme === 'light' ? 'Mode gelap' : 'Mode terang'}>
                  <Button variant="ghost" size="icon" onClick={toggle} aria-label="Ganti tema">{theme === 'light' ? <Moon /> : <Sun />}</Button>
                </Tip>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="flex items-center gap-2 rounded-full p-0.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 lg:rounded-md lg:pr-2" aria-label="Menu akun">
                      <Avatar name={user.name} size={32} />
                      <span className="hidden max-w-40 truncate text-sm font-medium lg:block">{user.name}</span>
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

            <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:px-8 lg:pt-8 2xl:max-w-[88rem]">{children}</main>
          </div>

          <nav aria-label="Navigasi HRIS" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
            <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 py-1.5">
              {HRIS_MOBILE.map((it) => {
                const Icon = it.icon ?? House
                const active = isActive(it)
                return (
                  <Link key={it.href} href={it.href} aria-current={active ? 'page' : undefined} className={cn('relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-1 py-1.5 text-[11px] font-medium text-muted-foreground', active && 'text-primary')}>
                    <span className={cn('grid h-7 w-12 place-items-center rounded-full', active && 'bg-primary/10')}><Icon className="size-[19px]" /></span>
                    <span className="max-w-full truncate">{it.label}</span>
                    {it.badge === 'inbox' && inbox > 0 && <span className="absolute top-0.5 right-[calc(50%-22px)] rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white">{inbox}</span>}
                  </Link>
                )
              })}
              <button onClick={() => setDrawer(true)} className="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-md px-1 py-1.5 text-[11px] font-medium text-muted-foreground">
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
