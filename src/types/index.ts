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
  aiConsent: boolean  // AI 분류 동의 여부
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
accumulatedBreakSeconds?: number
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

/*여기부터는 기기관련 타입 정의입니다. */

// 기기 플랫폼. Helper(PC)와 휴대폰 둘 다 같은 Device로 다룬다.
export type DevicePlatform = 'MACOS' | 'WINDOWS' | 'IOS' | 'ANDROID'

// 휴대폰 움직임 센서의 권한 상태(iOS는 사용자가 터치로 명시 허용해야 함)
export type SensorState = 'GRANTED' | 'DENIED' | 'UNSUPPORTED'

// 기기 상태. CONNECTED는 지금 열려 있고 하트비트가 도는 상태.
export type DeviceStatus = 'CONNECTED' | 'DISCONNECTED'

// 페어링 종류(PC Helper용 / 휴대폰용). 둘은 따로 관리되고 서로의 코드를 쓸 수 없다.
export type PairingKind = 'DESKTOP' | 'PHONE'

// 사용자 계정에 연결된 기기 1건. Helper 버전과 마지막 접속 시각이 상태 판단에 쓰인다.
export interface Device {
  id: number
  platform: DevicePlatform
  deviceName: string
  helperVersion?: string | null
  status: DeviceStatus
  createdAt: string
  lastSeenAt?: string | null
  // 휴대폰 화면이 꺼진(잠긴) 시각. 뒤집기 팝업이 잠긴 휴대폰을 자동 시작 흐름으로 처리할 때 사용
  hiddenAt?: string | null
  // Helper가 Chrome 사이트를 읽을 수 있는지. DENIED면 macOS 자동화 권한 미허용 안내를 띄운다
  siteReadStatus?: 'OK' | 'DENIED' | 'ERROR' | null
}

// 일회용 페어링 코드. 10분 지나면 자동으로 무효.
export interface Pairing {
  code: string
  kind: PairingKind
  expiresAt: string
}

// 휴대폰 플랫폼 판별 유틸. 이후 해당 함수를 재사용.
export function isPhonePlatform(p: DevicePlatform): boolean {
  return p === 'IOS' || p === 'ANDROID'
}

// 세션 안에서 가진 휴식 구간. endedAt이 null이면 아직 쉬는 중
export interface StudyBreak {
  id: number
  startedAt: string
  endedAt: string | null
  reason?: string | null
}

// 홈/분석에서 쓰는 비교 기간 지시자
export type AnalysisPeriod = 'TODAY' | 'WEEK' | 'MONTH'

// 전후 기간 대조를 위한 쌍
export interface Compared {
  current: number
  previous: number
}

// 참조 코드 호환 분석 응답. Team2 현 백엔드에서는 timeOfDay/apps는 빈 값으로 채움
export interface Analysis {
  period: AnalysisPeriod
  zone: string
  from: string
  to: string
  days: { date: string; studySeconds: number; distractionCount: number }[]
  studySeconds: Compared
  distractionCount: Compared
  avgFocusSeconds: Compared
  completedSessions: number
  avgSessionSeconds: number
  timeOfDay: { label: string; startHour: number; endHour: number; count: number }[]
  timeOfDayTotal: number
  timeOfDayWeeks: number
  apps: { appName: string; count: number; seconds: number }[]
  appsTotal: number
  // 개별 딴짓 후보 활동 수(distractionCount는 딴짓 흐름 횟수)
  distractionActivityCount?: number
}

// 일별이 아닌 기간 요약. 오늘 카드 바/범례와 "첫 딴짓까지" 평균에 쓰인다
export interface StatsSummary {
  sessionCount: number
  totalSessionSeconds: number
  estimatedStudySeconds: number
  confirmedStudySeconds: number
  distractionCandidateSeconds: number
  confirmedDistractionSeconds: number
  breakSeconds: number
  // 이어지는 딴짓 기록을 하나로 묶은 발생 횟수
  distractionCount: number
  firstDistraction: {
    averageSeconds: number | null
    sessionsWithDistraction: number
    sessionsWithoutDistraction: number
  }
  // 개별 딴짓 후보 활동 수(distractionCount는 딴짓 흐름 횟수)
  distractionActivityCount?: number
}

// 참조 코드 호환 알림/보관 설정. Team2 백엔드에 해당 엔드포인트가 아직 없어
// 프런트에서 로컬 스텁으로 제공하고, 이후 백엔드가 붙으면 실 API로 교체한다
export interface NotificationSettings {
  enabled: boolean
  firstAlertSeconds: number
  repeatAlertSeconds: number
  // 끝난 기록 보관 개월 수. 0이면 계속 보관
  retentionMonths: number
  // 프로그램 이름 AI 판단 동의(기본 꺼짐). 가입할 때 받는다
  programCheckConsent: boolean
  programCheckConsentAt: string | null
  // 소셜 로그인으로 새로 만든 계정이 AI 판단 동의 화면을 아직 거치지 않았다
  consentPending: boolean
  // 애매한 경우의 페이지 제목 AI 판단 동의(기본 꺼짐). 가입할 때 받는다
  contentCheckConsent: boolean
  contentCheckConsentAt: string | null
}
