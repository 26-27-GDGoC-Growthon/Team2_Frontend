import { useEffect, useRef, useSyncExternalStore } from 'react'

export interface RealtimeMessage {
  type: string
  sessionId: number | null
}

type Listener = (m: RealtimeMessage) => void

const listeners = new Set<Listener>()
let online = false
const statusListeners = new Set<() => void>()

/** 연결(재연결 포함)될 때 보내는 가상 이벤트. 받은 쪽은 REST로 현재 상태를 다시 조회한다. */
export const CONNECTED = 'CONNECTED'

/**
 * 실시간 알림(롱 폴링) 사용 여부. VITE_REALTIME=off로 끄면 화면은 짧은 주기 조회만으로 변경을 따라간다.
 * 켜 둔 상태에서도 연결이 끊기면(useRealtimeOnline이 false) 화면은 같은 짧은 주기 조회로 돌아간다.
 */
export const REALTIME_ENABLED = import.meta.env.VITE_REALTIME !== 'off'

export function emit(m: RealtimeMessage): void {
  listeners.forEach((l) => l(m))
}

export function setOnline(v: boolean): void {
  if (online === v) return
  online = v
  statusListeners.forEach((l) => l())
}

/** 이벤트 종류에 맞는 실시간 알림을 받는다. 연결되면 CONNECTED가 오므로 그때도 다시 조회하도록 types에 넣으면 된다. */
export function useRealtime(types: readonly string[], onEvent: (m: RealtimeMessage) => void): void {
  const ref = useRef(onEvent)
  useEffect(() => {
    ref.current = onEvent
  })
  const key = types.join(',')
  useEffect(() => {
    const set = new Set(key.split(','))
    const l: Listener = (m) => set.has(m.type) && ref.current(m)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [key])
}

export function useRealtimeOnline(): boolean {
  return useSyncExternalStore(
    (cb) => {
      statusListeners.add(cb)
      return () => void statusListeners.delete(cb)
    },
    () => online,
  )
}
