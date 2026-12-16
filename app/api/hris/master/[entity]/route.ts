import { ApiError, audit, ok, parseBody, route } from '@/lib/server/api'
import { execute, query } from '@/lib/server/db'
import { canMenu, type CurrentUser } from '@/lib/server/auth'
import { MASTER } from '@/lib/server/hris/master'

type P = { entity: string }

function entityOf(name: string, user: CurrentUser, read = false) {
  const e = Object.hasOwn(MASTER, name) ? MASTER[name] : undefined
  if (!e) throw new ApiError(404, 'Data tidak ditemukan.')
  if (!canMenu(user, e.menu) && !(read && e.readMenus?.some((m) => canMenu(user, m)))) throw new ApiError(403, 'Anda tidak memiliki akses.')
  return e
}

export const GET = route<P>('any', async ({ req, user, params }) => {
  const e = entityOf(params.entity, user, true)
  const where: string[] = []
  const vals: (string | number)[] = []
  for (const [param, col] of Object.entries(e.filters ?? {})) {
    const v = req.nextUrl.searchParams.get(param)
    if (v) { where.push(`${col} = ?`); vals.push(v) }
  }
  const rows = await query(`${e.list}${where.length ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY ${e.order} LIMIT 2000`, vals)
  return ok(rows)
})

export const POST = route<P>('any', async ({ req, user, ip, params }) => {
  const e = entityOf(params.entity, user)
  const data = await parseBody(req, e.schema)
  if (e.ownerColumn) data[e.ownerColumn] = user.id
  const cols = Object.keys(data)
  const r = await execute(
    `INSERT INTO ${e.table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
    cols.map((c) => data[c] as string | number | null),
  )
  await audit(user.id, `hris_${params.entity}_create`, e.table, r.insertId, data, ip)
  return ok({ id: r.insertId }, { status: 201 })
})
