import { useEffect, useMemo, useState } from 'react'
import type { StudySession } from '../types'

export interface Elapsed {
  /** 휴식을 제외한 공부 시간(초) */
  studySeconds: number
  /** 휴식 누적 시간(초) */
  breakSeconds: number
}

/**
 * 시작 시각·휴식 구간(타임스탬프)으로 경과 시간을 계산한다.
 * setInterval은 화면 갱신 용도일 뿐이고 값의 기준이 아니므로,
 * 새로고침·탭 백그라운드 전환 후에도 정확하다.
 * 서버 시각과의 차이(clock skew)를 보정한다.
 */
export function useElapsed(session: StudySession | null): Elapsed {
  const [now, setNow] = useState(() => Date.now())
  const status = session?.status
  const serverTime = session?.serverTime
  // 응답을 받은 시점에 한 번만 계산한다(렌더마다 다시 계산하면 오차가 누적된다).
  const skew = useMemo(
    () => (serverTime ? Date.now() - new Date(serverTime).getTime() : 0),
    [serverTime],
  )

  useEffect(() => {
    if (status !== 'RUNNING' && status !== 'PAUSED') return
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 500)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [status])

  if (!session) return { studySeconds: 0, breakSeconds: 0 }

  const serverNow = session.status === 'COMPLETED' ? 0 : now - skew
  const end = session.endedAt ? new Date(session.endedAt).getTime() : serverNow
  const total = (end - new Date(session.startedAt).getTime()) / 1000
  const openBreak = session.currentBreakStartedAt
    ? (end - new Date(session.currentBreakStartedAt).getTime()) / 1000
    : 0
  const breakSeconds = (session.accumulatedBreakSeconds ?? 0) + Math.max(0, openBreak)
  return { studySeconds: Math.max(0, total - breakSeconds), breakSeconds }
}
