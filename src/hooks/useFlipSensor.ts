import { useEffect, useRef, useState } from 'react'

/** 휴대폰이 화면을 아래로 향해 거의 수평으로 놓인 상태(뒤집힘)로 이 시간(ms) 이상 유지되면 감지한다. */
const HOLD_MS = 800
/** 센서를 켰는데 이 시간(ms) 안에 값이 하나도 안 오면 이 기기/연결에서는 쓸 수 없다고 본다. */
const NO_DATA_MS = 2500

/** 화면이 아래를 향했는지: 뒤집히면 beta가 ±180 근처, gamma는 0 근처가 된다. */
export const isFaceDown = (beta: number, gamma: number) =>
  Math.abs(beta) > 150 && Math.abs(gamma) < 35

/**
 * armed가 true인 동안 방향 센서를 듣다가 뒤집기를 감지하면 onFlip을, 값이 오지 않으면 onNoData를 한 번 부른다.
 * 콜백은 최신 값을 쓰도록 ref에 담아 두어, 콜백이 바뀌어도 센서 구독이 다시 시작되지 않는다.
 */
export function useFlipSensor(armed: boolean, onFlip: () => void, onNoData: () => void) {
  const flipRef = useRef(onFlip)
  const noDataRef = useRef(onNoData)
  useEffect(() => {
    flipRef.current = onFlip
    noDataRef.current = onNoData
  })

  useEffect(() => {
    if (!armed) return
    let since = 0
    let gotData = false
    let done = false
    const handler = (e: DeviceOrientationEvent) => {
      if (done || e.beta == null || e.gamma == null) return
      gotData = true
      if (isFaceDown(e.beta, e.gamma)) {
        const now = Date.now()
        if (!since) since = now
        else if (now - since >= HOLD_MS) {
          done = true
          flipRef.current()
        }
      } else {
        since = 0
      }
    }
    window.addEventListener('deviceorientation', handler)
    const timer = window.setTimeout(() => {
      if (!gotData && !done) {
        done = true
        noDataRef.current()
      }
    }, NO_DATA_MS)
    return () => {
      done = true
      window.removeEventListener('deviceorientation', handler)
      window.clearTimeout(timer)
    }
  }, [armed])
}

/** 뒤집어 둔 휴대폰을 이 시간(ms) 이상 들고 있으면 안내한다(살짝 흔들린 것은 넘긴다). */
const LIFT_MS = 1000

/** watching인 동안 휴대폰이 뒤집힌 상태에서 벗어났는지 알려 준다. 다시 뒤집으면 false로 돌아간다. */
export function useLiftedPhone(watching: boolean) {
  const [lifted, setLifted] = useState(false)
  useEffect(() => {
    if (!watching) return
    let timer: number | undefined
    const handler = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return
      if (isFaceDown(e.beta, e.gamma)) {
        window.clearTimeout(timer)
        timer = undefined
        setLifted(false)
      } else {
        timer ??= window.setTimeout(() => setLifted(true), LIFT_MS)
      }
    }
    window.addEventListener('deviceorientation', handler)
    return () => {
      window.removeEventListener('deviceorientation', handler)
      window.clearTimeout(timer)
      setLifted(false)
    }
  }, [watching])
  return watching && lifted
}
