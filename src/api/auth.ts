import { api } from './client'
import type { TokenResponse, User } from '../types'

// 로그인+회원가입+내 정보 조회. 서버 명세와 1:1로 맞춰 두고, 화면에서는 이 함수들만 호출한다.

export interface LoginBody {
  email: string
  password: string
}
export interface SignupBody {
  email: string
  password: string
  nickname: string
}

export async function login(body: LoginBody): Promise<TokenResponse> {
  const res = await api.post<TokenResponse>('/api/auth/login', body)
  return res.data
}

export async function signup(body: SignupBody): Promise<TokenResponse> {
  const res = await api.post<TokenResponse>('/api/auth/signup', body)
  return res.data
}

// 새로고침 뒤 "저장된 토큰이 아직 살아있는지" 확인하는 용도.
export async function me(): Promise<User> {
  const res = await api.get<User>('/api/users/me')
  return res.data
}

// AI 분류 동의 토글. 끄면 서버는 UNKNOWN으로만 분류한다
export async function updateAiConsent(enabled: boolean): Promise<void> {
  await api.post('/api/users/me/ai-consent', { enabled })
}
