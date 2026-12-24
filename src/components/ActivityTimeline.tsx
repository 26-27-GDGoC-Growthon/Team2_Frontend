import type { Activity, Classification } from '../types'
import styles from './ActivityTimeline.module.css'

// 분류 색상(index.css의 --cls-* 변수 재사용).
const COLOR: Record<Classification, string> = {
  STUDY_ESTIMATED: 'var(--cls-study)',
  DISTRACTION_CANDIDATE: 'var(--cls-distraction)',
  UNKNOWN: 'var(--cls-check)',
  BREAK: 'var(--cls-break)',
}

interface Props {
  activities: Activity[]
  totalSeconds: number
}

// 분류별 합계 비율을 가로 한 줄 바로 보여 준다.
// Demo는 시간 척도 타임라인이지만 지금은 간소판이라 비율 세그먼트로 대체.
// AI가 분류한 결과가 한눈에 보이는 가장 핵심 UI.
export default function ActivityTimeline({ activities, totalSeconds }: Props) {
  if (totalSeconds <= 0 || activities.length === 0) {
    return <div className={styles.empty}>기록된 활동이 없어요.</div>
  }
  const totals: Record<Classification, number> = {
    STUDY_ESTIMATED: 0,
    DISTRACTION_CANDIDATE: 0,
    UNKNOWN: 0,
    BREAK: 0,
  }
  activities.forEach((a) => {
    totals[a.effectiveClassification] += a.durationSeconds
  })
  const order: Classification[] = [
    'STUDY_ESTIMATED',
    'DISTRACTION_CANDIDATE',
    'UNKNOWN',
    'BREAK',
  ]
  return (
    <div className={styles.bar} role="img" aria-label="분류별 비율">
      {order.map((c) => {
        const pct = (totals[c] / totalSeconds) * 100
        if (pct <= 0) return null
        return (
          <span
            key={c}
            className={styles.seg}
            style={{ width: `${pct}%`, background: COLOR[c] }}
          />
        )
      })}
    </div>
  )
}
