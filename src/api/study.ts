import axios from 'axios'
import { api } from './client'
import type { Activity, Classification, StudySession,StudyType, StudyBreak } from '../types'
// 공부 세션 관련 서버 호출을 한자리에 모은다.

export interface StartSessionBody {
  goal: string
  studyType: StudySession['studyType']
}

export async function startSession(body: StartSessionBody): Promise<StudySession> {
  const res = await api.post<StudySession>('/api/study-sessions', body)
  return res.data
}

// 참조 프런트와 호출 시그니처를 맞추기 위한 얇은 wrapper
export function createSession(goal: string, studyType: StudySession['studyType']): Promise<StudySession> {
  return startSession({ goal, studyType })
}

// "공부를 시작합니다" 체크 화면을 보여 주는 동안 흐른 시간이 공부 시간에 들어가지 않게
// 체크가 끝나는 순간 서버의 시작 시각을 지금으로 다시 맞춘다
export async function restartSessionClock(sessionId: number): Promise<StudySession> {
  const res = await api.post<StudySession>(`/api/study-sessions/${sessionId}/restart-clock`)
  return res.data
}

export async function getActiveSession(): Promise<StudySession | null> {
  try {
    const res = await api.get<StudySession>('/api/study-sessions/active')
    return res.data
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 404) return null
    throw err
  }
}

// 특정 세션 하나 조회. 진행 화면에서 폴링으로 반복 호출한다.
export async function getSession(sessionId: number): Promise<StudySession> {
  const res = await api.get<StudySession>(`/api/study-sessions/${sessionId}`)
  return res.data
}

// 세션에 쌓인 활동 기록. Helper가 보낸 포커스 기록들이다.
// 참조 프런트의 함수명과 맞춘 alias
export const listActivities = (sessionId: number) => getActivities(sessionId)

export async function getActivities(sessionId: number): Promise<Activity[]> {
  const res = await api.get<Activity[]>(`/api/study-sessions/${sessionId}/activities`)
  return res.data
}

// 휴식 시작 — 서버가 상태를 PAUSED로 바꾸고 currentBreakStartedAt을 세팅한다.
export async function pauseSession(sessionId: number): Promise<StudySession> {
  const res = await api.post<StudySession>(`/api/study-sessions/${sessionId}/pause`)
  return res.data
}

// 휴식 끝 — 누적 휴식 시간은 서버가 알아서 계산해 넣는다.
export async function resumeSession(sessionId: number): Promise<StudySession> {
  const res = await api.post<StudySession>(`/api/study-sessions/${sessionId}/resume`)
  return res.data
}

// 세션 종료 — 상태 COMPLETED로 바뀌고 endedAt이 채워진다.
export async function endSession(sessionId: number): Promise<StudySession> {
  const res = await api.post<StudySession>(`/api/study-sessions/${sessionId}/complete`)
  return res.data
}

// 참조 프런트와 함수명을 맞춘 alias. endedAgoMs를 넘기면 "몇 ms 전에 끝난 걸로 처리"된다
export const completeSession = (id: number, endedAgoMs = 0) =>
  api
    .post<StudySession>(
      `/api/study-sessions/${id}/complete`,
      endedAgoMs > 0 ? { endedAgoMs } : undefined,
    )
    .then((r) => r.data)

// 세션 필드 업데이트(범용 PATCH). 지금은 메모만 쓰지만 기존처럼 일반 PATCH로 열어 둬서
// 앞으로 다른 세션 필드도 같은 함수로 수정하도록.
// 세션의 메모, 공부 목적, 공부 유형을 고친다. 활동 기록과 시간은 바꾸지 않는다
// 세션의 메모, 공부 목적, 공부 유형을 고친다. 활동 기록과 시간은 바꾸지 않는다
export async function updateSession(
  id: number,
  payload: { memo?: string; goal?: string; studyType?: StudyType },
): Promise<StudySession> {
  const { data } = await api.patch<StudySession>(`/api/study-sessions/${id}`, payload)
  return data
}

// 내 세션 목록(최신순). 서버가 페이징을 지원하면 limit+cursor를 넘겨 받는다.
// 지금은 간소판: limit 50개면 대부분의 사용자 기록을 한 번에 커버.
export async function listSessions(params?: {
  limit?: number
  cursor?: string
}): Promise<StudySession[]> {
  const res = await api.get<StudySession[]>('/api/study-sessions', { params })
  return res.data
}

// 세션의 휴식 구간 목록
export async function listBreaks(sessionId: number): Promise<StudyBreak[]> {
  const res = await api.get<StudyBreak[]>(
    `/api/study-sessions/${sessionId}/breaks`,
  )
  return res.data
}

// 세션과 그에 딸린 모든 기록 삭제
export async function deleteSession(sessionId: number): Promise<void> {
  await api.delete(`/api/study-sessions/${sessionId}`)
}

// 활동 구간의 분류나 시간을 바꾼다
export async function updateActivity(
  sessionId: number,
  activityId: number,
  body: {
    classification?: Classification
    reason?: string
    startedAt?: string
    endedAt?: string
  },
): Promise<Activity> {
  const res = await api.patch<Activity>(
    `/api/study-sessions/${sessionId}/activities/${activityId}`,
    body,
  )
  return res.data
}
