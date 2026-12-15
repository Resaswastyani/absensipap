'use client'

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api } from '@/lib/client'

export type Opt = { id: number; name: string; code?: string | null; parent_id?: number | null }
export type Meta = {
  lookups: Record<string, Opt[]>
  branches: Opt[]
  departments: Opt[]
  shifts: (Opt & { start_time: string; end_time: string; is_default: number })[]
  employees: (Opt & { nik: string; position: string | null; department: string | null })[]
  assets: (Opt & { holder_id: number | null })[]
  locations: Opt[]
  menus: string[]
}

const EMPTY: Meta = { lookups: {}, branches: [], departments: [], shifts: [], employees: [], assets: [], locations: [], menus: [] }
const Ctx = createContext<{ meta: Meta; ready: boolean; reload: () => void }>({ meta: EMPTY, ready: false, reload: () => {} })

export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState<Meta>(EMPTY)
  const [ready, setReady] = useState(false)
  const reload = useCallback(() => {
    api<Meta>('/api/hris/meta').then((m) => { setMeta(m); setReady(true) }).catch(() => setReady(true))
  }, [])
  useEffect(() => { reload() }, [reload])
  return <Ctx.Provider value={{ meta, ready, reload }}>{children}</Ctx.Provider>
}

export const useMeta = () => useContext(Ctx)

/** Opsi untuk sumber data form: 'lookup:jabatan', 'branches', 'employees', dll. */
export function optionsFor(meta: Meta, source: string): Opt[] {
  if (source.startsWith('lookup:')) return meta.lookups[source.slice(7)] ?? []
  switch (source) {
    case 'branch': case 'branches': return meta.branches.map((b) => ({ ...b, name: b.code ? `${b.code} · ${b.name}` : b.name }))
    case 'department': case 'departments': return meta.departments
    case 'shift': case 'shifts': return meta.shifts.map((s) => ({ ...s, name: `${s.name} (${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)})` }))
    case 'employee': case 'employees': return meta.employees
    case 'asset': case 'assets': return meta.assets.map((a) => ({ ...a, name: `${a.code} · ${a.name}` }))
    case 'locations': return meta.locations
    default: return []
  }
}
