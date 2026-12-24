import { api } from './client'

// 하루치 집계. UNKNOWN은 서버가 내려주더라도 UI에서 쓰지 않지만,
// 응답 타입에는 포함(혹시 내려오면 타입 안전성 유지).
export interface DailyStat {
  date: string              // YYYY-MM-DD
  studySeconds: number
  distractionSeconds: number
  unknownSeconds: number
  breakSeconds: number
  sessionCount: number
}

// 기간 통계 응답. 요약 카드·분류 비율은 total* 필드로, 일별 막대는 daily로.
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

// 기간 통계. from·to는 YYYY-MM-DD(포함 범위).
export async function getStatistics(from: string, to: string): Promise<PeriodStats> {
  const res = await api.get<PeriodStats>('/api/statistics', { params: { from, to } })
  return res.data
}
