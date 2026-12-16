import { NextResponse, type NextRequest } from 'next/server'
import { pageCsp } from './lib/csp'
import { SESSION_COOKIE, verifySession } from './lib/session-token'

const GUARDED = /^\/(admin|karyawan|hris)(\/|$)/

// Setiap halaman: pasang CSP ber-nonce (anti-XSS).
// Area login: pemeriksaan cepat di tepi untuk mengarahkan pengguna sesuai perannya.
// Validasi penuh (status akun & pencabutan token) tetap dilakukan di server/API.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const redirect = await routeFor(request, pathname)
  if (redirect) return redirect

  const nonce = btoa(crypto.randomUUID())
  const csp = pageCsp(nonce)
  const headers = new Headers(request.headers)
  headers.set('x-nonce', nonce)
  headers.set('content-security-policy', csp) // dibaca Next.js untuk memberi nonce ke skripnya
  const res = NextResponse.next({ request: { headers } })
  res.headers.set('Content-Security-Policy', csp)
  return res
}

async function routeFor(request: NextRequest, pathname: string) {
  const isEntry = pathname === '/' || pathname === '/login'
  if (!isEntry && !GUARDED.test(pathname)) return null
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value)
  const home = session?.role === 'admin' ? '/admin' : '/karyawan'

  if (isEntry) {
    if (session) return NextResponse.redirect(new URL(home, request.url))
    if (pathname === '/') return NextResponse.redirect(new URL('/login', request.url))
    return null
  }
  if (!session) {
    const res = NextResponse.redirect(new URL('/login', request.url))
    res.cookies.delete(SESSION_COOKIE)
    return res
  }
  if (pathname.startsWith('/admin') && session.role !== 'admin') return NextResponse.redirect(new URL('/karyawan', request.url))
  if (pathname.startsWith('/karyawan') && session.role !== 'employee') return NextResponse.redirect(new URL('/admin', request.url))
  return null
}

export const config = {
  // Semua halaman; lewati API, aset build, dan berkas statis (punya CSP ketat sendiri dari next.config).
  matcher: [{ source: '/((?!api/|_next/static|_next/image|favicon|.*\\.(?:png|jpg|jpeg|svg|ico|webp|webmanifest|txt|xml)$).*)' }],
}
