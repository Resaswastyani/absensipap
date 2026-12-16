import 'server-only'
import type { PoolConnection, RowDataPacket } from 'mysql2/promise'
import { ApiError } from './api'
import { pool } from './db'

/**
 * Soft delete berbasis "tempat sampah":
 * sebelum baris dihapus, baris itu beserta seluruh data turunannya (FK ON DELETE CASCADE, rekursif)
 * dan referensi yang akan di-NULL-kan (ON DELETE SET NULL / referensi logis) disalin ke tabel trash_bin.
 * Pemulihan memasukkan kembali semuanya dalam satu transaksi.
 */

type Fk = { t: string; c: string; rt: string; rc: string; rule: string }
type Group = { table: string; rows: Record<string, unknown>[] }
type NullRef = { table: string; column: string; pk: string[]; items: { key: unknown[]; value: unknown }[] }
export type TrashData = { v: 1; groups: Group[]; nulls: NullRef[] }

let schemaCache: { fks: Fk[]; pks: Map<string, string[]>; at: number } | null = null
async function schema(conn: PoolConnection) {
  if (schemaCache && Date.now() - schemaCache.at < 10 * 60_000) return schemaCache
  const [fks] = await conn.query<RowDataPacket[]>(
    `SELECT k.TABLE_NAME t, k.COLUMN_NAME c, k.REFERENCED_TABLE_NAME rt, k.REFERENCED_COLUMN_NAME rc, r.DELETE_RULE rule
       FROM information_schema.KEY_COLUMN_USAGE k
       JOIN information_schema.REFERENTIAL_CONSTRAINTS r
         ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME AND r.TABLE_NAME = k.TABLE_NAME
      WHERE k.CONSTRAINT_SCHEMA = DATABASE() AND k.REFERENCED_TABLE_NAME IS NOT NULL`)
  const [pkRows] = await conn.query<RowDataPacket[]>(
    `SELECT TABLE_NAME t, COLUMN_NAME c FROM information_schema.KEY_COLUMN_USAGE
      WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'PRIMARY' ORDER BY TABLE_NAME, ORDINAL_POSITION`)
  const pks = new Map<string, string[]>()
  for (const r of pkRows) pks.set(r.t, [...(pks.get(r.t) ?? []), r.c])
  schemaCache = { fks: fks as Fk[], pks, at: Date.now() }
  return schemaCache
}

const ident = (s: string) => { if (!/^[a-zA-Z0-9_]+$/.test(s)) throw new Error(`Nama tidak valid: ${s}`); return `\`${s}\`` }
const chunk = <T,>(a: T[], n = 500) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

/** Kumpulkan baris + turunan CASCADE (rekursif) + referensi SET NULL. */
async function collect(conn: PoolConnection, table: string, column: string, values: unknown[], out: TrashData, seen: Set<string>) {
  const { fks, pks } = await schema(conn)
  const rows: Record<string, unknown>[] = []
  for (const part of chunk(values)) {
    const [r] = await conn.query<RowDataPacket[]>(`SELECT * FROM ${ident(table)} WHERE ${ident(column)} IN (?)`, [part])
    rows.push(...(r as Record<string, unknown>[]))
  }
  const pk = pks.get(table) ?? []
  const fresh = rows.filter((r) => { const k = `${table}|${pk.map((c) => r[c]).join(',')}`; if (seen.has(k)) return false; seen.add(k); return true })
  if (!fresh.length) return
  out.groups.push({ table, rows: fresh })
  for (const fk of fks.filter((f) => f.rt === table)) {
    const parentVals = [...new Set(fresh.map((r) => r[fk.rc]).filter((v) => v != null))]
    if (!parentVals.length) continue
    if (fk.rule === 'CASCADE') await collect(conn, fk.t, fk.c, parentVals, out, seen)
    else if (fk.rule === 'SET NULL') await collectNulls(conn, fk.t, fk.c, parentVals, out)
  }
}

async function collectNulls(conn: PoolConnection, table: string, column: string, values: unknown[], out: TrashData) {
  const { pks } = await schema(conn)
  const pk = pks.get(table)
  if (!pk?.length) return
  const items: NullRef['items'] = []
  for (const part of chunk(values)) {
    const [r] = await conn.query<RowDataPacket[]>(`SELECT ${pk.map(ident).join(', ')}, ${ident(column)} AS __v FROM ${ident(table)} WHERE ${ident(column)} IN (?)`, [part])
    for (const x of r) items.push({ key: pk.map((c) => x[c]), value: x.__v })
  }
  if (items.length) out.nulls.push({ table, column, pk, items })
}

