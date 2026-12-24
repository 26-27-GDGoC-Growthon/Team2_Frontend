import { api } from './client'

export interface DownloadItem {
  file: string
  platform: 'MACOS' | 'WINDOWS'
  arch: string
  size: number
  sha256: string
  url: string
}

// 서버에 올라와 있는 Helper 설치 파일 목록(로그인 없이 조회)
// 백엔드가 아직 /api/downloads를 제공하지 않을 수도 있어 404/네트워크 에러는 화면에서 폴백 처리한다
export const listDownloads = () =>
  api.get<DownloadItem[]>('/api/downloads').then((r) => r.data)
