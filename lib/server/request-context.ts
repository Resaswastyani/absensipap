import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import { detectDevice, type DeviceInfo } from './device'

/** Info permintaan yang sedang berjalan, dipakai log aktivitas (perangkat, jalur, metode). */
export type RequestContext = {
  method: string
  path: string
  userAgent: string
  device: DeviceInfo
  /** true bila handler sudah mencatat audit sendiri (agar log otomatis tidak dobel) */
  audited: boolean
}

export const requestContext = new AsyncLocalStorage<RequestContext>()
export const currentRequest = () => requestContext.getStore()

/** Konteks baru dari header permintaan (route API maupun halaman server). */
export function contextFrom(method: string, path: string, headers: Pick<Headers, 'get'>): RequestContext {
  return { method, path, userAgent: (headers.get('user-agent') ?? '').slice(0, 400), device: detectDevice(headers), audited: false }
}
