import arrowDown from '../../assets/icons/arrow-down-slate.svg'
import { formatKoreanDuration } from '../../utils/format'
import { mins } from './helpers'
import styles from '../SessionDetail.module.css'

export interface ProgramRow {
  name: string
  count: number | null
  sec: number
  cls: string
}

interface Props {
  rows: ProgramRow[]
  rowsTotal: number
  activitiesCount: number
}

// 프로그램과 휴식에 쓴 시간 테이블. 시간 내림차순
export default function ProgramsTable({
  rows,
  rowsTotal,
  activitiesCount,
}: Props) {
  return (
    <section className={styles.programs} aria-label="프로그램과 휴식에 쓴 시간">
      <div className={styles.pHead}>
        <h2 className={styles.h2}>프로그램과 휴식에 쓴 시간</h2>
        <span className={styles.pNote}>이번 공부 전체 기준</span>
      </div>
      {rows.length === 0 ? (
        <p className={styles.empty}>기록이 없어요.</p>
      ) : (
        <div className={styles.ptable}>
          <div className={`${styles.prow} ${styles.prowHead}`}>
            <span>활동</span>
            <span>분류</span>
            <span className={styles.right}>횟수</span>
            <span className={styles.right}>비중</span>
            <span className={styles.right}>
              시간
              <img
                className={styles.sortIcon}
                src={arrowDown}
                alt="시간 내림차순"
                width={9}
              />
            </span>
          </div>
          {rows.map((r) => (
            <div key={r.name} className={styles.prow}>
              <span className={styles.pname}>{r.name}</span>
              <span className={styles.pcls}>{r.cls}</span>
              <span className={styles.pnum}>
                {r.count === null ? '—' : `${r.count}번`}
              </span>
              <span className={styles.pnum}>
                {rowsTotal > 0 ? ((r.sec / rowsTotal) * 100).toFixed(1) : '0.0'}
                %
              </span>
              <span className={styles.ptime}>{mins(r.sec)}</span>
            </div>
          ))}
          <div className={`${styles.prow} ${styles.prowTotal}`}>
            <span>합계</span>
            <span />
            <span
              className={styles.pnum}
              style={{ color: 'var(--slate-950)', fontWeight: 600 }}
            >
              {activitiesCount}번
            </span>
            <span
              className={styles.pnum}
              style={{ color: 'var(--slate-950)', fontWeight: 600 }}
            >
              100%
            </span>
            <span className={styles.ptime}>
              {formatKoreanDuration(rowsTotal)}
            </span>
          </div>
        </div>
      )}
    </section>
  )
}
