import { api } from './client'
import type { Analysis, AnalysisPeriod, StatsSummary } from '../types'

// 하루치 집계. UNKNOWN은 서버가 내려주더라도 UI에서 쓰지 않지만,
// 응답 타입에는 포함(혹시 내려오면 타입 안전성 유지)
export interface DailyStat {
  date: string
  studySeconds: number
  distractionSeconds: number
  unknownSeconds: number
  breakSeconds: number
  sessionCount: number
}

// 기간 통계 응답. 요약 카드/분류 비율은 total* 필드로, 일별 막대는 daily로
export interface PeriodStats {
  from: string
  to: string
  daily: DailyStat[]
  totalStudySeconds: number
  totalDistractionSeconds: number
  totalUnknownSeconds: number
  totalBreakSeconds: number
  sessionCount: number
}

// 기간 통계. from/to는 YYYY-MM-DD(포함 범위)
export async function getStatistics(from: string, to: string): Promise<PeriodStats> {
  const res = await api.get<PeriodStats>('/api/statistics', { params: { from, to } })
  return res.data
}

// 참조 코드와 포맷을 맞춘 어댑터들
// Team2 백엔드가 /api/statistics 하나만 노출하므로, 여기서 PeriodStats를
// 홈/분석 화면이 기대하는 StatsSummary/Analysis 형태로 변환한다
// 세션별 딴짓 횟수와 "첫 딴짓까지" 평균은 백엔드 B 단계에서 서버 집계로 교체한다

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

// 로컬 날짜를 YYYY-MM-DD로
export const toDateParam = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function toSummary(p: PeriodStats): StatsSummary {
  const totalSessionSeconds =
    p.totalStudySeconds + p.totalDistractionSeconds + p.totalUnknownSeconds + p.totalBreakSeconds
  return {
    sessionCount: p.sessionCount,
    totalSessionSeconds,
    estimatedStudySeconds: p.totalStudySeconds,
    confirmedStudySeconds: 0,
    distractionCandidateSeconds: p.totalDistractionSeconds,
    confirmedDistractionSeconds: 0,
    breakSeconds: p.totalBreakSeconds,
    distractionCount: 0,
    firstDistraction: {
      averageSeconds: null,
      sessionsWithDistraction: 0,
      sessionsWithoutDistraction: 0,
    },
  }
}

export async function getSummary(from: string, to: string): Promise<StatsSummary> {
  const p = await getStatistics(from, to)
  return toSummary(p)
}

// AnalysisPeriod -> [from, to, prevFrom, prevTo] (로컬 기준)
function rangeFor(period: AnalysisPeriod): {
  from: Date
  to: Date
  prevFrom: Date
  prevTo: Date
} {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  if (period === 'TODAY') {
    const prev = new Date(today)
    prev.setDate(prev.getDate() - 1)
    return { from: today, to: today, prevFrom: prev, prevTo: prev }
  }
  if (period === 'WEEK') {
    const from = new Date(today)
    from.setDate(from.getDate() - ((from.getDay() + 6) % 7))
    const prevFrom = new Date(from)
    prevFrom.setDate(prevFrom.getDate() - 7)
    const prevTo = new Date(from)
    prevTo.setDate(prevTo.getDate() - 1)
    return { from, to: today, prevFrom, prevTo }
  }
  // MONTH
  const from = new Date(today.getFullYear(), today.getMonth(), 1)
  const prevFrom = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const prevTo = new Date(today.getFullYear(), today.getMonth(), 0)
  return { from, to: today, prevFrom, prevTo }
}

function totalSeconds(p: PeriodStats): number {
  return p.totalStudySeconds + p.totalDistractionSeconds + p.totalUnknownSeconds + p.totalBreakSeconds
}

function avgFocus(p: PeriodStats): number {
  return p.sessionCount > 0 ? Math.round(p.totalStudySeconds / p.sessionCount) : 0
}

export async function getAnalysis(period: AnalysisPeriod): Promise<Analysis> {
  const r = rangeFor(period)
  const [curr, prev] = await Promise.all([
    getStatistics(toDateParam(r.from), toDateParam(r.to)),
    getStatistics(toDateParam(r.prevFrom), toDateParam(r.prevTo)),
  ])
  return {
    period,
    zone: zone(),
    from: curr.from,
    to: curr.to,
    days: curr.daily.map((d) => ({
      date: d.date,
      studySeconds: d.studySeconds,
      distractionCount: 0,
    })),
    studySeconds: { current: curr.totalStudySeconds, previous: prev.totalStudySeconds },
    distractionCount: { current: 0, previous: 0 },
    avgFocusSeconds: { current: avgFocus(curr), previous: avgFocus(prev) },
    completedSessions: curr.sessionCount,
    avgSessionSeconds: curr.sessionCount > 0 ? Math.round(totalSeconds(curr) / curr.sessionCount) : 0,
    timeOfDay: [],
    timeOfDayTotal: 0,
    timeOfDayWeeks: 0,
    apps: [],
    appsTotal: 0,
  }
}
