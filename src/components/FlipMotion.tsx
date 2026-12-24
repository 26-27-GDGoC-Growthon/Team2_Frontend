import { useEffect, useRef, useState } from 'react'
import styles from './FlipMotion.module.css'

const W = 200
const H = 250
const MIN_SCALE = 0.35

/**
 * 휴대폰을 뒤집어 내려놓는 동작을 보여 주는 반복 모션 그래픽(CSS 3D 애니메이션, 장식이므로 보조기기에서는 숨긴다).
 * 화면이 위로 → 휴대폰 오른쪽 세로선 중간에서 뒤로 넘어가는 곡선 화살표와 함께 뒤집힘 → 화면이 아래로 내려앉음 → 화살표 없이 다시 원래대로.
 */
export default function FlipMotion({
  waiting = false,
  fit = false,
  playing = true,
}: {
  /** false인 동안은 앞면 모습으로 멈춰 있다가, true가 되는 순간 처음(앞면)부터 재생한다. 덮개 등에 가려진 채 미리 돌아가 중간부터 보이는 일을 막는다. */
  playing?: boolean
  waiting?: boolean
  /** true면 부모(스크롤 영역) 안에 다른 내용과 함께 한 화면에 들어가도록 크기를 줄인다. 짧은 휴대폰 화면에서 스크롤바가 생기지 않게 한다. */
  fit?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const el = box.current
    const parent = el?.parentElement
    if (!fit || !el || !parent) return
    const measure = () => {
      const kids = ([...parent.children] as HTMLElement[]).filter(
        (k) => k.getClientRects().length > 0,
      ) // 숨겨진 요소는 제외
      const first = kids[0].getBoundingClientRect()
      const last = kids[kids.length - 1].getBoundingClientRect()
      const cs = getComputedStyle(parent)
      const avail = parent.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      const span = last.bottom - first.top
      const current = el.getBoundingClientRect().height
      const next = Math.min(H, Math.max(H * MIN_SCALE, current + (avail - span)))
      setScale((s) => (Math.abs(s - next / H) < 0.005 ? s : next / H))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(parent)
    for (const k of parent.children) ro.observe(k) // 문구가 바뀌어 높이가 달라질 때도 다시 맞춘다
    return () => ro.disconnect()
  }, [fit])

  // 가려져 멈췄던 모션이 다시 보일 때는 멈춘 지점이 아니라 처음(앞면)부터 보이도록 장면을 새로 만든다.
  const [wasPlaying, setWasPlaying] = useState(playing)
  const [run, setRun] = useState(0)
  if (playing !== wasPlaying) {
    setWasPlaying(playing)
    if (playing) setRun((r) => r + 1)
  }

  // waiting은 예전에 "감지 중" 링을 켜던 값이라 지금은 쓰지 않는다(호출부 호환용).
  const stage = (
    <div
      key={run}
      className={`${styles.stage} ${waiting ? styles.waiting : ''} ${playing ? '' : styles.paused}`}
      aria-hidden="true"
    >
      <div className={styles.lift}>
        <div className={styles.phone}>
          <div className={`${styles.face} ${styles.front}`}>
            <span className={styles.notch} />
            <span className={styles.clock} />
            <span className={styles.line} />
            <span className={`${styles.line} ${styles.short}`} />
            <span className={styles.timer} />
          </div>
          <div className={`${styles.face} ${styles.back}`}>
            <span className={styles.camera}>
              <i />
              <i />
            </span>
          </div>
        </div>
      </div>
      <span className={styles.table} />
      <svg className={styles.arrow} viewBox="0 0 200 250" aria-hidden="true">
        <path
          className={styles.arc}
          pathLength={1}
          fill="none"
          d="M156 125 C 190 112, 190 52, 126 28"
        />
        <path className={styles.head} pathLength={1} fill="none" d="M138 24 L126 28 L132 39" />
      </svg>
    </div>
  )
  if (!fit) return stage
  return (
    <div ref={box} style={{ width: W * scale, height: H * scale, flex: 'none' }} aria-hidden="true">
      <div
        style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: W, height: H }}
      >
        {stage}
      </div>
    </div>
  )
}
