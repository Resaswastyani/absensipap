import 'server-only'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateRawSync } from 'node:zlib'

/**
 * Penulis .xlsx minimal tanpa dependensi: beberapa sheet, angka tetap angka, format Rupiah,
 * gaya judul/kop, sel gabungan, baris judul dibekukan, dan pengaturan cetak.
 */

/** Indeks gaya (lihat STYLES). */
export const S = {
  text: 0, head: 1, number: 2, money: 3, date: 4, title: 5,
  bold: 6, boldMoney: 7, section: 8, thpLabel: 9, thpMoney: 10, muted: 11, plain: 12, badge: 13, sectionRight: 14, label: 15, titleIndent: 16, mutedIndent: 17,
  headCenter: 18, reportTitle: 19, footnote: 20,
  // Isi tabel laporan: [teks, angka, rupiah, tanggal] polos, selang-seling, dan baris total
  rText: 21, rNumber: 22, rMoney: 23, rDate: 24, zText: 25, zNumber: 26, zMoney: 27, zDate: 28, totText: 29, totNumber: 30, totMoney: 31,
  // Kop rata tengah + garis pemisah
  titleCenter: 32, mutedCenter: 33, reportTitleCenter: 34, rule: 35,
} as const
export type Cell = { v: string | number | null; s?: number } | null
export type Sheet = {
  name: string
  widths: number[]
  rows: Cell[][]
  merges?: string[]
  freezeRow?: number
  autoFilter?: string
  print?: boolean
  /** Orientasi cetak mendatar (tabel lebar). */
  landscape?: boolean
  /** Baris judul kolom yang diulang di setiap halaman cetak (1-based), mis. 7. */
  printTitleRow?: number
  /** Tinggi baris bawaan (pt). */
  rowHeight?: number
  /** Tinggi baris khusus (pt), indeks baris 0-based. */
  heights?: Record<number, number>
  /** Gambar PNG di atas sheet; posisi dari sel (col,row 0-based) + geser piksel. alpha 0–100 (100 = penuh). */
  images?: { png: Buffer; col: number; row: number; dx?: number; dy?: number; w: number; h: number; alpha?: number }[]
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;Rp&quot;\\ #,##0;[Red]\\-&quot;Rp&quot;\\ #,##0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>
<fonts count="9">
<font><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
<font><b/><sz val="14"/><color rgb="FF0D2231"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><name val="Calibri"/></font>
<font><b/><sz val="13"/><color rgb="FF0A85B8"/><name val="Calibri"/></font>
<font><sz val="9"/><color rgb="FF64707D"/><name val="Calibri"/></font>
<font><b/><sz val="9"/><color rgb="FF64707D"/><name val="Calibri"/></font>
<font><b/><sz val="11"/><color rgb="FF0D2231"/><name val="Calibri"/></font>
<font><i/><sz val="9"/><color rgb="FF8A96A3"/><name val="Calibri"/></font>
</fonts>
<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF0D2231"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE6F3FA"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF5F7FA"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFE3EEF5"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="5"><border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FFD9DEE5"/></bottom><diagonal/></border>
<border><left/><right/><top style="thin"><color rgb="FF0D2231"/></top><bottom/><diagonal/></border>
<border><left/><right/><top style="thin"><color rgb="FF0D2231"/></top><bottom style="double"><color rgb="FF0D2231"/></bottom><diagonal/></border>
<border><left/><right/><top/><bottom style="medium"><color rgb="FF0A85B8"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="36">
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="2" xfId="0" applyFont="1" applyBorder="1"/>
<xf numFmtId="164" fontId="3" fillId="0" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="0" fontId="3" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="164" fontId="4" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="6" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="bottom" indent="6"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" indent="6"/></xf>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="8" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" indent="1" vertical="center"/></xf>
<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" indent="1" vertical="center"/></xf>
<xf numFmtId="3" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center"/></xf>
<xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center"/></xf>
<xf numFmtId="165" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="7" fillId="5" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" indent="1" vertical="center"/></xf>
<xf numFmtId="3" fontId="7" fillId="5" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center"/></xf>
<xf numFmtId="164" fontId="7" fillId="5" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" indent="1" vertical="center"/></xf>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="5" fillId="0" borderId="0" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="4" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
</cellXfs></styleSheet>`

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '') // karakter kontrol tidak valid di XML

export const colName = (i: number) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s }

/** Tanggal 'YYYY-MM-DD' → nomor seri Excel. */
export function excelDate(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  if (!m) return null
  return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000
}

function sheetXml(sh: Sheet) {
  const rows = sh.rows.map((r, ri) => {
    const cells = r.map((c, ci) => {
      if (!c) return ''
      const ref = `${colName(ci)}${ri + 1}`
      const s = c.s ?? S.text
      if (c.v == null || c.v === '') return `<c r="${ref}" s="${s}"/>`
      if (typeof c.v === 'number') return `<c r="${ref}" s="${s}"><v>${c.v}</v></c>`
      return `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(c.v)}</t></is></c>`
    }).join('')
    const ht = sh.heights?.[ri]
    return `<row r="${ri + 1}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${cells}</row>`
  }).join('\n')
  const pane = sh.freezeRow ? `<pane ySplit="${sh.freezeRow}" topLeftCell="A${sh.freezeRow + 1}" activePane="bottomLeft" state="frozen"/>` : ''
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
${sh.print ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ''}
<sheetViews><sheetView workbookViewId="0"${sh.print ? ' showGridLines="0"' : ''}>${pane}</sheetView></sheetViews>
${sh.rowHeight ? `<sheetFormatPr defaultRowHeight="${sh.rowHeight}" customHeight="1"/>` : ''}
<cols>${sh.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>
${rows}
</sheetData>
${sh.autoFilter ? `<autoFilter ref="${sh.autoFilter}"/>` : ''}
${sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}
${sh.print ? `<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.7" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${sh.landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;L&amp;8PT Pandawa Amerta Packindo · ${esc(sh.name)}&amp;R&amp;8Halaman &amp;P dari &amp;N</oddFooter></headerFooter>` : ''}
<ignoredErrors><ignoredError sqref="A1:${colName(Math.max(sh.widths.length, 1) - 1)}${Math.max(sh.rows.length, 1)}" numberStoredAsText="1"/></ignoredErrors>
${sh.images?.length ? '<drawing r:id="rId1"/>' : ''}
</worksheet>`
}

const EMU = 9525 // per piksel
/** Posisi piksel → sel + offset (lebar kolom ≈ w×7+5 px, tinggi baris default 20 px). */
function anchorAt(sh: Sheet, col: number, row: number, dx: number, dy: number) {
  const colPx = (i: number) => Math.round((sh.widths[i] ?? 8.43) * 7 + 5)
  const rowPx = (i: number) => Math.round((sh.heights?.[i] ?? 15) * 4 / 3)
  while (dx >= colPx(col)) { dx -= colPx(col); col++ }
  while (dy >= rowPx(row)) { dy -= rowPx(row); row++ }
  return { col, row, dx, dy }
}
function drawingXml(sh: Sheet) {
  const pics = (sh.images ?? []).map((im, i) => {
    const a = anchorAt(sh, im.col, im.row, im.dx ?? 0, im.dy ?? 0)
    const cx = im.w * EMU, cy = im.h * EMU
    const alpha = im.alpha != null && im.alpha < 100 ? `<a:alphaModFix amt="${Math.round(im.alpha * 1000)}"/>` : ''
    return `<xdr:oneCellAnchor editAs="oneCell"><xdr:from><xdr:col>${a.col}</xdr:col><xdr:colOff>${a.dx * EMU}</xdr:colOff><xdr:row>${a.row}</xdr:row><xdr:rowOff>${a.dy * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 2}" name="Logo ${i + 1}" descr="Logo PT Pandawa Amerta Packindo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${i + 1}">${alpha}</a:blip><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`
  }).join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${pics}</xdr:wsDr>`
}

/** Nama sheet unik & valid (maks 31 karakter, tanpa karakter terlarang). */
function sheetNames(names: string[]) {
  const used = new Set<string>()
  return names.map((n) => {
    const base = n.replace(/[\\/?*[\]:']/g, ' ').trim().slice(0, 31) || 'Sheet'
    let name = base; let i = 2
    while (used.has(name.toLowerCase())) { const suf = ` (${i++})`; name = base.slice(0, 31 - suf.length) + suf }
    used.add(name.toLowerCase())
    return name
  })
}

export function buildWorkbook(sheets: Sheet[]): Buffer {
  const names = sheetNames(sheets.map((s) => s.name))
  const abs = (ref: string) => ref.replace(/([A-Z]+)(\d+)/g, (_, c: string, r: string) => `$${c}$${r}`)
  const filterNames = sheets.map((s, i) => (s.autoFilter
    ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(names[i])}'!${abs(s.autoFilter)}</definedName>` : '')
    + (s.printTitleRow ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(names[i])}'!$${s.printTitleRow}:$${s.printTitleRow}</definedName>` : '')).join('')
  // Gambar: satu file media per Buffer unik, satu drawing per sheet yang bergambar
  const media = new Map<Buffer, string>()
  for (const sh of sheets) for (const im of sh.images ?? []) if (!media.has(im.png)) media.set(im.png, `image${media.size + 1}.png`)
  const drawn = sheets.map((sh, i) => (sh.images?.length ? i : -1)).filter((i) => i >= 0)
  const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const extra: [string, string][] = drawn.flatMap((si, di) => [
    [`xl/worksheets/_rels/sheet${si + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing${di + 1}.xml"/></Relationships>`],
    [`xl/drawings/drawing${di + 1}.xml`, drawingXml(sheets[si])],
    [`xl/drawings/_rels/drawing${di + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets[si].images!.map((im, k) => `<Relationship Id="rId${k + 1}" Type="${REL}/image" Target="../media/${media.get(im.png)}"/>`).join('')}</Relationships>`],
  ] as [string, string][])
  const files: [string, string][] = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${media.size ? '<Default Extension="png" ContentType="image/png"/>' : ''}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${drawn.map((_, di) => `<Override PartName="/xl/drawings/drawing${di + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${filterNames ? `<definedNames>${filterNames}</definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)] as [string, string]),
    ...extra,
  ]
  return zip([...files.map(([n, s]) => [n, Buffer.from(s, 'utf8')] as [string, Buffer]), ...[...media].map(([b, n]) => [`xl/media/${n}`, b] as [string, Buffer])])
}

