// Content-Security-Policy anti-XSS. Dipakai oleh proxy (halaman) dan next.config (API & aset).
//
// Halaman memakai nonce acak per permintaan + 'strict-dynamic': hanya skrip milik aplikasi
// (yang diberi nonce oleh Next.js) yang boleh jalan. Skrip sisipan penyerang — <script>,
// onerror=, javascript: — ditolak browser walaupun berhasil masuk ke HTML.

const isDev = process.env.NODE_ENV !== 'production'

export function pageCsp(nonce: string) {
  return [
    "default-src 'self'",
    // 'self' https: hanya cadangan untuk browser lama; diabaikan bila 'strict-dynamic' didukung.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https:${isDev ? " 'unsafe-eval'" : ''}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://www.google.com/recaptcha/",
    "media-src 'self' blob:",
    'frame-src https://www.openstreetmap.org https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/',
    "frame-ancestors 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    ...(isDev ? [] : ['upgrade-insecure-requests']),
  ].join('; ')
}

/** Respons non-halaman (API JSON, unduhan, aset): tidak boleh menjalankan apa pun. */
export const API_CSP = "default-src 'none'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
