import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { getAnalysis, getSummary, toDateParam } from '../api/statistics'
import ui from '../components/ui.module.css'
import type { Analysis, AnalysisPeriod, StatsSummary } from '../types'
import { formatKoreanDuration } from '../utils/format'
import styles from './Analytics.module.css'

const PERIODS: {
  key: Exclude<AnalysisPeriod, 'TODAY'>
  label: string
  scope: string
  prev: string
  chart: string
}[] = [
  {
    key: 'WEEK',
    label: '이번 주',
    scope: '이번 주',
    prev: '지난주',
    chart: '요일별 진짜 공부 시간',
  },
  {
    key: 'MONTH',
    label: '이번 달',
    scope: '이번 달',
    prev: '지난 30일',
    chart: '날짜별 진짜 공부 시간',
  },
]
const DOW = ['일', '월', '화', '수', '목', '금', '토']
const DOW_FULL = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일']

const parse = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const addDays = (d: Date, n: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}

// "평균 32분" 같은 첫 딴짓까지의 시간
const firstMinutes = (s: StatsSummary | null) =>
  s?.firstDistraction.averageSeconds != null
    ? Math.max(1, Math.round(s.firstDistraction.averageSeconds / 60))
    : null

// 이전보다 늘었는지, 줄었는지를 말로
function compare(
  cur: number,
  prev: number,
  unit: (n: number) => string,
  hasPrev: boolean,
  prevName: string,
): string {
  if (!hasPrev) return `비교할 ${prevName} 기록이 아직 없어요`
  const diff = cur - prev
  if (diff === 0) return `${prevName}와 같아요`
  return `${prevName}보다 ${unit(Math.abs(diff))} ${diff > 0 ? '늘었어요' : '줄었어요'}`
}

