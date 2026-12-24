/**
 * 노트북 화면의 QR이 담는 주소(`<주소>/m?code=ABCD-2345`)에서 연결 코드를 꺼낸다.
 * 공과사의 휴대폰 연결 QR이 아니면 null(다른 QR은 무시한다).
 */
export function parseConnectCode(text: string): string | null {
  let url: URL
  try {
    url = new URL(text.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.pathname !== '/m') return null
  const code = url.searchParams.get('code')?.trim().toUpperCase()
  return code && /^[A-Z0-9-]{4,32}$/.test(code) ? code : null
}