/* ---------- Logo perusahaan ---------- */
let LOGO: Buffer | null | undefined
/** Logo PAP (dibaca sekali). Null bila berkas tidak ada — dokumen tetap dibuat tanpa logo. */
export function logoPng(): Buffer | null {
  if (LOGO === undefined) { try { LOGO = readFileSync(join(process.cwd(), 'public', 'logo-mark.png')) } catch { LOGO = null } }
  return LOGO
}

export const COMPANY = 'PT Pandawa Amerta Packindo'
export const TAGLINE = 'Flexible Plastic Packaging Manufacture'

/**
 * Logo transparan di tengah area tabel (dari judul kolom sampai catatan kaki).
 * Ukuran mengikuti lebar tabel agar proporsional di laporan sempit maupun lebar.
 */
function watermark(png: Buffer, widths: number[], fromRow: number, rowCount: number) {
  const tableW = widths.reduce((t, w) => t + Math.round(w * 7 + 5), 0)
  const areaH = Math.max(0, rowCount - fromRow) * 24 // ±24 px per baris (18 pt)
  const size = Math.round(Math.max(140, Math.min(320, tableW * 0.4, Math.max(areaH, 200) * 0.9)))
  return { png, col: 0, row: fromRow, dx: Math.max(0, Math.round((tableW - size) / 2)), dy: Math.max(0, Math.round((areaH - size) / 2)), w: size, h: size, alpha: 12 }
}