/** Nilai aman untuk JSON (Buffer → base64, Date → string). */
function pack(v: unknown): unknown {
  if (Buffer.isBuffer(v)) return { $b64: v.toString('base64') }
  if (v instanceof Date) return v.toISOString().slice(0, 19).replace('T', ' ')
  return v
}
function unpack(v: unknown): unknown {
  if (v && typeof v === 'object' && '$b64' in (v as object)) return Buffer.from(String((v as { $b64: string }).$b64), 'base64')
  if (v && typeof v === 'object') return JSON.stringify(v) // kolom JSON yang terbaca sebagai objek
  return v
}

/**
 * Pindahkan satu baris ke tempat sampah lalu hapus.
 * `alsoNull`: referensi logis (tanpa FK) yang ikut dikosongkan, mis. users.hr_role_id saat role dihapus.
 * `where`: syarat tambahan (mis. status = 'draft'). Mengembalikan false bila baris tidak ditemukan.
 */
export async function softDelete(opts: {
  table: string; id: number; kind: string; label?: string | null; userId: number
  alsoNull?: { table: string; column: string }[]; where?: string
}): Promise<boolean> {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [found] = await conn.query<RowDataPacket[]>(`SELECT * FROM ${ident(opts.table)} WHERE id = ?${opts.where ? ` AND ${opts.where}` : ''} FOR UPDATE`, [opts.id])
    if (!found.length) { await conn.rollback(); return false }
    const data: TrashData = { v: 1, groups: [], nulls: [] }
    await collect(conn, opts.table, 'id', [opts.id], data, new Set())
    for (const ref of opts.alsoNull ?? []) await collectNulls(conn, ref.table, ref.column, [opts.id], data)
    const label = opts.label ?? labelOf(found[0] as Record<string, unknown>)
    const count = data.groups.reduce((t, g) => t + g.rows.length, 0)
    const json = JSON.stringify({ ...data, groups: data.groups.map((g) => ({ table: g.table, rows: g.rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, pack(v)]))) })) })
    await conn.query('INSERT INTO trash_bin (entity_table, entity_id, kind, label, data, row_count, deleted_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [opts.table, opts.id, opts.kind, label?.slice(0, 200) ?? null, json, count, opts.userId])
    for (const ref of opts.alsoNull ?? []) await conn.query(`UPDATE ${ident(ref.table)} SET ${ident(ref.column)} = NULL WHERE ${ident(ref.column)} = ?`, [opts.id])
    await conn.query(`DELETE FROM ${ident(opts.table)} WHERE id = ?`, [opts.id])
    await conn.commit()
    return true
  } catch (e) {
    await conn.rollback().catch(() => {})
    if ((e as { code?: string }).code === 'ER_ROW_IS_REFERENCED_2') throw new ApiError(409, 'Data masih dipakai oleh data lain, nonaktifkan saja.')
    throw e
  } finally {
    conn.release()
  }
}

/** Kembalikan isi tempat sampah. */
export async function restoreTrash(trashId: number): Promise<{ table: string; id: number }> {
  const conn = await pool.getConnection()
  try {
    await conn.beginTransaction()
    const [t] = await conn.query<RowDataPacket[]>('SELECT entity_table, entity_id, data FROM trash_bin WHERE id = ? FOR UPDATE', [trashId])
    if (!t.length) throw new ApiError(404, 'Data di tempat sampah tidak ditemukan.')
    const data = JSON.parse(String(t[0].data)) as TrashData
    await conn.query('SET FOREIGN_KEY_CHECKS = 0')
    try {
      for (const g of data.groups) {
        if (!g.rows.length) continue
        const cols = Object.keys(g.rows[0])
        for (const part of chunk(g.rows, 200)) {
          await conn.query(`INSERT INTO ${ident(g.table)} (${cols.map(ident).join(', ')}) VALUES ?`, [part.map((r) => cols.map((c) => unpack(r[c])))])
        }
      }
      for (const n of data.nulls) {
        for (const it of n.items) {
          await conn.query(`UPDATE ${ident(n.table)} SET ${ident(n.column)} = ? WHERE ${n.pk.map((c) => `${ident(c)} = ?`).join(' AND ')} AND ${ident(n.column)} IS NULL`, [it.value, ...it.key])
        }
      }
    } finally {
      await conn.query('SET FOREIGN_KEY_CHECKS = 1')
    }
    await conn.query('DELETE FROM trash_bin WHERE id = ?', [trashId])
    await conn.commit()
    return { table: String(t[0].entity_table), id: Number(t[0].entity_id) }
  } catch (e) {
    await conn.rollback().catch(() => {})
    if ((e as { code?: string }).code === 'ER_DUP_ENTRY') throw new ApiError(409, 'Tidak dapat dipulihkan: sudah ada data lain dengan kode/NIK/nama yang sama. Ubah data itu dulu, lalu coba lagi.')
    throw e
  } finally {
    conn.release()
  }
}

export function labelOf(r: Record<string, unknown>): string | null {
  for (const k of ['name', 'title', 'nama', 'label', 'code', 'request_no', 'period']) if (r[k] != null && r[k] !== '') return String(r[k])
  return null
}