export default function Analytics() {
  const [period, setPeriod] = useState<Exclude<AnalysisPeriod, 'TODAY'>>('WEEK')
  const [data, setData] = useState<Analysis | null>(null)
  const [cur, setCur] = useState<StatsSummary | null>(null)
  const [prev, setPrev] = useState<StatsSummary | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    getAnalysis(period)
      .then(async (a) => {
        if (cancelled) return
        setData(a)
        setError(null)
        const from = parse(a.from)
        const to = parse(a.to)
        const len = Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1
        const [c, p] = await Promise.all([
          getSummary(a.from, a.to).catch(() => null),
          getSummary(
            toDateParam(addDays(from, -len)),
            toDateParam(addDays(from, -1)),
          ).catch(() => null),
        ])
        if (!cancelled) {
          setCur(c)
          setPrev(p)
        }
      })
      .catch((e) => !cancelled && setError(errorMessage(e)))
    return () => {
      cancelled = true
    }
  }, [period])

  const meta = PERIODS.find((p) => p.key === period)!
  const switching = data !== null && data.period !== period

  const chart = useMemo(() => {
    if (!data) return null
    const max = Math.max(0, ...data.days.map((d) => d.studySeconds))
    const maxHours = Math.max(1, Math.ceil(max / 3600))
    const step = maxHours <= 4 ? 1 : Math.ceil(maxHours / 4)
    const ticks: number[] = []
    for (let h = 0; h <= maxHours; h += step) ticks.push(h)
    if (ticks[ticks.length - 1] < maxHours)
      ticks.push(ticks[ticks.length - 1] + step)
    const top = ticks[ticks.length - 1]
    return {
      top,
      ticks,
      topIndex:
        max > 0 ? data.days.findIndex((d) => d.studySeconds === max) : -1,
    }
  }, [data])

  // 시간대 버킷을 1시간 단위 24칸으로 펼친다(버킷의 횟수를 그 시간대에 고르게 나눈다)
  const hours = useMemo(() => {
    const h = Array<number>(24).fill(0)
    for (const b of data?.timeOfDay ?? []) {
      const end = b.endHour > b.startHour ? b.endHour : 24
      const span = Math.max(1, end - b.startHour)
      for (let x = b.startHour; x < end && x < 24; x++) h[x] += b.count / span
    }
    return h
  }, [data])

  if (error && !data) return <p className={ui.error}>{error}</p>
  if (!data || !chart) return <p>불러오는 중…</p>

  const hasPrev =
    data.studySeconds.previous > 0 || data.distractionCount.previous > 0
  const dense = data.days.length > 7
  const first = firstMinutes(cur)
  const firstPrev = firstMinutes(prev)
  const hourMax = Math.max(0, ...hours)
  const peakHour = hourMax > 0 ? hours.indexOf(hourMax) : -1
  const appMax = Math.max(1, ...data.apps.map((a) => a.seconds))
  const longest = data.days.reduce(
    (best, d) => (d.studySeconds > best.studySeconds ? d : best),
    data.days[0],
  )
  const heat = (v: number) =>
    v <= 0
      ? 'var(--zinc-100)'
      : `rgba(217, 140, 74, ${0.25 + 0.75 * (v / hourMax)})`
  const dayLabel = (iso: string) => DOW[parse(iso).getDay()]

  return (
    <div className={`${styles.wrap} ${switching ? styles.busy : ''}`}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>습관 분석</h1>
          <p className={styles.sub}>
            AI가 공부와 딴짓으로 나눈 기록을 바탕으로 보여 줘요
          </p>
        </div>
        <div className={styles.seg} role="group" aria-label="분석 기간">
          {PERIODS.map((p) => (
            <button
              key={p.key}
              className={`${styles.segBtn} ${p.key === period ? styles.segOn : ''}`}
              aria-pressed={p.key === period}
              onClick={() => setPeriod(p.key)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <p className={ui.error} role="alert">
          {error}
        </p>
      )}

      <section className={styles.cards} aria-label="요약">
        <div className={styles.card}>
          <div className={styles.cardLabel}>{meta.scope} 진짜 공부</div>
          <div className={`${styles.cardValue} ${styles.green}`}>
            {formatKoreanDuration(data.studySeconds.current)}
          </div>
          <div className={styles.cardSub}>
            {compare(
              data.studySeconds.current,
              data.studySeconds.previous,
              formatKoreanDuration,
              hasPrev,
              meta.prev,
            )}
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>첫 딴짓까지</div>
          <div className={styles.cardValue}>
            {first !== null ? `평균 ${first}분` : '—'}
          </div>
          <div className={styles.cardSub}>
            {first !== null && firstPrev !== null
              ? compare(first, firstPrev, (n) => `${n}분`, true, meta.prev)
              : first !== null
                ? `비교할 ${meta.prev} 기록이 아직 없어요`
                : '딴짓이 없었어요'}
          </div>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>딴짓</div>
          <div className={styles.cardValue}>
            {data.distractionCount.current}번
          </div>
          <div className={styles.cardSub}>
            {compare(
              data.distractionCount.current,
              data.distractionCount.previous,
              (n) => `${n}번`,
              hasPrev,
              meta.prev,
            )}
          </div>
        </div>
      </section>

      <div className={styles.row}>
        <section className={styles.panel} aria-label={meta.chart}>
          <div className={styles.panelHead}>
            <h2 className={styles.h2}>{meta.chart}</h2>
            <Link to="/history" className={styles.more}>
              날짜별 기록 ›
            </Link>
          </div>
          <div className={styles.plot}>
            {chart.ticks.map((h) => (
              <div
                key={h}
                className={styles.grid}
                style={{ bottom: `${(h / chart.top) * 100}%` }}
              >
                <span className={styles.gridLabel}>
                  {h === 0 ? '0' : `${h}시간`}
                </span>
                <span className={styles.gridLine} />
              </div>
            ))}
            <div className={styles.cols}>
              {data.days.map((d, i) => {
                const h = (d.studySeconds / (chart.top * 3600)) * 100
                const isTop = i === chart.topIndex
                return (
                  <div
                    key={d.date}
                    className={styles.col}
                    title={`${parse(d.date).getMonth() + 1}/${parse(d.date).getDate()} · ${formatKoreanDuration(d.studySeconds)}`}
                  >
                    <div className={styles.barBox} style={{ height: `${h}%` }}>
                      {isTop && !dense && (
                        <span className={styles.topValue}>
                          {formatKoreanDuration(d.studySeconds)}
                        </span>
                      )}
                      <div className={styles.bar} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          <div className={styles.xrow}>
            {data.days.map((d, i) => {
              const isToday = i === data.days.length - 1
              const show = !dense || i % 5 === 0 || isToday
              return (
                <span
                  key={d.date}
                  className={`${styles.xcell} ${isToday ? styles.xToday : ''}`}
                >
                  {show ? (dense ? `${parse(d.date).getDate()}` : dayLabel(d.date)) : ''}
                </span>
              )
            })}
          </div>
        </section>

        <section className={styles.panel} aria-label="딴짓으로 많이 연 앱">
          <div className={styles.panelHead}>
            <h2 className={styles.h2}>딴짓으로 많이 연 앱</h2>
          </div>
          {data.apps.length === 0 ? (
            <p className={styles.empty}>
              {meta.scope} 딴짓으로 기록된 앱이 없어요.
            </p>
          ) : (
            <ul className={styles.apps}>
              {data.apps.slice(0, 5).map((a) => (
                <li key={a.appName} className={styles.app}>
                  <span className={styles.appName}>{a.appName}</span>
                  <span className={styles.appTime}>
                    {Math.max(1, Math.round(a.seconds / 60))}분
                  </span>
                  <span className={styles.appTrack} aria-hidden="true">
                    <span style={{ width: `${(a.seconds / appMax) * 100}%` }} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className={styles.panel} aria-label="자주 딴짓하는 시간대">
        <div className={styles.panelHead}>
          <h2 className={styles.h2}>자주 딴짓하는 시간대</h2>
          <span className={styles.legendBar} aria-hidden="true">
            적음
            <i style={{ background: 'rgba(217,140,74,0.25)' }} />
            <i style={{ background: 'rgba(217,140,74,0.6)' }} />
            <i style={{ background: 'rgba(217,140,74,1)' }} />
            많음
          </span>
        </div>
        {data.timeOfDayTotal === 0 ? (
          <p className={styles.empty}>
            최근 {data.timeOfDayWeeks}주 동안 딴짓으로 기록된 시간이 없어요.
          </p>
        ) : (
          <>
            <div className={styles.heat} role="img" aria-label="시간대별 딴짓 횟수">
              {hours.map((v, i) => (
                <span
                  key={i}
                  className={styles.heatCell}
                  style={{ background: heat(v) }}
                  title={`${i}시 · ${Math.round(v * 10) / 10}번`}
                />
              ))}
            </div>
            <div className={styles.heatAxis}>
              {[0, 6, 12, 18].map((h) => (
                <span key={h} style={{ left: `${(h / 24) * 100}%` }}>
                  {h}시
                </span>
              ))}
            </div>
            {peakHour >= 0 && (
              <p className={styles.tip}>
                <b>{peakHour}시</b> 무렵에 딴짓이 가장 많아요. 이 시간 전에 짧게 쉬어 보세요.
              </p>
            )}
          </>
        )}
        {longest && longest.studySeconds > 0 && (
          <div className={styles.best}>
            <div className={styles.bestLabel}>
              {meta.scope} 가장 오래 공부한 날
            </div>
            <div className={styles.bestValue}>
              {DOW_FULL[parse(longest.date).getDay()]} ·{' '}
              {formatKoreanDuration(longest.studySeconds)}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
