import type { Device } from '../types'

// Helper가 macOS 자동화 권한 문제로 Chrome 사이트를 읽지 못할 때 알림
// Team2 Device에는 siteReadStatus 필드가 아직 없어 지금은 항상 null을 반환한다
// 백엔드 D 단계에서 siteReadStatus가 추가되면 본문을 교체한다
export default function HelperPermissionNotice({
  device: _device,
}: {
  device: Device | null | undefined
}) {
  return null
}
