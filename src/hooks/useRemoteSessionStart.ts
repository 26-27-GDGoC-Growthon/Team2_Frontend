// 휴대폰 뒤집기로 공부가 시작되면 노트북 화면도 세션 화면으로 따라가는 훅
// Team2는 리모트 bus가 아직 없어 noop. 참조 코드와 임포트 호환을 위해 함수 시그니처만 유지한다
// 백엔드 D 단계에서 실시간 이벤트가 붙으면 본문을 채운다

let held = 0

// 수동으로 시작 플로우를 돌릴 때(ConnectedCheck 플래시 중) 자동 추적을 잠깐 멈추는 토큰
export function holdRemoteSessionStart() {
  held += 1
  return () => {
    held -= 1
  }
}
