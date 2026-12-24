import { api } from './client'
import type { Device, Pairing, PairingKind } from '../types'

// 내 기기 목록(연결/끊김 모두 포함). Helper와 휴대폰이 섞여서 온다.
export async function listDevices(): Promise<Device[]> {
  const res = await api.get<Device[]>('/api/devices')
  return res.data
}

// 일회용 페어링 코드 발급(10분 유효). 같은 종류의 새 코드는 이전 코드를 무효로 만든다.
// kind는 기본 DESKTOP(Helper). 휴대폰 QR 흐름은 3에서 'PHONE'으로 재사용.
export async function createPairing(kind: PairingKind = 'DESKTOP'): Promise<Pairing> {
  const res = await api.post<Pairing>('/api/device-pairings', null, { params: { kind } })
  return res.data
}

// 연결 해제: 그 기기의 토큰이 즉시 무효가 된다.
export async function revokeDevice(deviceId: number): Promise<void> {
  await api.delete(`/api/devices/${deviceId}`)
}
