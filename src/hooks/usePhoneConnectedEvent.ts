import { useEffect, useRef, useState } from 'react'
import { isPhonePlatform, type Device } from '../types'

/**
 * 휴대폰이 (새로 등록되거나, 신호가 끊겼다가) 연결됨으로 바뀌는 순간을 알려 준다.
 * 화면을 처음 열 때 이미 연결돼 있던 휴대폰은 알리지 않고, suppress가 true인 동안(QR 팝업이 열려 있을 때)은 그 팝업이 알리므로 건너뛴다.
 */
export function usePhoneConnectedEvent(devices: Device[] | null, suppress = false) {
  const before = useRef<Map<number, string> | null>(null)
  const [device, setDevice] = useState<Device | null>(null)
  useEffect(() => {
    if (devices === null) return
    const phones = devices.filter((d) => isPhonePlatform(d.platform))
    const prev = before.current
    before.current = new Map(phones.map((d) => [d.id, d.status]))
    if (prev === null || suppress) return // 처음 불러온 목록은 알리지 않는다
    const hit = phones.find((d) => d.status === 'CONNECTED' && prev.get(d.id) !== 'CONNECTED')
    if (hit) setDevice(hit)
  }, [devices, suppress])
  return { device, dismiss: () => setDevice(null) }
}

/**
 * 연결돼 있던 휴대폰이 목록에서 사라지는(연결이 해제되는) 순간을 알려 준다. 휴대폰에서 "연결 해제"를 눌렀거나 어디서든 해제했을 때다.
 * 화면을 처음 열 때의 목록은 알리지 않는다. 다른 팝업이 떠 있어 바로 못 보여 줄 때도 해제 자체는 기억해 두었다가, 그 팝업이 닫힌 뒤 보여 주도록 호출한 쪽이 표시 시점을 정한다.
 */
export function usePhoneReleasedEvent(devices: Device[] | null) {
  const before = useRef<Map<number, string> | null>(null)
  const [name, setName] = useState<string | null>(null)
  useEffect(() => {
    if (devices === null) return
    const phones = devices.filter((d) => isPhonePlatform(d.platform))
    const prev = before.current
    before.current = new Map(phones.map((d) => [d.id, d.deviceName]))
    if (prev === null) return
    const gone = [...prev.entries()].find(([id]) => !phones.some((d) => d.id === id))
    if (gone) setName(gone[1])
  }, [devices])
  return { name, dismiss: () => setName(null) }
}
