import { useEffect, useState } from 'react'
import { listDevices } from '../api/devices'
import { isPhonePlatform, type Device } from '../types'

// 연결된 PC Helper 상태(공부 준비, 세션 복구 화면의 "기기 연결" 영역용)
// 실패하면 "연결 안 됨"으로 둔다
export function useHelperStatus() {
  const [devices, setDevices] = useState<Device[] | null>(null)
  useEffect(() => {
    listDevices()
      .then(setDevices)
      .catch(() => setDevices([]))
  }, [])
  const helpers = (devices ?? []).filter((d) => !isPhonePlatform(d.platform))
  const phones = (devices ?? []).filter((d) => isPhonePlatform(d.platform))
  return {
    loaded: devices !== null,
    connected: helpers.find((d) => d.status === 'CONNECTED') ?? null,
    // 등록은 되어 있지만 지금은 신호가 없는 Helper
    lost: helpers.find((d) => d.status !== 'CONNECTED') ?? null,
    // 휴대폰은 연결된 것이 있으면 그것을, 없으면 등록만 된 것을 보여 준다
    phone: phones.find((d) => d.status === 'CONNECTED') ?? phones[0] ?? null,
  }
}
