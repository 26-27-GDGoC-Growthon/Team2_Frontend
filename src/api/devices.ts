import { api } from './client'
import { isPhonePlatform, type Device, type Pairing, type PairingKind } from '../types'

/**
 * Helper는 30초마다 신호를 보낸다. 서버는 90초까지 "연결됨"으로 두어 종료한 뒤에도 한참 연결된 것처럼 보이므로,
 * 화면에서는 한 번 놓친 정도(45초)까지만 연결된 것으로 본다.
 */
const HELPER_STALE_MS = 45_000

// 내 기기 목록(연결/끊김 모두 포함). Helper와 휴대폰이 섞여서 온다.
export async function listDevices(): Promise<Device[]> {
  const res = await api.get<Device[]>('/api/devices')
  // 이 컴퓨터의 시계가 틀려도 판정이 흔들리지 않게 서버가 답한 시각을 기준으로 한다
  const now = Date.parse(String(res.headers.date ?? '')) || Date.now()
  return res.data.map((d) =>
    !isPhonePlatform(d.platform) &&
    d.lastSeenAt &&
    now - Date.parse(d.lastSeenAt) > HELPER_STALE_MS
      ? { ...d, status: 'DISCONNECTED' as const }
      : d,
  )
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
