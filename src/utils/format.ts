import type { StudyType } from '../types'

// 공부 유형 표기(한국어). 결과 화면 lead 줄과 기록 화면들에서 재사용한다.
export const studyTypeLabel: Record<string, string> = {
  CONCENTRATION: '집중 공부',
  LECTURE: '강의',
  READING: '독서',
  CODING: '코딩',
  WRITING: '글쓰기',
  OTHER: '기타',
}

// 세션 시작 시각 표기용 "HH:MM" (24시간).
export function formatHM(ms: number): string {
  const d = new Date(ms)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// 시간순 기록 "HH:MM:SS".
export function formatHMS(ms: number): string {
  const d = new Date(ms)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

// 사람이 읽기 좋은 길이 표기. "0분"을 피하려고 1분 미만은 초 단위로.
export function formatKoreanDuration(total: number): string {
  if (total <= 0) return '0초'
  if (total < 60) return `${total}초`
  const m = Math.floor(total / 60)
  const s = total % 60
  if (m < 60) return s > 0 ? `${m}분 ${s}초` : `${m}분`
  const h = Math.floor(m / 60)
  const mm = m % 60
  return mm > 0 ? `${h}시간 ${mm}분` : `${h}시간`
}

// 안전한 유형 라벨(모르는 값이면 raw enum 그대로).
export function studyTypeText(t: StudyType | string): string {
  return studyTypeLabel[t as string] ?? String(t)
}
