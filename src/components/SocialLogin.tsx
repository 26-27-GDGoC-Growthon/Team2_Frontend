import { useEffect, useState, type ReactElement } from 'react'
import { listOAuthProviders } from '../api/auth'
import { baseURL } from '../api/client'
import styles from './SocialLogin.module.css'

const LABEL: Record<string, string> = {
  google: 'Google로 계속하기',
  kakao: '카카오로 계속하기',
}
const ORDER = ['google', 'kakao']

const LOGO: Record<string, ReactElement> = {
  google: (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  ),
  kakao: (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#191919"
        d="M12 3C6.48 3 2 6.58 2 11c0 2.85 1.86 5.35 4.66 6.77l-.95 3.5c-.08.3.26.54.52.36l4.16-2.75c.52.07 1.05.12 1.61.12 5.52 0 10-3.58 10-8S17.52 3 12 3z"
      />
    </svg>
  ),
}

// 소셜 로그인 버튼(Google, 카카오)
// 서버에 켜진 제공자만 보여 주고, 하나도 없거나 /api/auth/oauth/providers가 실패하면 아무것도 그리지 않는다
// 누르면 서버의 시작 주소로 이동해 제공자 로그인 화면으로 넘어간다
export default function SocialLogin() {
  const [providers, setProviders] = useState<string[]>([])
  useEffect(() => {
    void listOAuthProviders().then(setProviders)
  }, [])
  const shown = ORDER.filter((p) => providers.includes(p))
  if (shown.length === 0) return null
  return (
    <div className={styles.wrap}>
      <div className={styles.divider}>
        <span>또는</span>
      </div>
      {shown.map((p) => (
        <a
          key={p}
          className={`${styles.btn} ${p === 'kakao' ? styles.kakao : styles.google}`}
          href={`${baseURL}/api/auth/oauth/${p}/start`}
        >
          {LOGO[p]}
          <span>{LABEL[p]}</span>
        </a>
      ))}
    </div>
  )
}
