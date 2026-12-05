// 공부 유형. 분류 규칙이 이 값마다 따로 적용됨.
export type StudyType =
  'PROGRAMMING' | 'ONLINE_LECTURE' | 'DOCUMENT_WRITING' | 'EXAM_PREPARATION' | 'READING' | 'CUSTOM'

// 공부 세션 상태 (진행 / 휴식 / 종료)
export type SessionStatus = 'RUNNING' | 'PAUSED' | 'COMPLETED'

// 활동 한 건의 분류: 공부로 추정 / 딴짓 후보 / 확인 필요 / 휴식
export type Classification = 'STUDY_ESTIMATED' | 'DISTRACTION_CANDIDATE' | 'UNKNOWN' | 'BREAK'

// 로그인한 사용자 기본 정보
export interface User {
  id: number
  email: string
  nickname: string
  /** 소셜 로그인 프로필 사진(없을 수 있음) */
  avatarUrl?: string | null
}

// 로그인/회원가입/토큰 갱신 공통 응답
export interface TokenResponse {
  accessToken: string
  refreshToken: string
  expiresInSeconds: number
  user: User
}

// 공부 세션 하나의 상태. 사용자당 RUNNING/PAUSED는 1개까지만.
export interface StudySession {
  id: number
  goal: string
  studyType: StudyType
  status: SessionStatus // 1개까지만!
  startedAt: string
  endedAt: string | null
  accumulatedBreakSeconds: number
  currentBreakStartedAt: string | null
  serverTime: string
  distractionCount: number
  unknownCount: number
  memo: string | null
}

// 딴짓 이유 — 세션 종료 후 사용자가 직접 고르거나 Helper 팝업에서 선택
export type DistractionReason = 'BORED' | 'STUCK' | 'TIRED' | 'SEARCHING_RESOURCES' | 'OTHER'

// 활동 기록 하나. auto/user/effective 세 가지 분류를 들고 있어 사용자 수정이 우선됨.
export interface Activity {
  id: number
  eventId: string
  appId: string
  appName: string
  startedAt: string
  endedAt: string
  durationSeconds: number
  autoClassification: Classification
  userClassification: Classification | null
  effectiveClassification: Classification
  reason: string | null
  version: number
  distractionReason: DistractionReason | null
  customReason: string | null
  episodeId?: number | null
}

// 서버가 에러 상황에 돌려주는 공통 형식
export interface ApiError {
  code: string
  message: string
}
