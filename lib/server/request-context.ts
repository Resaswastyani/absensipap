import 'server-only'
import { AsyncLocalStorage } from 'node:async_hooks'
import type { DeviceInfo } from './device'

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
