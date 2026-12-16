import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { z, type ZodType } from 'zod'
import { canAttend, canMenu, getCurrentUser, type CurrentUser } from './auth'
import type { HrMenu } from '../hris/menus'
import { execute } from './db'
import type { Role } from '../session-token'
import { contextFrom, currentRequest, requestContext } from './request-context'

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, { ...init, headers: { 'Cache-Control': 'no-store', ...init?.headers } })
}

export function fail(status: number, message: string) {
  return NextResponse.json({ ok: false, error: message }, { status, headers: { 'Cache-Control': 'no-store' } })
}

export function clientIp(req: NextRequest) {
  return (req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? 'unknown').trim().slice(0, 64)
}

/** Proteksi CSRF: permintaan yang mengubah data wajib berasal dari origin yang sama. */
function assertSameOrigin(req: NextRequest) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return
  // Anti-CSRF berlapis untuk semua aksi yang mengubah data:
  // 1) Fetch Metadata: browser modern menandai permintaan dari situs lain — langsung tolak.
  const site = req.headers.get('sec-fetch-site')
  if (site && site !== 'same-origin') throw new ApiError(403, 'Permintaan ditolak.')
  // 2) Origin harus sama dengan host aplikasi.
  // 3) Header khusus X-Requested-With: form/tautan dari situs lain tidak dapat mengirimnya.
  // Ditambah cookie sesi HttpOnly + SameSite=Lax.
  const origin = req.headers.get('origin')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  if (!origin || !host) throw new ApiError(403, 'Permintaan ditolak.')
  try {
    if (new URL(origin).host !== host) throw new ApiError(403, 'Permintaan ditolak.')
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(403, 'Permintaan ditolak.')
  }
  if (req.headers.get('x-requested-with') !== 'fetch') throw new ApiError(403, 'Permintaan ditolak.')
}

export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw new ApiError(400, 'Format data tidak valid.')
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new ApiError(422, issue?.message ?? 'Data tidak valid.')
  }
  return result.data
}

type Ctx<P> = { req: NextRequest; user: CurrentUser; params: P; ip: string }
type Handler<P> = (ctx: Ctx<P>) => Promise<Response>

/** Bungkus route handler: cek origin, sesi, peran, dan tangani error secara seragam. */
// 'attendee' = karyawan, atau admin yang juga ditandai sebagai karyawan (bisa absen).
// { menu } = admin atau pegawai yang role HRIS-nya memuat menu tersebut.
export function route<P = Record<string, string>>(roles: Role[] | 'any' | 'attendee' | { menu: HrMenu }, handler: Handler<P>) {
  return async (req: NextRequest, context: { params: Promise<P> }) => requestContext.run(contextFrom(req.method, req.nextUrl.pathname, req.headers), async () => {
    try {
      assertSameOrigin(req)
      const user = await getCurrentUser()
      if (!user) return fail(401, 'Sesi berakhir. Silakan login kembali.')
      if (roles === 'attendee') {
        if (!canAttend(user)) return fail(403, 'Akun Anda tidak terdaftar untuk absensi.')
      } else if (typeof roles === 'object' && !Array.isArray(roles)) {
        if (!canMenu(user, roles.menu)) return fail(403, 'Anda tidak memiliki akses.')
      } else if (roles !== 'any' && !roles.includes(user.role)) return fail(403, 'Anda tidak memiliki akses.')
      const params = (await context?.params) ?? ({} as P)
      const ip = clientIp(req)
      const res = await handler({ req, user, params, ip })
      await autoAudit(req, user.id, res.status, ip)
      return res
    } catch (error) {
      return handleError(error)
    }
  })
}

/**
 * Log otomatis untuk SEMUA aksi yang mengubah data (POST/PUT/PATCH/DELETE) dan ekspor/unduhan,
 * bila handler belum mencatat audit yang lebih spesifik. Hanya jalur & ID yang dicatat — bukan isi data.
 */
async function autoAudit(req: NextRequest, userId: number, status: number, ip: string) {
  const ctx = currentRequest()
  if (!ctx || ctx.audited || status >= 400) return
  const fmt = req.nextUrl.searchParams.get('format')
  const isExport = req.method === 'GET' && (fmt === 'xlsx' || fmt === 'csv' || /\/(xlsx|csv|export)$/.test(ctx.path))
  if (req.method === 'GET' && !isExport) return
  const segs = ctx.path.replace(/^\/api\//, '').split('/').filter(Boolean)
  const idSeg = segs.find((x) => /^\d+$/.test(x))
  const resource = segs.filter((x) => !/^\d+$/.test(x)).join('/').slice(0, 40)
  const extra: Record<string, string> = {}
  if (isExport) { const t = req.nextUrl.searchParams.get('type'); if (t) extra.type = t; if (fmt) extra.format = fmt }
  await audit(userId, isExport ? 'export' : `api_${req.method.toLowerCase()}`, resource, idSeg ? Number(idSeg) : null, Object.keys(extra).length ? extra : null, ip)
}

export function publicRoute(handler: (req: NextRequest) => Promise<Response>) {
  return async (req: NextRequest) => requestContext.run(contextFrom(req.method, req.nextUrl.pathname, req.headers), async () => {
    try {
      assertSameOrigin(req)
      return await handler(req)
    } catch (error) {
      return handleError(error)
    }
  })
}

function handleError(error: unknown) {
  if (error instanceof ApiError) return fail(error.status, error.message)
  const code = (error as { code?: string })?.code
  if (code === 'ER_DUP_ENTRY') return fail(409, 'Data sudah terdaftar.')
  console.error('[api]', error)
  return fail(500, 'Terjadi kesalahan pada server.')
}

export async function audit(userId: number | null, action: string, entity: string | null, entityId: number | null, detail: unknown, ip: string) {
  const ctx = currentRequest()
  if (ctx) ctx.audited = true
  try {
    await execute(`INSERT INTO audit_logs (user_id, action, entity, entity_id, detail, ip, method, path, user_agent, device_type, device, os, browser)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      userId, action.slice(0, 60), entity?.slice(0, 40) ?? null, entityId, detail == null ? null : JSON.stringify(detail).slice(0, 4000), ip,
      ctx?.method ?? null, ctx?.path.slice(0, 200) ?? null, ctx?.userAgent || null,
      ctx?.device.type ?? null, ctx?.device.device ?? null, ctx?.device.os ?? null, ctx?.device.browser ?? null,
    ])
  } catch (error) {
    console.error('[audit]', error)
  }
}

export const idParam = z.coerce.number().int().positive()
export function parseId(value: string) {
  const r = idParam.safeParse(value)
  if (!r.success) throw new ApiError(400, 'ID tidak valid.')
  return r.data
}
