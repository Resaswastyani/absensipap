'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BellRing, Cake, CalendarClock, ClipboardList, Inbox, Megaphone, Palmtree, Pin, Users } from 'lucide-react'
import { api, errorMessage } from '@/lib/client'
import { longDate, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Alert, Avatar, Card, EmptyState, Skeleton } from '../kit'
import { Card as UICard } from '../ui/card'
import { NewRequestDialog, RequestDetailDialog } from './requests'
import { ReqStatus, TypeIcon, typeLabel } from './ui'

type Summary = {
  today: string
  balance: { quota: number; used: number; adjustment: number; remaining: number; year: number }
  myPending: number
  inbox: number
  announcements: { id: number; title: string; body: string; pinned: number; created_at: string; author: string | null }[]
  holidays: { date: string; name: string; cuts_leave: number }[]
  recent: { id: number; request_no: string; type: string; status: string; summary: string | null; start_date: string | null; created_at: string }[]
  org: null | {
    headcount: { total: number; l: number; p: number }
    byStatus: { name: string; n: number }[]
    contracts: { id: number; name: string; contract_end: string }[]
    birthdays: { id: number; name: string; birth_date: string }[]
    onLeave: { id: number; name: string; type: string; start_date: string; end_date: string; summary: string | null }[]
    pendingAll: number
    byType: { type: string; n: number }[]
  }
}

const QUICK = ['cuti', 'izin', 'lembur', 'koreksi_absensi', 'klaim', 'estimasi_dinas']

function greeting() {
  const h = new Date(Date.now() + 7 * 3600_000).getUTCHours()
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'
}

