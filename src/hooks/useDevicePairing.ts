import { useCallback, useEffect, useRef, useState } from 'react'
import { errorCode, errorMessage } from '../api/client'
import { createPairing, listDevices, revokeDevice } from '../api/devices'
import {
  isPhonePlatform,
  type Device,
  type Pairing,
  type PairingKind,
} from '../types'

// 기기 목록/연결 코드 발급/만료 카운트다운/연결 자동 감지를 한곳에서 다룬다
// 참조는 Realtime 버스를 쓰지만 Team2에는 아직 realtime 계층이 없어 polling만으로 구성한다
// (코드 활성: 3초마다, 평시: 15초마다 목록 갱신 · 휴대폰은 1초마다)
export function useDevicePairing(kind: PairingKind = 'DESKTOP') {
  const [devices, setDevices] = useState<Device[] | null>(null)
  const [pairing, setPairing] = useState<Pairing | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  // 코드를 만든 시점의 기기 수. 이보다 늘면 Helper가 코드를 입력해 연결된 것이다
  const baseline = useRef(0)

  const countKind = (list: Device[]) =>
    list.filter((d) => isPhonePlatform(d.platform) === (kind === 'PHONE'))
      .length

  const reload = useCallback(async () => {
    try {
      const list = await listDevices()
      setDevices(list)
      return list
    } catch (e) {
      setMessage(errorMessage(e))
      return null
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const active =
    pairing !== null && new Date(pairing.expiresAt).getTime() > now
  const waitingPhone =
    kind === 'PHONE' &&
    (devices ?? []).some((d) => isPhonePlatform(d.platform))

  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(tick)
  }, [])

  useEffect(() => {
    const t = window.setInterval(
      () => {
        void reload().then((list) => {
          if (active && list && countKind(list) > baseline.current) {
            setPairing(null)
            setMessage(null)
          }
        })
      },
      kind === 'PHONE' && active
        ? 1000
        : active || waitingPhone
          ? 3000
          : 15000,
    )
    return () => window.clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, waitingPhone, reload, kind])

  async function makeCode() {
    setBusy(true)
    setMessage(null)
    setCopied(false)
    try {
      baseline.current = countKind(devices ?? [])
      setPairing(await createPairing(kind))
      setNow(Date.now())
    } catch (e) {
      setMessage(
        errorCode(e) === 'DEVICE_LIMIT_REACHED'
          ? errorMessage(e)
          : `연결 코드를 만들지 못했어요. ${errorMessage(e)}`,
      )
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    if (!pairing) return
    try {
      await navigator.clipboard.writeText(pairing.code)
      setCopied(true)
    } catch {
      setMessage('복사하지 못했어요. 코드를 직접 선택해서 복사해 주세요.')
    }
  }

  async function revoke(d: Device) {
    if (
      !window.confirm(
        isPhonePlatform(d.platform)
          ? `"${d.deviceName}" 연결을 해제할까요?\n다시 쓰려면 QR 코드를 새로 스캔해야 해요.`
          : `"${d.deviceName}" 연결을 해제할까요?\n이 기기의 Helper는 더 이상 기록을 보낼 수 없고, 다시 쓰려면 새 연결 코드가 필요해요.`,
      )
    )
      return
    setBusy(true)
    setMessage(null)
    try {
      await revokeDevice(d.id)
      await reload()
    } catch (e) {
      setMessage(`해제하지 못했어요. ${errorMessage(e)}`)
    } finally {
      setBusy(false)
    }
  }

  const remaining = pairing
    ? new Date(pairing.expiresAt).getTime() - now
    : 0
  return {
    devices,
    pairing,
    now,
    remaining,
    active,
    message,
    busy,
    copied,
    makeCode,
    copy,
    revoke,
    reload,
  }
}
