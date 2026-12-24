import flag from '../../assets/icons/flag-slate.svg'
import stopwatch from '../../assets/icons/stopwatch-slate.svg'
import type { Activity } from '../../types'
import { formatKoreanDuration } from '../../utils/format'
import { mins, range } from './helpers'
import styles from '../SessionDetail.module.css'

interface Props {
  studySec: number
  distSec: number
  breakSec: number
  total: number
  longest: Activity | null
  firstDist: Activity | null
  distractionCount: number
}

// 이번 공부 결과 카드. 공부/딴짓/휴식 세 축과 비율 바, 주요 순간
export default function SummaryCard({
  studySec,
  distSec,
  breakSec,
  total,
  longest,
  firstDist,
  distractionCount,
}: Props) {
  const pct = total > 0 ? Math.round((studySec / total) * 100) : 0
  return (
    <section className={styles.card} aria-label="이번 공부 결과">
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>이번 공부 결과</h2>
        <span className={styles.totalNote}>
          전체 시간 <b>{formatKoreanDuration(total)}</b>
        </span>
      </div>
      <div className={styles.stats}>
        <div className={styles.stat}>
          <div className={`${styles.statLabel} ${styles.statLabelStrong}`}>
            <span className={`${styles.sw} ${styles.swStudy}`} />
            실제 공부
          </div>
          <div className={styles.statRow}>
            <span className={styles.statBig}>
              {formatKoreanDuration(studySec)}
            </span>
            {total > 0 && (
              <span className={styles.statSub}>전체의 약 {pct}%</span>
            )}
          </div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statLabel}>
            <span className={`${styles.sw} ${styles.swDist}`} />
            딴짓
          </div>
          <div className={styles.statRow}>
            <span className={styles.statMid}>
              {formatKoreanDuration(distSec)}
            </span>
            <span className={styles.statSub}>{distractionCount}번</span>
          </div>
        </div>
        <div className={styles.stat}>
          <div className={styles.statLabel}>
            <span className={`${styles.sw} ${styles.swBreak}`} />
            휴식
          </div>
          <div className={styles.statRow}>
            <span className={styles.statMid}>
              {formatKoreanDuration(breakSec)}
            </span>
          </div>
        </div>
      </div>
      <div className={styles.bar} role="img" aria-label="공부 딴짓 휴식 비율">
        <div
          className={styles.barSeg}
          style={{ flex: studySec, background: 'var(--slate-950)' }}
        />
        <div
          className={styles.barSeg}
          style={{ flex: distSec, background: 'var(--slate-600)' }}
        />
        <div
          className={styles.barSeg}
          style={{ flex: breakSec, background: 'var(--slate-400)' }}
        />
      </div>
      <div className={styles.moments}>
        <span className={styles.moment}>
          <img src={stopwatch} alt="" width={12} />
          가장 길게 집중
          {longest ? (
            <>
              <b>{mins(longest.durationSeconds)}</b>({range(longest)})
            </>
          ) : (
            <b>—</b>
          )}
        </span>
        <span className={styles.moment}>
          <img src={flag} alt="" width={12} />첫 딴짓
          {firstDist ? (
            <>
              <b>
                {new Date(firstDist.startedAt).toLocaleTimeString('ko-KR', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </b>
              ({firstDist.appName})
            </>
          ) : (
            <b>—</b>
          )}
        </span>
      </div>
    </section>
  )
}
