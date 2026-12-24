// 로그인 전에 열었던 "Helper 연결 승인" 주소를 로그인 뒤에 되돌아가기 위해
// 잠깐 기억한다(탭 단위). 그 밖의 주소는 기억하지 않는다
const KEY = 'gg-after-login'
const ALLOWED = /^\/connect-helper\?r=[A-Za-z0-9_-]{8,64}$/

export function rememberAfterLogin(path: string): void {
  if (ALLOWED.test(path)) sessionStorage.setItem(KEY, path)
}

// 로그인 뒤 이동할 주소(없으면 홈). 지우지 않는다
export function afterLoginPath(): string {
  const p = sessionStorage.getItem(KEY)
  return p && ALLOWED.test(p) ? p : '/'
}

export function clearAfterLogin(): void {
  sessionStorage.removeItem(KEY)
}
