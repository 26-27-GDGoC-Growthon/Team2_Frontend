import checkCircle from '../../assets/icons/check-slate.svg'
import chevronDown from '../../assets/icons/chevron-down.svg'
import type { Activity, Classification } from '../../types'
import { formatPreciseDuration } from '../../utils/format'
import { hms, range } from './helpers'
import { LABEL, type FlowGroup, type TimelineRow } from './types'
import styles from '../SessionDetail.module.css'

// 분류별 점 색상 스타일 클래스 매핑. 모듈 CSS를 참조하므로 types가 아닌 여기서 선언
const DOT: Record<Classification, string> = {
  STUDY_ESTIMATED: styles.swStudy,
  DISTRACTION_CANDIDATE: styles.swDist,
  BREAK: styles.swBreak,
  UNKNOWN: styles.swUnknown,
}

interface Props {
  grouped: (TimelineRow | FlowGroup)[]
  timelineCount: number
  selectedId: number | null
  longestId: number | null
  openGroups: string[]
  onSelect: (id: number) => void
  onToggleGroup: (key: string) => void
}

// 시간순 기록 표. 번갈아 사용 묶음은 오른쪽 끝 화살표로 접고 편다
export default function TimelineTable({
  grouped,
  timelineCount,
  selectedId,
  longestId,
  openGroups,
  onSelect,
  onToggleGroup,
}: Props) {
  const activityRow = (a: Activity, child = false) => (
    <button
      key={a.id}
      className={`${styles.trow} ${a.id === selectedId ? styles.trowOn : ''} ${child ? styles.childRow : ''}`}
      aria-pressed={a.id === selectedId}
      onClick={() => onSelect(a.id)}
    >
      <span className={styles.range}>{range(a)}</span>
      <span className={styles.app}>
        {a.appName}
        {longestId === a.id && <span className={styles.tag}>최장 집중</span>}
      </span>
      <span
        className={`${styles.cls} ${a.effectiveClassification === 'UNKNOWN' ? styles.clsOn : ''}`}
      >
        <span className={`${styles.dot} ${DOT[a.effectiveClassification]}`} />
        {LABEL[a.effectiveClassification]}
        {a.userClassification && (
          <img src={checkCircle} alt="직접 확인함" width={12} />
        )}
      </span>
      <span className={styles.dur}>
        {formatPreciseDuration(a.durationSeconds)}
      </span>
    </button>
  )

  return (
    <section aria-label="시간순 기록">
      <div className={styles.listHead}>
        <h2 className={styles.h2}>
          시간순 기록<small>{timelineCount}개 구간</small>
        </h2>
        <span className={styles.legend}>
          <img src={checkCircle} alt="" width={12} />
          직접 확인함
        </span>
      </div>
      {timelineCount === 0 ? (
        <p className={styles.empty}>기록된 활동이 없어요.</p>
      ) : (
        <div className={styles.table}>
          <div className={styles.thead}>
            <span>시간대</span>
            <span>활동</span>
            <span>분류</span>
            <span>시간</span>
            <span />
          </div>
          {grouped.map((row) => {
            if (row.kind === 'break') {
              const b = row.b
              const endedAt = b.endedAt ?? b.startedAt
              return (
                <div
                  key={`b${b.startedAt}`}
                  className={`${styles.trow} ${styles.breakRow}`}
                >
                  <span className={styles.range}>
                    {hms(b.startedAt)}~{hms(endedAt)}
                  </span>
                  <span className={styles.app}>휴식</span>
                  <span className={styles.cls}>
                    <span className={`${styles.dot} ${DOT.BREAK}`} />
                    {LABEL.BREAK}
                  </span>
                  <span className={styles.dur}>
                    {formatPreciseDuration(
                      (new Date(endedAt).getTime() -
                        new Date(b.startedAt).getTime()) /
                        1000,
                    )}
                  </span>
                  <span />
                </div>
              )
            }
            if (row.kind === 'activity') return activityRow(row.a)
            const open = openGroups.includes(row.key)
            return (
              <div key={row.key}>
                <button
                  className={`${styles.trow} ${styles.groupRow} ${open ? styles.groupRowOpen : ''}`}
                  aria-expanded={open}
                  onClick={() => onToggleGroup(row.key)}
                >
                  <span className={styles.range}>
                    {hms(row.startedAt)}~{hms(row.endedAt)}
                  </span>
                  <span className={styles.app}>
                    <span className={styles.appName}>
                      번갈아 사용: {row.names.slice(0, 2).join(', ')}
                      {row.names.length > 2 &&
                        `\u00A0외\u00A0${row.names.length - 2}개`}
                    </span>
                    <span className={styles.tag}>{row.rows.length}구간</span>
                  </span>
                  <span className={styles.cls}>
                    <span className={`${styles.dot} ${DOT[row.cls]}`} />
                    {LABEL[row.cls]}
                  </span>
                  <span className={styles.dur}>
                    {formatPreciseDuration(row.seconds)}
                  </span>
                  <img
                    className={`${styles.go} ${open ? styles.goOpen : ''}`}
                    src={chevronDown}
                    alt={open ? '접기' : '펼치기'}
                    width={12}
                  />
                </button>
                {open && (
                  <div className={styles.groupBody}>
                    {row.rows.map((a) => activityRow(a, true))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
