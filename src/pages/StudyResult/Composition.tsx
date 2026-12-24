import ActivityTimeline from '../../components/ActivityTimeline'
import type { Activity } from '../../types'
import { formatKoreanDuration } from '../../utils/format'
import styles from '../StudyResult.module.css'

export interface Part {
  key: string
  label: string
  sec: number
  color: string
}

interface Props {
  activities: Activity[]
  startMs: number
  endMs: number
  parts: Part[]
  total: number
  ratio: number
}

export default function Composition({
  activities,
  startMs,
  endMs,
  parts,
  total,
  ratio,
}: Props) {
  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2 className={styles.h2}>공부 구성</h2>
        <span className={styles.meta}>
          총 {formatKoreanDuration(total)}, 공부 비율 {ratio}%
        </span>
      </div>
      <ActivityTimeline
        activities={activities}
        startMs={startMs}
        endMs={endMs}
        emptyText="기록된 활동이 없어요."
      />
      <div className={styles.legend}>
        {parts.map((p) => (
          <span key={p.key} className={styles.legendItem}>
            <span className={styles.sw} style={{ background: p.color }} />
            {p.label} {formatKoreanDuration(p.sec)}
          </span>
        ))}
      </div>
    </section>
  )
}
