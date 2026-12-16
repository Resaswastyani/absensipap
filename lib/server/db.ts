import 'server-only'
import mysql, { type Pool, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise'

declare global {
  // eslint-disable-next-line no-var
  var __papPool: Pool | undefined
}

function createPool() {
  return mysql.createPool({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionLimit: 10,
    waitForConnections: true,
    dateStrings: true,
    decimalNumbers: true,
    timezone: '+07:00',
    charset: 'utf8mb4',
    // Satu perintah per panggilan: "...; DROP TABLE ..." tidak akan pernah dijalankan.
    multipleStatements: false,
  })
}

export const pool: Pool = globalThis.__papPool ?? createPool()
if (process.env.NODE_ENV !== 'production') globalThis.__papPool = pool

type Param = string | number | boolean | null | Date

/**
 * Lapis kedua anti SQL injection. Nilai dari pengguna wajib dikirim lewat placeholder `?`
 * (prepared statement); teks SQL hanya boleh berisi konstanta dari kode. Query ditolak bila
 * jumlah placeholder tidak cocok dengan jumlah nilai, atau bila di luar literal ada titik koma
 * di tengah / komentar SQL — tanda khas teks pengguna yang tersisip langsung ke query.
 */
export function guardSql(sql: string, params: readonly unknown[]) {
  const bare = sql.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`/g, "''")
  if (/;\s*\S|--\s|\/\*|#/.test(bare)) throw new Error('Query ditolak: pola SQL tidak aman.')
  const holes = (bare.match(/\?/g) ?? []).length
  if (holes !== params.length) throw new Error(`Query ditolak: ${holes} placeholder untuk ${params.length} nilai.`)
}

export async function query<T = RowDataPacket>(sql: string, params: Param[] = []): Promise<T[]> {
  guardSql(sql, params)
  const [rows] = await pool.execute<RowDataPacket[]>(sql, params)
  return rows as T[]
}

export async function queryOne<T = RowDataPacket>(sql: string, params: Param[] = []): Promise<T | null> {
  const rows = await query<T>(sql, params)
  return rows[0] ?? null
}

export async function execute(sql: string, params: Param[] = []): Promise<ResultSetHeader> {
  guardSql(sql, params)
  const [result] = await pool.execute<ResultSetHeader>(sql, params)
  return result
}
