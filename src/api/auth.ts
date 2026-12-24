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

// 서버가 켜 둔 소셜 로그인 제공자 목록. 하나도 없으면 로그인 화면에 소셜 버튼이 뜨지 않는다
export const listOAuthProviders = () =>
  api
    .get<{ provider: string }[]>('/api/auth/oauth/providers')
    .then((r) => r.data.map((p) => p.provider))
    .catch(() => [] as string[])

// 소셜 로그인 성공 뒤 서버가 리다이렉트로 돌려준 일회용 코드를 토큰으로 바꾼다
export const exchangeOAuthCode = (code: string) =>
  api
    .post<TokenResponse>('/api/auth/oauth/exchange', { code })
    .then((r) => r.data)

// 닉네임으로 가입한 이메일을 찾는다(가려진 주소만 돌려준다)
export const findEmail = (nickname: string) =>
  api
    .post<{ emails: string[] }>('/api/auth/find-email', { nickname })
    .then((r) => r.data.emails)

// 이메일과 닉네임이 맞으면 새 비밀번호로 바꾼다
export const resetPassword = (
  email: string,
  nickname: string,
  newPassword: string,
) =>
  api
    .post('/api/auth/reset-password', { email, nickname, newPassword })
    .then(() => undefined)

// 서버가 비밀번호 재설정 메일을 보낼 수 있는지(없으면 이메일+닉네임 확인 방식). 실패하면 false
export const getMailEnabled = () =>
  api
    .get<{ mailEnabled: boolean }>('/api/auth/recovery-options')
    .then((r) => r.data.mailEnabled)
    .catch(() => false)

// 재설정 링크를 메일로 보낸다. 가입 여부와 관계없이 같은 응답이다
export const forgotPassword = (email: string) =>
  api.post('/api/auth/forgot-password', { email }).then(() => undefined)

// 메일 링크의 토큰으로 새 비밀번호를 정한다
export const resetPasswordWithToken = (token: string, newPassword: string) =>
  api
    .post('/api/auth/reset-password/token', { token, newPassword })
    .then(() => undefined)
