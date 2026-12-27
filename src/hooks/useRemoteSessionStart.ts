import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorCode } from '../api/client'
import { getActiveSession, restartSessionClock } from '../api/study'
import { CONNECTED, useRealtime, useRealtimeOnline } from '../realtime/bus'
import { useRealtimeConnection } from '../realtime/useRealtimeConnection'

const FLASH_MS = 1600
// "휴대폰을 뒤집어 주세요" 팝업이 열려 있는 동안은 팝업이 체크 표시를 보여 준 뒤 직접 이동하므로 여기서는 따라가지 않는다.
let held = 0
export function holdRemoteSessionStart() {
  held += 1
  return () => {
    held -= 1
  }
}

/**
 * 휴대폰을 뒤집어 공부가 시작되면 노트북 화면도 그 공부 화면으로 따라간다.
 * 화면을 연 뒤에 새로 생긴 진행 중 세션만 대상이다(이미 진행 중이던 세션은 세션 복구 화면이 맡는다).
 */
export function useRemoteSessionStart(enabled = true) {
  const navigate = useNavigate()
  // 휴대폰에서 시작한 공부를 따라갈 때 "공부를 시작하였습니다." 체크 화면을 보여 주는 동안의 세션 id와 남은 시간(ms)
  const [starting, setStarting] = useState<{ id: number; left: number } | null>(null)
  const known = useRef<number | null | undefined>(undefined)
  const checkRef = useRef<() => void>(() => undefined)
  // 서버가 알려 주면 바로 확인한다(실시간 연결이 끊겼을 때만 3초마다 확인한다).
  useRealtimeConnection(enabled)
  const online = useRealtimeOnline()
  useRealtime(['SESSION_STARTED', 'SESSION_COMPLETED', CONNECTED], () => checkRef.current())

  useEffect(() => {
    if (!enabled) return
    let alive = true
    const check = async () => {
      try {
        const s = await getActiveSession()
        if (!alive) return
        if (!s) {
          // 진행 중 세션이 없으면(참조의 NOT_FOUND 분기) 처음 한 번은 null로 기록해 둔다
          known.current = known.current === undefined ? null : known.current
          return
        }
        if (known.current === undefined) known.current = s.id
        else if (s.id !== known.current) {
          known.current = s.id
          if (held === 0) {
            // 휴대폰의 팝업(1.6초)과 거의 같이 끝나도록, 서버 시각 기준으로 남은 시간만 보여 준다.
            const age = new Date(s.serverTime).getTime() - new Date(s.startedAt).getTime() || 0
            const left = FLASH_MS + 100 - age
            if (left > 200) setStarting({ id: s.id, left: Math.min(left, FLASH_MS + 100) })
            else navigate(`/study/session/${s.id}`)
          }
        }
      } catch (e) {
        if (alive && errorCode(e) === 'NOT_FOUND')
          known.current = known.current === undefined ? null : known.current
      }
    }
    checkRef.current = () => void check()
    void check()
    const t = window.setInterval(() => void check(), online ? 15000 : 3000)
    const onVisible = () => document.visibilityState === 'visible' && void check()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [navigate, enabled, online])

  useEffect(() => {
    if (!starting) return
    let cancelled = false
    const t = window.setTimeout(() => {
      // 보여 주는 동안 흐른 시간이 타이머에 들어가지 않게 시작 시각을 지금으로 맞춘 뒤 이동한다.
      void restartSessionClock(starting.id)
        .catch(() => undefined)
        .then(() => {
          if (cancelled) return
          setStarting(null)
          navigate(`/study/session/${starting.id}`)
        })
    }, starting.left)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [starting, navigate])
  return starting?.id ?? null
}
