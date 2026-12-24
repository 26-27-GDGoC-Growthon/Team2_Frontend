import { useEffect, useState } from 'react'
import { listDownloads, type DownloadItem } from '../api/downloads'

// 서버에 올라온 Helper 설치 파일 목록
// 불러오기 전/실패면 빈 목록이라 다운로드 버튼은 "설치 파일 준비 중" 비활성으로 남는다
export function useDownloads(): DownloadItem[] {
  const [files, setFiles] = useState<DownloadItem[]>([])
  useEffect(() => {
    listDownloads()
      .then(setFiles)
      .catch(() => setFiles([]))
  }, [])
  return files
}
