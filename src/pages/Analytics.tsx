import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { getStatistics, type PeriodStats } from '../api/statistics'
import { formatKoreanDuration } from '../utils/format'
import styles from './Analytics.module.css'

// 기간 프리셋(간소판은 최근 7일/30일 2개만).
type Range = 'week' | 'month'

function toYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function rangeDates(range: Range): { from: string; to: string; label: string } {
  const now = new Date()
  const to = toYmd(now)
  const days = range === 'week' ? 6 : 29
  const start = new Date(now)
  start.setDate(now.getDate() - days)
  return { from: toYmd(start), to, label: range === 'week' ? '최근 7일' : '최근 30일' }
}

const DOW = ['일', '월', '화', '수', '목', '금', '토']

// 통계 간소판: 기간 토글 + 요약 3카드 + 일별 막대 + 분류 비율 바(공부/딴짓/휴식 3종).
// UNKNOWN은 과도기 상태라 UI에 노출하지 않는다(Demo와 동일 방침).
// 차트 라이브러리는 아직 안 쓰고 CSS로만. Step 3.x에서 교체 여지.
export default function Analytics() {
  const [range, setRange] = useState<Range>('week')
  const [stats, setStats] = useState<PeriodStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const { from, to } = rangeDates(range)
    setLoading(true)
    setError(null)
    getStatistics(from, to)
      .then(setStats)
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setError('다시 로그인해 주세요.')
        } else {
          setError('통계를 불러올 수 없어요.')
        }
      })
      .finally(() => setLoading(false))
  }, [range])

  const info = rangeDates(range)

  // 일별 막대의 Y 축 스케일. UNKNOWN을 합산하지 않도록 변경(UI에서 안 그리므로).
  const dailyMax = useMemo(() => {
    if (!stats || stats.daily.length === 0) return 0
    return Math.max(
      ...stats.daily.map((d) => d.studySeconds + d.distractionSeconds + d.breakSeconds),
    )
  }, [stats])

  // 공부 비율 공식: 공부 / (공부 + 딴짓 + 휴식) × 100 (Demo 방식, UNKNOWN 제외).
  const denom =
    (stats?.totalStudySeconds ?? 0) +
    (stats?.totalDistractionSeconds ?? 0) +
    (stats?.totalBreakSeconds ?? 0)
  const studyRatio =
    stats && denom > 0 ? Math.round((stats.totalStudySeconds / denom) * 100) : 0

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>통계</h1>
        <div className={styles.toggle} role="tablist">
          <button
            className={range === 'week' ? `${styles.toggleBtn} ${styles.active}` : styles.toggleBtn}
            onClick={() => setRange('week')}
            role="tab"
            aria-selected={range === 'week'}
          >
            최근 7일
          </button>
          <button
            className={range === 'month' ? `${styles.toggleBtn} ${styles.active}` : styles.toggleBtn}
            onClick={() => setRange('month')}
            role="tab"
            aria-selected={range === 'month'}
          >
            최근 30일
          </button>
        </div>
      </header>

      {error && <p className={styles.error}>{error}</p>}
      {loading && !stats && <p className={styles.loading}>불러오는 중…</p>}

      {stats && (
        <>
          {/* 요약 카드 3개 */}
          <section className={styles.stats}>
            <div className={styles.card}>
              <div className={styles.cardLabel}>총 공부 시간</div>
              <div className={styles.cardValue}>
                {formatKoreanDuration(stats.totalStudySeconds)}
              </div>
              <div className={styles.cardMeta}>{info.label}</div>
            </div>
            <div className={styles.card}>
              <div className={styles.cardLabel}>공부 비율</div>
              <div className={`${styles.cardValue} ${styles.valueGreen}`}>{studyRatio}%</div>
              <div className={styles.cardMeta}>휴식 포함 계산</div>
            </div>
            <div className={styles.card}>
              <div className={styles.cardLabel}>세션 수</div>
              <div className={styles.cardValue}>{stats.sessionCount}회</div>
              <div className={styles.cardMeta}>이 기간 동안</div>
            </div>
          </section>

          {/* 일별 공부 시간 막대 */}
          <section className={styles.section}>
            <h2 className={styles.h2}>일별 공부 시간</h2>
            {stats.daily.length === 0 || dailyMax === 0 ? (
              <p className={styles.empty}>기록이 없어요.</p>
            ) : (
              <div className={styles.bars} role="img" aria-label="일별 공부 시간 막대 차트">
                {stats.daily.map((d) => {
                  const studyPct = (d.studySeconds / dailyMax) * 100
                  const distractionPct = (d.distractionSeconds / dailyMax) * 100
                  const date = new Date(d.date + 'T00:00:00')
                  return (
                    <div key={d.date} className={styles.barCol}>
                      <div
                        className={styles.barWrap}
                        title={`${d.date}: 공부 ${formatKoreanDuration(d.studySeconds)}`}
                      >
                        <div
                          className={styles.barDistraction}
                          style={{ height: `${distractionPct}%` }}
                        />
                        <div className={styles.barStudy} style={{ height: `${studyPct}%` }} />
                      </div>
                      <div className={styles.barLabel}>
                        {range === 'week' ? DOW[date.getDay()] : String(date.getDate())}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            <div className={styles.legend}>
              <span className={styles.legendItem}>
                <span className={styles.swStudy} /> 진짜 공부
              </span>
              <span className={styles.legendItem}>
                <span className={styles.swDistraction} /> 딴짓
              </span>
            </div>
          </section>

          {/* 분류별 비율 바 (공부/딴짓/휴식 3종) */}
          <section className={styles.section}>
            <h2 className={styles.h2}>분류 비율</h2>
            {denom === 0 ? (
              <p className={styles.empty}>기록이 없어요.</p>
            ) : (
              <>
                <RatioBar stats={stats} />
                <div className={styles.ratioLegend}>
                  <span>
                    <span className={styles.swStudy} /> 공부{' '}
                    {formatKoreanDuration(stats.totalStudySeconds)}
                  </span>
                  <span>
                    <span className={styles.swDistraction} /> 딴짓{' '}
                    {formatKoreanDuration(stats.totalDistractionSeconds)}
                  </span>
                  <span>
                    <span className={styles.swBreak} /> 휴식{' '}
                    {formatKoreanDuration(stats.totalBreakSeconds)}
                  </span>
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}

// 분류별 합계를 가로 비율 바로. UNKNOWN은 분모+세그먼트에서 제외.
function RatioBar({ stats }: { stats: PeriodStats }) {
  const total =
    stats.totalStudySeconds + stats.totalDistractionSeconds + stats.totalBreakSeconds
  if (total === 0) return null
  const pct = (v: number) => (v / total) * 100
  return (
    <div className={styles.ratioBar}>
      <span className={styles.segStudy} style={{ width: `${pct(stats.totalStudySeconds)}%` }} />
      <span
        className={styles.segDistraction}
        style={{ width: `${pct(stats.totalDistractionSeconds)}%` }}
      />
      <span className={styles.segBreak} style={{ width: `${pct(stats.totalBreakSeconds)}%` }} />
    </div>
  )
}
