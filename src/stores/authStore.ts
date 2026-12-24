import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { TokenResponse, User } from '../types'

// 로그인 상태 전역 저장소. 새로고침+앱 재시작 후에도 로그인 상태가 유지되도록 persist로 localStorage에 저장.
// (데모 범위라 간단히 구현. 백엔드 CORS+credentials 설정이 더 필요함.)
interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  user: User | null
  setAuth(res: TokenResponse): void
  setUser: (user: User) => void  // 추가: 프로필 부분 업데이트용
  clear(): void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      setAuth: (res) =>
        set({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          user: res.user,
        }),
        setUser: (user) => set({ user }),
      clear: () => set({ accessToken: null, refreshToken: null, user: null }),
    }),
    { name: 'gonggwasa-auth' },
  ),
)