/* ---------- Tabel laporan (satu sheet) ---------- */
export type XlsxCol = { label: string; kind?: 'number' | 'money' | 'date' | 'text'; width?: number; total?: boolean }

const STYLE_OF = {
  plain: { text: S.rText, number: S.rNumber, money: S.rMoney, date: S.rDate },
  zebra: { text: S.zText, number: S.zNumber, money: S.zMoney, date: S.zDate },
} as const

/**
 * Laporan tabel resmi: kop berlogo, judul, keterangan periode, judul kolom berwarna,
 * baris selang-seling, baris total untuk kolom angka, filter, dan siap cetak.
 */
export function buildXlsx({ sheetName, title, period, cols, rows, note, address }: {
  sheetName: string; title: string; period?: string; cols: XlsxCol[]; rows: unknown[][]; note?: string
  /** Alamat perusahaan di kop (lihat companyAddress()). */
  address?: string | null
}): Buffer {
  // Kop surat rata tengah: [logo], nama perusahaan, tagline, alamat, garis
  const png = logoPng()
  const span = (v: string, s: number): Cell[] => cols.map((_, i) => (i === 0 ? { v, s } : { v: null, s }))
  const kop: Cell[][] = [
    ...(png ? [[]] : []),
    span(COMPANY, S.titleCenter),
    span(TAGLINE, S.mutedCenter),
    ...(address ? [span(address, S.mutedCenter)] : []),
    cols.map(() => ({ v: null, s: S.rule })),
  ]
  const HEAD = kop.length + 4 // indeks baris judul kolom (0-based): kop, kosong, judul, keterangan, kosong
  const kindOf = (c: XlsxCol) => c.kind ?? 'text'
  const cell = (v: unknown, c: XlsxCol, zebra: boolean): Cell => {
    const st = STYLE_OF[zebra ? 'zebra' : 'plain']
    const k = kindOf(c)
    if (v == null || v === '') return { v: null, s: st.text }
    if ((k === 'number' || k === 'money') && !Number.isNaN(Number(v))) return { v: Number(v), s: st[k] }
    if (k === 'date') { const d = excelDate(String(v)); if (d != null) return { v: d, s: st.date } }
    return { v: String(v), s: st.text }
  }
  const sums = cols.map((c, i) => (kindOf(c) === 'number' || kindOf(c) === 'money') && c.total !== false
    ? rows.reduce<number>((t, r) => t + (Number.isFinite(Number(r[i])) ? Number(r[i]) : 0), 0) : null)
  const hasTotal = rows.length > 1 && sums.some((v) => v != null)

  // Lebar: muat isi terpanjang & judul kolom (+ ruang tombol filter), dibatasi agar tidak terlalu lebar
  const widths = cols.map((c, i) => c.width ?? Math.min(42, Math.max(
    Math.min(c.label.length, 16) + 7,
    c.kind === 'date' ? 12 : 8,
    ...rows.slice(0, 1000).map((r) => {
      const v = r[i]; if (v == null) return 0
      return (c.kind === 'money' ? `Rp ${Math.round(Number(v)).toLocaleString('id-ID')}` : c.kind === 'number' ? Number(v).toLocaleString('id-ID') : String(v)).length + 3
    }),
    sums[i] != null ? `Rp ${Math.round(sums[i]!).toLocaleString('id-ID')}`.length + 3 : 0,
  )))

  const printed = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date())
  const meta = [period && `Periode: ${period}`, `Dicetak: ${printed} WIB`, `${rows.length.toLocaleString('id-ID')} data`].filter(Boolean).join('   ·   ')
  const lastCol = colName(cols.length - 1)
  const lastData = HEAD + rows.length // indeks 0-based baris data terakhir
  const tableW = widths.reduce((t, w) => t + Math.round(w * 7 + 5), 0)
  const LOGO_PX = 54

  const out: Cell[][] = [
    ...kop,
    [],
    span(title, S.reportTitleCenter),
    span(meta, S.mutedCenter),
    [],
    cols.map((c) => ({ v: c.label, s: S.headCenter })),
    ...rows.map((r, ri) => cols.map((c, i) => cell(r[i], c, ri % 2 === 1))),
  ]
  if (hasTotal) out.push(cols.map((c, i) => (i === 0 ? { v: 'TOTAL', s: S.totText } : sums[i] != null ? { v: sums[i], s: kindOf(c) === 'money' ? S.totMoney : S.totNumber } : { v: null, s: S.totText })))
  out.push([], [{ v: note ?? `Dokumen ini dibuat otomatis oleh PAP People — ${COMPANY}.`, s: S.footnote }])

  return buildWorkbook([{
    name: sheetName,
    widths,
    rowHeight: 18,
    heights: { ...(png ? { 0: 46 } as Record<number, number> : {}), [kop.length - 1]: 6, [HEAD - 4]: 10, [HEAD - 3]: 22, [HEAD - 2]: 16, [HEAD - 1]: 10, [HEAD]: 32, ...(hasTotal ? { [lastData + 1]: 22 } : {}) },
    freezeRow: HEAD + 1,
    rows: out,
    autoFilter: rows.length ? `A${HEAD + 1}:${lastCol}${lastData + 1}` : undefined,
    print: true,
    landscape: cols.length > 6,
    printTitleRow: HEAD + 1,
    // Rapikan kop: gabungkan sel tiap baris kop & judul selebar tabel
    merges: cols.length > 1 ? [...kop.keys(), HEAD - 3, HEAD - 2].filter((r) => out[r]?.[0]?.v != null).map((r) => `A${r + 1}:${lastCol}${r + 1}`) : undefined,
    images: png ? [
      { png, col: 0, row: 0, dx: Math.max(0, Math.round((tableW - LOGO_PX) / 2)), dy: 3, w: LOGO_PX, h: LOGO_PX }, // logo kop
      watermark(png, widths, HEAD, out.length), // logo transparan di tengah tabel
    ] : undefined,
  }])
}

/* ---------- ZIP (deflate) minimal ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
function crc32(b: Buffer) { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }

function zip(entries: [string, Buffer][]): Buffer {
  const locals: Buffer[] = []; const centrals: Buffer[] = []; let offset = 0
  for (const [name, data] of entries) {
    const nameBuf = Buffer.from(name, 'utf8'); const comp = deflateRawSync(data); const crc = crc32(data)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(8, 8)
    lh.writeUInt16LE(0, 10); lh.writeUInt16LE(0x21, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18)
    lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(nameBuf.length, 26); lh.writeUInt16LE(0, 28)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(8, 10)
    ch.writeUInt16LE(0, 12); ch.writeUInt16LE(0x21, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(nameBuf.length, 28); ch.writeUInt32LE(offset, 42)
    locals.push(lh, nameBuf, comp); centrals.push(ch, nameBuf)
    offset += 30 + nameBuf.length + comp.length
  }
  const central = Buffer.concat(centrals)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, central, end])
}
