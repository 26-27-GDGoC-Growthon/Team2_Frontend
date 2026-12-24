import axios, { AxiosError } from 'axios'
import { useAuthStore } from '../stores/authStore'

// 모든 서버 호출의 공통 베이스. 개발은 .env.local의 VITE_API_BASE로 백엔드 노트북에 바로 붙고,
// 배포 뒤에는 이 값을 비워 두면 같은 origin으로 가서 vercel.json의 /api rewrites가 받는다.
// SocialLogin이 "소셜 로그인 시작" 전체 주소를 만들 때 쓰는 값
// 트레일링 슬래시가 섞여 들어와도 href에 더블 슬래시가 생기지 않도록 자른다
// production 빌드(Vercel 등 HTTPS 호스팅)에서는 무조건 상대 경로를 쓴다
// HTTPS 페이지에서 HTTP 백엔드를 직접 호출하면 브라우저가 mixed content로 차단하므로
// /api/*는 vercel.json rewrites가 백엔드로 중계하도록 맡긴다
const envBase = (import.meta.env.VITE_API_BASE ?? '').replace(/\/+$/, '')
export const baseURL = import.meta.env.PROD ? '' : envBase

export const api = axios.create({
  baseURL,
  timeout: 10_000,
})

// 요청마다 저장된 토큰을 Authorization 헤더에 자동으로 붙인다. 없으면 그대로 통과.
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 401이 돌아오면 토큰이 만료됐거나 서버가 세션을 끊은 상황.
// 스토어를 비워 자동으로 로그인 화면으로 돌려보낸다
api.interceptors.response.use(
  (res) => res,
  (err: AxiosError) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().clear()
    }
    return Promise.reject(err)
  },
)

// axios 에러나 일반 Error에서 사람이 읽을 메시지를 꺼낸다. 서버가 보낸 message 우선.
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string } | undefined
    return data?.message ?? err.message
  }
  if (err instanceof Error) return err.message
  return String(err)
}

// axios 응답 에러에서 백엔드가 내려 준 code 문자열(예: ACTIVE_SESSION_ALREADY_EXISTS)만 꺼낸다
export function errorCode(err: unknown): string | undefined {
  if (!axios.isAxiosError(err)) return undefined
  const data = err.response?.data as { code?: string } | undefined
  return data?.code
}
