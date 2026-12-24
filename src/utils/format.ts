import type { Classification, StudyType } from '../types'

// 공부 유형 표기(한국어). 결과 화면 lead 줄과 기록 화면들에서 재사용한다
// 키는 백엔드 StudyType enum과 1:1. 순서는 자주 쓰는 것부터, CUSTOM은 '직접 설정'이라 마지막
export const studyTypeLabel: Record<string, string> = {
  PROGRAMMING: '프로그래밍',
  ONLINE_LECTURE: '온라인 강의',
  DOCUMENT_WRITING: '문서 작성',
  EXAM_PREPARATION: '시험 준비',
  READING: '독서',
  CUSTOM: '직접 설정',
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

// 남은 시간 "mm:ss" 표기(페어링 코드 카운트다운 등)
// 참조 디자인의 포맷과 동일하게 맞춘다
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// 타이머용 "H:MM:SS" 또는 "MM:SS". 한 시간을 넘기면 시간 자리를 붙인다
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(ss)}` : `${pad(m)}:${pad(ss)}`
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

// 공부 목적을 비워 두고 시작하면 공부 유형 이름을 기본 목적으로 쓴다
export function defaultGoal(type: StudyType): string {
  return studyTypeLabel[type]
}

// Chrome 사이트는 appId가 site:로 시작하거나 appName이 도메인 모양. 그 경우 정확한 사이트 이름 대신 분류명으로 표시
const DOMAIN_NAME = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/

// 그래프와 기록에 노출할 이름. 사이트는 공부/딴짓 분류명, 일반 프로그램은 appName 그대로
export function displayName(a: {
  appId?: string
  appName: string
  effectiveClassification: Classification
}): string {
  const isSite =
    a.appId !== undefined
      ? a.appId.startsWith('site:')
      : DOMAIN_NAME.test(a.appName)
  if (!isSite) return a.appName
  if (a.effectiveClassification === 'STUDY_ESTIMATED') return '공부'
  if (a.effectiveClassification === 'DISTRACTION_CANDIDATE') return '딴짓'
  return 'Chrome'
}

// 초 단위까지 정확히. 1분 미만은 "8초", 1시간 미만은 "2분 30초", 그 이상은 "1시간 32분"
export function formatPreciseDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  if (s < 60) return `${s}초`
  if (s < 3600)
    return s % 60 === 0 ? `${s / 60}분` : `${Math.floor(s / 60)}분 ${s % 60}초`
  return formatKoreanDuration(s)
}

// 기존 ISO 시각에서 날짜는 남기고 시·분만 'HH:MM'으로 교체한다. 구간 편집용
export function withTime(iso: string, hm: string): string {
  const d = new Date(iso)
  const [h, m] = hm.split(':').map((s) => Number(s))
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}

// StudySession의 accumulatedBreakSeconds/currentBreakStartedAt이 백엔드에서 안 올 수도 있어 옵셔널로 받는다
export function studySecondsOf(
  s: {
    startedAt: string
    endedAt: string | null
    accumulatedBreakSeconds?: number | null
    currentBreakStartedAt?: string | null
  },
  now: number,
): number {
  const end = s.endedAt ? new Date(s.endedAt).getTime() : now
  const total = (end - new Date(s.startedAt).getTime()) / 1000
  const openBreak = s.currentBreakStartedAt
    ? (end - new Date(s.currentBreakStartedAt).getTime()) / 1000
    : 0
  return Math.max(0, total - (s.accumulatedBreakSeconds ?? 0) - Math.max(0, openBreak))
}
