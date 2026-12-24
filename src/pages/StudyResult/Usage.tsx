import { formatKoreanDuration } from '../../utils/format'
import styles from '../StudyResult.module.css'

interface Props {
  usage: [string, number][]
  breakSec: number
}

// 프로그램별 사용 시간 섹션. 상위 6개 가로 막대, 1위는 브랜드 톤 강조
export default function Usage({ usage, breakSec }: Props) {
  const usageTotal = usage.reduce((acc, [, s]) => acc + s, 0)
  const usageMax = usage[0]?.[1] ?? 1
  return (
    <div className={styles.detail}>
      <section>
        <h2 className={styles.h2}>프로그램별 사용 시간</h2>
        {usage.length === 0 ? (
          <p className={styles.empty}>기록이 없어요.</p>
        ) : (
          <>
            <div className={styles.usage}>
              {usage.slice(0, 6).map(([name, sec], i) => (
                <div key={name} className={styles.usageRow}>
                  <span className={styles.usageName}>{name}</span>
                  <div className={styles.track}>
                    <div
                      className={`${styles.fill} ${i === 0 ? styles.fillTop : ''}`}
                      style={{ width: `${(sec / usageMax) * 100}%` }}
                    />
                  </div>
                  <span className={styles.usageTime}>
                    {formatKoreanDuration(sec)}
                  </span>
                  <span className={styles.usagePct}>
                    {Math.round((sec / usageTotal) * 100)}%
                  </span>
                </div>
              ))}
            </div>
            <p className={styles.note}>
              합계 {formatKoreanDuration(usageTotal)}, 휴식{' '}
              {formatKoreanDuration(breakSec)} 제외
            </p>
          </>
        )}
      </section>
    </div>
  )
}
