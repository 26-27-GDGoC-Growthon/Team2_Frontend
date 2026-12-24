import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { getStatistics, type PeriodStats } from '../api/statistics'
import { formatKoreanDuration } from '../utils/format'
import styles from './Analytics.module.css'

// 기간 프리셋(간소판은 최근 7일/30일 두 개만).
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
  return {
    from: toYmd(start),
    to,
    label: range === 'week' ? '최근 7일' : '최근 30일',
  }
}

const DOW = ['일', '월', '화', '수', '목', '금', '토']

// 통계 간소판. 기간 토글, 요약 3카드, 일별 Bar 차트, 분류 비율 Pie 차트.
// UNKNOWN은 과도기 상태라 UI에 노출하지 않는다(기존과 동일 방침).
export default function Analytics() {
  const [range, setRange] = useState<Range>('week')
  const [stats, setStats] = useState<PeriodStats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // range 변경 핸들러에서 loading, error 세팅. effect 안의 동기 setState 경고 회피.
  function handleRangeChange(next: Range) {
    if (next === range) return
    setRange(next)
    setLoading(true)
    setError(null)
  }

  useEffect(() => {
    const { from, to } = rangeDates(range)
    getStatistics(from, to)
      .then((data) => {
        setStats(data)
        setError(null)
      })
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

  // 일별 차트 데이터. X축 라벨은 주간일 땐 요일, 월간일 땐 날짜.
  const dailyData = useMemo(() => {
    if (!stats) return []
    return stats.daily.map((d) => {
      const date = new Date(d.date + 'T00:00:00')
      return {
        label: range === 'week' ? DOW[date.getDay()] : String(date.getDate()),
        date: d.date,
        studySeconds: d.studySeconds,
        distractionSeconds: d.distractionSeconds,
      }
    })
  }, [stats, range])

  // 공부 비율 공식. 공부 / (공부 + 딴짓 + 휴식) × 100 ( 방식, UNKNOWN 제외).
  const denom =
    (stats?.totalStudySeconds ?? 0) +
    (stats?.totalDistractionSeconds ?? 0) +
    (stats?.totalBreakSeconds ?? 0)
  const studyRatio =
    stats && denom > 0
      ? Math.round((stats.totalStudySeconds / denom) * 100)
      : 0

  // 분류 비율 파이에 쓸 3 조각. 값이 0인 조각은 제거.
  const pieData = useMemo(() => {
    if (!stats) return []
    return [
      {
        name: '공부',
        value: stats.totalStudySeconds,
        color: 'var(--cls-study)',
      },
      {
        name: '딴짓',
        value: stats.totalDistractionSeconds,
        color: 'var(--cls-distraction)',
      },
      {
        name: '휴식',
        value: stats.totalBreakSeconds,
        color: 'var(--cls-break)',
      },
    ].filter((p) => p.value > 0)
  }, [stats])

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>통계</h1>
        <div className={styles.toggle} role="tablist">
          <button
            className={
              range === 'week'
                ? `${styles.toggleBtn} ${styles.active}`
                : styles.toggleBtn
            }
            onClick={() => handleRangeChange('week')}
            role="tab"
            aria-selected={range === 'week'}
          >
            최근 7일
          </button>
          <button
            className={
              range === 'month'
                ? `${styles.toggleBtn} ${styles.active}`
                : styles.toggleBtn
            }
            onClick={() => handleRangeChange('month')}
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
              <div className={`${styles.cardValue} ${styles.valueGreen}`}>
                {studyRatio}%
              </div>
              <div className={styles.cardMeta}>휴식 포함 계산</div>
            </div>
            <div className={styles.card}>
              <div className={styles.cardLabel}>세션 수</div>
              <div className={styles.cardValue}>{stats.sessionCount}회</div>
              <div className={styles.cardMeta}>이 기간 동안</div>
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.h2}>일별 공부 시간</h2>
            {dailyData.length === 0 ? (
              <p className={styles.empty}>기록이 없어요.</p>
            ) : (
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={dailyData}
                    margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                  >
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: 'var(--zinc-500)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--zinc-500)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => {
                        if (v >= 3600) return `${Math.floor(v / 3600)}h`
                        if (v >= 60) return `${Math.floor(v / 60)}m`
                        return `${v}s`
                      }}
                    />
                    <Tooltip
                      formatter={(v, name) => [
                        formatKoreanDuration(Number(v)),
                        String(name) === 'studySeconds' ? '공부' : '딴짓',
                      ]}
                      labelFormatter={(_, payload) =>
                        payload?.[0]?.payload?.date ?? ''
                      }
                      contentStyle={{
                        fontSize: 12,
                        border: '1px solid var(--zinc-200)',
                        borderRadius: 8,
                      }}
                    />
                    <Bar
                      dataKey="studySeconds"
                      stackId="total"
                      fill="var(--cls-study)"
                    />
                    <Bar
                      dataKey="distractionSeconds"
                      stackId="total"
                      fill="var(--cls-distraction)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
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

          <section className={styles.section}>
            <h2 className={styles.h2}>분류 비율</h2>
            {denom === 0 || pieData.length === 0 ? (
              <p className={styles.empty}>기록이 없어요.</p>
            ) : (
              <div className={styles.pieWrap}>
                <div className={styles.pieChart}>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={90}
                        paddingAngle={2}
                      >
                        {pieData.map((p) => (
                          <Cell key={p.name} fill={p.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v, name) => [
                          formatKoreanDuration(Number(v)),
                          name,
                        ]}
                        contentStyle={{
                          fontSize: 12,
                          border: '1px solid var(--zinc-200)',
                          borderRadius: 8,
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className={styles.pieLegend}>
                  {pieData.map((p) => (
                    <span key={p.name} className={styles.pieLegendItem}>
                      <span
                        className={styles.pieDot}
                        style={{ background: p.color }}
                      />
                      {p.name} {formatKoreanDuration(p.value)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