export function HrisHome({ me, name, isAdmin }: { me: number; name: string; isAdmin: boolean }) {
  const [s, setS] = useState<Summary | null>(null)
  const [error, setError] = useState('')
  const [newType, setNewType] = useState<string | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const load = () => api<Summary>('/api/hris/summary').then(setS).catch((e) => setError(errorMessage(e)))
  useEffect(() => { load() }, [])

  const b = s?.balance
  const pct = b && b.quota + b.adjustment > 0 ? Math.min(100, (b.used / (b.quota + b.adjustment)) * 100) : 0

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Sapaan */}
      <UICard className="hris-hero relative overflow-hidden p-5 sm:p-7">
        {/* Logo PAP transparan sebagai aksen */}
        <img src="/logo-mark.png" alt="" aria-hidden width={512} height={512}
          className="pointer-events-none absolute -right-12 -bottom-16 size-64 rotate-[8deg] opacity-[0.06] select-none sm:size-80" />
        <div className="relative grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-success" aria-hidden /> {s ? longDate(s.today) : 'Memuat…'}
            </p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-[2rem]">{greeting()}, <span className="text-primary">{name.split(' ')[0]}</span></h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">Semua urusan kepegawaian Anda — pengajuan, cuti, dan slip gaji — ada di PAP People.</p>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Ajukan cepat</p>
            <div className="flex flex-wrap gap-2">
              {QUICK.map((t) => (
                <button key={t} onClick={() => setNewType(t)}
                  className="inline-flex items-center gap-2 rounded-full border bg-card py-1 pr-3.5 pl-1 text-[13px] font-medium shadow-xs transition-all hover:-translate-y-px hover:border-primary/40 hover:shadow-sm focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none">
                  <TypeIcon type={t} size={26} className="rounded-full" />
                  {typeLabel(t).replace('Rencana Perjalanan Dinas', 'Dinas').replace('Koreksi Absensi', 'Koreksi').replace('Klaim / Reimburse', 'Klaim').replace('Izin / Sakit', 'Izin')}
                </button>
              ))}
            </div>
          </div>
        </div>
      </UICard>

      {error && <Alert tone="danger">{error}</Alert>}

      {/* Kartu pribadi */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <UICard className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Saldo cuti {b?.year ?? ''}</span>
            <span className="grid size-8 place-items-center rounded-lg bg-success/10 text-success"><Palmtree className="size-4" /></span>
          </div>
          <p className="mt-2 text-[1.7rem] font-semibold">{b ? b.remaining : '–'}<span className="ml-1 text-sm font-normal text-muted-foreground">hari tersisa</span></p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-success" style={{ width: `${100 - pct}%` }} /></div>
          <p className="mt-2 text-xs text-muted-foreground">{b ? `Terpakai ${b.used} dari ${b.quota + b.adjustment} hari` : ' '}</p>
        </UICard>
        <Link href="/hris/pengajuan" className="group">
          <UICard className="h-full p-5 transition-colors group-hover:border-primary/40">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Pengajuan saya diproses</span>
              <span className="grid size-8 place-items-center rounded-lg bg-warning/10 text-warning"><ClipboardList className="size-4" /></span>
            </div>
            <p className="mt-2 text-[1.7rem] font-semibold">{s?.myPending ?? '–'}<span className="ml-1 text-sm font-normal text-muted-foreground">menunggu</span></p>
            <p className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">Lihat pengajuan <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></p>
          </UICard>
        </Link>
        <Link href="/hris/persetujuan" className="group">
          <UICard className={cn('h-full p-5 transition-colors group-hover:border-primary/40', s && s.inbox > 0 && 'border-primary/30 bg-primary/[0.03]')}>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Perlu persetujuan Anda</span>
              <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary"><Inbox className="size-4" /></span>
            </div>
            <p className="mt-2 text-[1.7rem] font-semibold">{s?.inbox ?? '–'}<span className="ml-1 text-sm font-normal text-muted-foreground">pengajuan</span></p>
            <p className="mt-3 flex items-center gap-1 text-xs font-medium text-primary">Buka kotak persetujuan <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" /></p>
          </UICard>
        </Link>
      </div>

      {s?.org && <OrgOverview org={s.org} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card title="Pengajuan terakhir" actions={<Link href="/hris/pengajuan" className="text-sm font-medium text-primary hover:underline">Semua</Link>} flush>
          {!s ? <div className="p-5"><Skeleton rows={4} /></div> : s.recent.length === 0 ? (
            <EmptyState title="Belum ada pengajuan" description="Gunakan tombol cepat di atas untuk mengajukan cuti, izin, lembur, atau klaim." />
          ) : (
            <ul className="divide-y">
              {s.recent.map((r) => (
                <li key={r.id}>
                  <button onClick={() => setOpen(r.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/50">
                    <TypeIcon type={r.type} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{typeLabel(r.type)}</span>
                      <span className="block truncate text-xs text-muted-foreground">{r.summary || r.request_no} · {shortDate(r.start_date ?? r.created_at)}</span>
                    </span>
                    <ReqStatus status={r.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="grid grid-cols-1 content-start gap-6">
          <Card title="Pengumuman" flush>
            {!s ? <div className="p-5"><Skeleton rows={3} /></div> : s.announcements.length === 0 ? (
              <EmptyState icon={<Megaphone />} title="Belum ada pengumuman" />
            ) : (
              <ul className="divide-y">
                {s.announcements.map((a) => (
                  <li key={a.id} className="px-5 py-3.5">
                    <p className="flex items-center gap-1.5 text-sm font-medium">{a.pinned ? <Pin className="size-3.5 text-primary" /> : null}{a.title}</p>
                    <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground whitespace-pre-line">{a.body}</p>
                    <p className="mt-1.5 text-[11px] text-muted-foreground">{a.author ?? 'HR'} · {shortDate(a.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Hari libur mendatang" flush>
            {!s ? <div className="p-5"><Skeleton rows={2} /></div> : s.holidays.length === 0 ? (
              <EmptyState icon={<CalendarClock />} title="Belum ada hari libur terjadwal" />
            ) : (
              <ul className="divide-y">
                {s.holidays.map((h) => (
                  <li key={h.date} className="flex items-center gap-3 px-5 py-3">
                    <span className="grid w-11 shrink-0 rounded-lg border text-center leading-none">
                      <span className="rounded-t-lg bg-destructive/10 py-0.5 text-[10px] font-semibold text-destructive uppercase">{new Date(`${h.date}T00:00:00Z`).toLocaleDateString('id-ID', { month: 'short', timeZone: 'UTC' })}</span>
                      <span className="py-1 text-base font-semibold">{Number(h.date.slice(8))}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{h.name}</span>
                      <span className="block text-xs text-muted-foreground">{longDate(h.date).split(',')[0]}{h.cuts_leave ? ' · cuti bersama (potong cuti)' : ''}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <NewRequestDialog open={newType !== null} initialType={newType ?? undefined} isAdmin={isAdmin} onClose={() => setNewType(null)} onCreated={load} />
      <RequestDetailDialog id={open} onClose={() => setOpen(null)} onChanged={load} me={me} isAdmin={isAdmin} />
    </div>
  )
}

function OrgOverview({ org }: { org: NonNullable<Summary['org']> }) {
  const total = Number(org.headcount?.total ?? 0)
  const maxType = Math.max(1, ...org.byType.map((t) => Number(t.n)))
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Card title="Komposisi pegawai" description={`${total} pegawai aktif`}>
        <div className="grid gap-4">
          <div className="flex items-center gap-4">
            <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><Users className="size-5" /></span>
            <div className="grid flex-1 grid-cols-2 gap-3 text-sm">
              <div><p className="text-xs text-muted-foreground">Laki-laki</p><p className="text-lg font-semibold">{Number(org.headcount?.l ?? 0)}</p></div>
              <div><p className="text-xs text-muted-foreground">Perempuan</p><p className="text-lg font-semibold">{Number(org.headcount?.p ?? 0)}</p></div>
            </div>
          </div>
          <ul className="grid gap-2.5">
            {org.byStatus.map((s) => (
              <li key={s.name} className="grid gap-1">
                <div className="flex justify-between text-[13px]"><span>{s.name}</span><span className="font-medium">{s.n}</span></div>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(Number(s.n) / Math.max(1, total)) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
        </div>
      </Card>

      <Card title="Tidak di kantor hari ini" description={`${org.onLeave.length} pegawai cuti/izin/dinas`} flush>
        {org.onLeave.length === 0 ? <EmptyState icon={<Palmtree />} title="Semua pegawai bertugas" /> : (
          <ul className="divide-y">
            {org.onLeave.map((r) => (
              <li key={r.id} className="flex items-center gap-3 px-5 py-2.5">
                <Avatar name={r.name} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{typeLabel(r.type)} · s.d. {shortDate(r.end_date)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Perlu perhatian" flush>
        <ul className="divide-y">
          <li className="flex items-center gap-3 px-5 py-3">
            <span className="grid size-8 place-items-center rounded-lg bg-warning/10 text-warning"><BellRing className="size-4" /></span>
            <span className="flex-1 text-sm">Pengajuan menunggu (semua)</span>
            <Link href="/hris/transaksi" className="text-sm font-semibold text-primary">{org.pendingAll}</Link>
          </li>
          {org.contracts.map((c) => (
            <li key={`c${c.id}`} className="flex items-center gap-3 px-5 py-3">
              <span className="grid size-8 place-items-center rounded-lg bg-destructive/10 text-destructive"><CalendarClock className="size-4" /></span>
              <Link href={`/hris/pegawai/${c.id}`} className="min-w-0 flex-1 truncate text-sm hover:underline">Kontrak {c.name} berakhir</Link>
              <span className="text-xs text-muted-foreground">{shortDate(c.contract_end)}</span>
            </li>
          ))}
          {org.birthdays.map((c) => (
            <li key={`b${c.id}`} className="flex items-center gap-3 px-5 py-3">
              <span className="grid size-8 place-items-center rounded-lg bg-info/10 text-info"><Cake className="size-4" /></span>
              <span className="min-w-0 flex-1 truncate text-sm">Ulang tahun {c.name}</span>
              <span className="text-xs text-muted-foreground">{shortDate(c.birth_date).replace(/ \d{4}$/, '')}</span>
            </li>
          ))}
          {org.byType.length > 0 && (
            <li className="px-5 py-3.5">
              <p className="mb-2 text-xs text-muted-foreground">Volume pengajuan 30 hari</p>
              <ul className="grid gap-1.5">
                {org.byType.slice(0, 5).map((t) => (
                  <li key={t.type} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-[13px]">
                    <span className="truncate">{typeLabel(t.type)}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-chart-3" style={{ width: `${(Number(t.n) / maxType) * 100}%` }} /></span>
                    <span className="text-right font-medium">{t.n}</span>
                  </li>
                ))}
              </ul>
            </li>
          )}
        </ul>
      </Card>
    </div>
  )
}
