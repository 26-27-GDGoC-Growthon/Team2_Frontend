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
  rangeStart: number
  rangeEnd: number
}

// 활동 로그를 세션 시작부터 종료까지의 시간 축에 매핑해 가로 바로 그린다.
// 비율 합산 방식과 달리 활동 사이의 빈 구간은 공백으로 그대로 남는다.
export default function ActivityTimeline({
  activities,
  rangeStart,
  rangeEnd,
}: Props) {
  const span = rangeEnd - rangeStart
  if (span <= 0 || activities.length === 0) {
    return <div className={styles.empty}>기록된 활동이 없어요.</div>
  }

  return (
    <div className={styles.bar} role="img" aria-label="시간 축 분류 바">
      {activities.map((a) => {
        const s = new Date(a.startedAt).getTime()
        const e = new Date(a.endedAt).getTime()
        const left = Math.max(0, ((s - rangeStart) / span) * 100)
        const width = Math.max(0, ((e - s) / span) * 100)
        if (width <= 0) return null
        return (
          <span
            key={a.id}
            className={styles.seg}
            style={{
              left: `${left}%`,
              width: `${width}%`,
              background: COLOR[a.effectiveClassification],
            }}
            title={a.appName}
          />
        )
      })}
    </div>
  )
}
