'use client'

import { useEffect } from 'react'
import { ArrowLeft, FileDown, Printer } from 'lucide-react'

/** Bilah atas pratinjau: kembali, judul, dan tombol simpan PDF / cetak. Tidak ikut tercetak. */
export function PrintBar({ title, subtitle, fileTitle, disabled, wide }: {
  title: string; subtitle: string; fileTitle: string; disabled?: boolean
  /** Lebar bilah mengikuti kertas mendatar (A4 landscape). */
  wide?: boolean
}) {
  // Judul dokumen menjadi nama file default saat "Simpan sebagai PDF"
  useEffect(() => { document.title = fileTitle }, [fileTitle])
  const W = wide ? 'max-w-[297mm]' : 'max-w-[210mm]'
  const back = () => { if (window.history.length > 1) window.history.back(); else window.close() }
  return (
    <div data-noprint className="sticky top-0 z-10 border-b border-black/20 bg-[#2b2f36] text-white shadow-md print:hidden">
      <div className={`mx-auto flex ${W} flex-wrap items-center gap-3 px-3 py-2.5 sm:px-0`}>
        <button onClick={back} className="grid size-9 place-items-center rounded-md hover:bg-white/10" aria-label="Kembali"><ArrowLeft className="size-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="text-xs text-white/60">{subtitle}</p>
        </div>
        <button disabled={disabled} onClick={() => window.print()}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-white px-3.5 text-sm font-semibold text-[#111] hover:bg-[#e5e7eb] disabled:opacity-50">
          <FileDown className="size-4" /> Simpan PDF
        </button>
        <button disabled={disabled} onClick={() => window.print()}
          className="hidden h-9 items-center gap-2 rounded-md border border-white/20 px-3 text-sm font-medium hover:bg-white/10 disabled:opacity-50 sm:inline-flex">
          <Printer className="size-4" /> Cetak
        </button>
      </div>
      <p className={`mx-auto ${W} px-3 pb-2 text-[11px] text-white/55 sm:px-0`}>Pada jendela cetak, pilih tujuan <b>“Simpan sebagai PDF”</b> dan kertas <b>A4{wide ? ' mendatar (landscape)' : ''}</b>.</p>
    </div>
  )
}
