import { useEffect, useState } from 'react'

// 시작 시각으로부터 지금까지 흐른 초를 1초마다 업데이트한다.
// 서버 폴링(수초 간격)과 별개로 UI 타이머가 매끄럽게 1초 단위로 흘러야 해서 분리했다.
// paused=true이면 멈춘다(휴식 상태).
export function useElapsed(startedAtMs: number, paused = false): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (paused) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [paused])

  return Math.max(0, Math.floor((now - startedAtMs) / 1000))
}
