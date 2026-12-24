import { api } from './client'
import type { Analysis, AnalysisPeriod, StatsSummary } from '../types'

// 공부 습관 분석(요일별 공부 시간, 시간대별 딴짓, 앱별 딴짓 등)
export const getAnalysis = (period: AnalysisPeriod) =>
  api
    .get<Analysis>('/api/statistics/analysis', {
      params: { period, zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    })
    .then((r) => r.data)

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

// 로컬 날짜를 YYYY-MM-DD로(통계 API의 from/to)
export const toDateParam = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

// 기간 요약(오늘 카드의 바와 "첫 딴짓까지" 평균)
export const getSummary = (from: string, to: string) =>
  api
    .get<StatsSummary>('/api/statistics/summary', { params: { from, to, zone: zone() } })
    .then((r) => r.data)
