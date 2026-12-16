import { ok, route } from '@/lib/server/api'
import { query } from '@/lib/server/db'

/** Isi tempat sampah (khusus admin). Isi data tidak dikirim — hanya ringkasan. */
export const GET = route(['admin'], async () => {
  const rows = await query(`SELECT t.id, t.entity_table, t.entity_id, t.kind, t.label, t.row_count, t.deleted_at, u.name AS deleted_by_name
    FROM trash_bin t LEFT JOIN users u ON u.id = t.deleted_by ORDER BY t.deleted_at DESC LIMIT 2000`)
  return ok(rows)
})
