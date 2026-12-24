import type { StudySession, User } from '../../types'
import { formatHM, formatKoreanDuration, studyTypeLabel } from '../../utils/format'
import styles from '../StudyResult.module.css'

interface Props {
  user: User | null
  session: StudySession
  startMs: number
  recordedSec: number
  studySec: number
  distractionCount: number
  hasActivities: boolean
}

export default function Hero({
  user,
  session,
  startMs,
  recordedSec,
  studySec,
  distractionCount,
  hasActivities,
}: Props) {
  return (
    <section className={styles.hero} aria-label="공부 결과">
      <div className={styles.savedTag}>
        <span aria-hidden="true">✓</span>
        기록은 자동으로 저장됐어요
      </div>
      <h1 className={styles.title}>수고했어요, {user?.nickname}님</h1>
      <p className={styles.lead}>
        {studyTypeLabel[session.studyType] ?? ''} {session.goal ?? ''}{' '}
        {formatHM(startMs)}부터 {formatKoreanDuration(recordedSec)}
      </p>
      <div className={styles.heroStats}>
        <div>
          <div className={styles.heroLabel}>기록한 시간</div>
          <div className={styles.heroValue}>
            {formatKoreanDuration(recordedSec)}
          </div>
        </div>
        {hasActivities && (
          <>
            <div>
              <div className={styles.heroLabel}>진짜 공부</div>
              <div className={`${styles.heroValue} ${styles.greenText}`}>
                {formatKoreanDuration(studySec)}
              </div>
            </div>
            <div>
              <div className={styles.heroLabel}>딴짓</div>
              <div className={styles.heroValue}>{distractionCount}번</div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
