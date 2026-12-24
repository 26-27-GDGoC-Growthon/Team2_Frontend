import { useEffect } from 'react'

/**
 * enabled인 동안 화면이 꺼지지 않게 한다(Screen Wake Lock). 휴대폰을 뒤집기를 기다리는 동안 화면이 자동으로 잠기면
 * 센서가 멈추기 때문이다. 지원하지 않는 브라우저에서는 아무 일도 하지 않는다. 탭이 다시 보이면 다시 잡는다.
 */
export function useWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let alive = true
    const acquire = () => {
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (!alive) return void l.release().catch(() => undefined)
          lock = l
        })
        .catch(() => undefined) // 배터리 절약 모드 등에서는 거부될 수 있다
    }
    const onVisible = () => document.visibilityState === 'visible' && !lock?.released && acquire()
    acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => undefined)
    }
  }, [enabled])
}
