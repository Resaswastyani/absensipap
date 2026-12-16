import 'server-only'
import { query } from './db'

let cache: { at: number; address: string | null } | null = null

/** Alamat kantor pusat untuk kop dokumen (dari Master Kantor), disimpan 10 menit. */
export async function companyAddress(): Promise<string | null> {
  if (cache && Date.now() - cache.at < 600_000) return cache.address
  const [row] = await query<{ address: string | null }>(
    `SELECT address FROM hr_branches WHERE address <> '' ORDER BY name LIKE '%PANDAWA%' DESC, id LIMIT 1`,
  )
  cache = { at: Date.now(), address: row?.address?.trim() || null }
  return cache.address
}
