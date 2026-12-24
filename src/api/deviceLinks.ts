import { api } from './client'
import type { DevicePlatform } from '../types'

export interface DeviceLinkInfo {
  status: 'PENDING' | 'APPROVED' | 'DENIED' | 'EXPIRED'
  deviceName: string
  platform: DevicePlatform
  confirmCode: string
  expiresAt: string
}

// Helper가 "웹에서 연결하기"로 올린 연결 요청 내용(로그인 필요)
export const getDeviceLink = (requestId: string) =>
  api
    .get<DeviceLinkInfo>(`/api/device-links/${encodeURIComponent(requestId)}`)
    .then((r) => r.data)

export const approveDeviceLink = (requestId: string) =>
  api
    .post(`/api/device-links/${encodeURIComponent(requestId)}/approve`)
    .then(() => undefined)

export const denyDeviceLink = (requestId: string) =>
  api
    .post(`/api/device-links/${encodeURIComponent(requestId)}/deny`)
    .then(() => undefined)
