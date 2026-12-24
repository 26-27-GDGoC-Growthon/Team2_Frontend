import { useEffect, useRef, useState } from 'react'

/**
 * 안의 내용을 화면 높이에 맞게 줄여 스크롤 없이 한눈에 보이게 한다(어떤 창 크기·비율에서도).
 * 줄이는 만큼 내용의 가로 폭을 넓혀 글자가 한 줄로 더 들어가게 하므로, 단순 축소보다 덜 작아진다.
 * 최소 배율 아래로는 줄이지 않고(그 이상은 스크롤), 창 크기나 내용이 바뀌면 다시 맞춘다.
 * 안쪽에 position: fixed 요소를 두면 변환의 영향을 받으므로, 팝업은 이 바깥(또는 portal)에 둔다.
 */
export default function FitToViewport({
  children,
  minScale = 0.55,
  bottomGap = 16,
}: {
  children: React.ReactNode
  minScale?: number
  bottomGap?: number
}) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState({ scale: 1, height: 0 })

  useEffect(() => {
    const o = outer.current
    const i = inner.current
    if (!o || !i) return
    const measure = () => {
      const top = o.getBoundingClientRect().top + window.scrollY
      const avail = window.innerHeight - top - bottomGap
      let s = 1
      // 배율이 바뀌면 폭(=100%/배율)이 달라져 줄바꿈이 바뀌므로, 높이×배율이 남는 높이에 맞을 때까지 몇 번 맞춰 본다.
      for (let k = 0; k < 5; k++) {
        i.style.width = `${100 / s}%`
        const h = i.offsetHeight
        const next = Math.min(1, Math.max(minScale, avail / h))
        if (Math.abs(next - s) < 0.005) break
        s = next
      }
      i.style.width = `${100 / s}%`
      const height = i.offsetHeight * s
      setFit((f) =>
        Math.abs(f.scale - s) < 0.003 && Math.abs(f.height - height) < 1 ? f : { scale: s, height },
      )
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(i)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [minScale, bottomGap])

  return (
    <div ref={outer} style={{ height: fit.height || undefined }}>
      <div
        ref={inner}
        style={{
          width: `${100 / fit.scale}%`,
          transform: fit.scale < 1 ? `scale(${fit.scale})` : undefined,
          transformOrigin: 'top left',
        }}
      >
        {children}
      </div>
    </div>
  )
}
