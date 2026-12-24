import { useState } from 'react'
import circleCheck from '../../assets/icons/circle-check.svg'
import type { Activity } from '../../types'
import { formatHMS, formatPreciseDuration } from '../../utils/format'
import { groupFlows, mergeRows } from './mergeRows'
import { DOT } from './types'
import styles from '../StudyResult.module.css'

interface Props {
  activities: Activity[]
  confirmed: number
}

// 시간순 기록 섹션. 번갈아 쓴 짧은 구간을 작업 흐름 한 줄로 접고 펼친다
export default function TimelineList({ activities, confirmed }: Props) {
  const [openFlows, setOpenFlows] = useState<number[]>([])
  const grouped = groupFlows(mergeRows(activities))

  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2 className={styles.h2}>시간순 기록</h2>
        {confirmed > 0 && (
          <span
            className={styles.meta}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <img src={circleCheck} alt="" width={12} />
            직접 확인 {confirmed}건
          </span>
        )}
      </div>
      <div className={styles.list}>
        {grouped.map((r) =>
          'flow' in r ? (
            <div key={`f${r.key}`}>
              <button
                type="button"
                className={`${styles.item} ${styles.flowRow}`}
                aria-expanded={openFlows.includes(r.key)}
                onClick={() =>
                  setOpenFlows((v) =>
                    v.includes(r.key)
                      ? v.filter((k) => k !== r.key)
                      : [...v, r.key],
                  )
                }
              >
                <span className={styles.time}>
                  {formatHMS(r.startMs)}~{formatHMS(r.endMs)}
                </span>
                <span
                  className={styles.dot}
                  style={{ background: DOT[r.cls] }}
                />
                <span className={styles.app}>
                  번갈아 사용: {r.names.slice(0, 3).join(', ')}
                  {r.names.length > 3 && ` 외 ${r.names.length - 3}개`}
                  <span className={styles.flowCount}>{r.rows.length}구간</span>
                </span>
                <span className={styles.dur}>
                  {formatPreciseDuration(r.seconds)}
                  <span className={styles.flowToggle}>
                    {openFlows.includes(r.key) ? '접기' : '펼치기'}
                  </span>
                </span>
              </button>
              {openFlows.includes(r.key) &&
                r.rows.map((c) => (
                  <div
                    key={c.key}
                    className={`${styles.item} ${styles.child}`}
                  >
                    <span className={styles.time}>
                      {formatHMS(c.startMs)}~{formatHMS(c.endMs)}
                    </span>
                    <span
                      className={styles.dot}
                      style={{ background: DOT[c.cls] }}
                    />
                    <span className={styles.app}>
                      {c.appName}
                      {c.confirmed && (
                        <img src={circleCheck} alt="직접 확인함" width={12} />
                      )}
                    </span>
                    <span className={styles.dur}>
                      {formatPreciseDuration(c.seconds)}
                    </span>
                  </div>
                ))}
            </div>
          ) : (
            <div key={r.key} className={styles.item}>
              <span className={styles.time}>
                {formatHMS(r.startMs)}~{formatHMS(r.endMs)}
              </span>
              <span className={styles.dot} style={{ background: DOT[r.cls] }} />
              <span className={styles.app}>
                {r.appName}
                {r.confirmed && (
                  <img src={circleCheck} alt="직접 확인함" width={12} />
                )}
              </span>
              <span className={styles.dur}>
                {formatPreciseDuration(r.seconds)}
              </span>
            </div>
          ),
        )}
      </div>
    </section>
  )
}
