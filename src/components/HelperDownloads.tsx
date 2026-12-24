import apple from '../assets/icons/apple-dark.svg'
import windows from '../assets/icons/windows.svg'
import type { DownloadItem } from '../api/downloads'

interface Props {
  files: DownloadItem[]
  // 버튼(링크) 모양 — 부모의 CSS 모듈 클래스를 그대로 받는다
  className: string
  // 첫 번째 버튼(macOS)을 강조할 때의 추가 클래스
  primaryClassName?: string
}

const MAC_LABEL: Record<string, string> = { arm64: 'Apple Silicon', x64: 'Intel' }

// 운영체제별 Helper 다운로드 버튼
// 서버에 파일이 있는 OS만 활성화하고 없으면 비활성으로 둔다
// 링크는 같은 주소의 /downloads/… (Vercel rewrites가 백엔드로 중계하므로
// HTTPS 페이지의 HTTP 다운로드 차단을 피한다)
export default function HelperDownloads({ files, className, primaryClassName = '' }: Props) {
  const mac = files.filter((f) => f.platform === 'MACOS')
  const win = files.filter((f) => f.platform === 'WINDOWS')
  return (
    <>
      {mac.length === 0 ? (
        <button className={`${className} ${primaryClassName}`} disabled title="설치 파일 준비 중">
          <img src={apple} alt="" width={11} />
          macOS용 다운로드
        </button>
      ) : (
        mac.map((f) => (
          <a
            key={f.file}
            className={`${className} ${primaryClassName}`}
            href={`/downloads/${f.file}`}
            download
          >
            <img src={apple} alt="" width={11} />
            macOS ({MAC_LABEL[f.arch] ?? f.arch})용 다운로드
          </a>
        ))
      )}
      {win.length === 0 ? (
        <button className={className} disabled title="설치 파일 준비 중">
          <img src={windows} alt="" width={13} />
          Windows용 다운로드
        </button>
      ) : (
        win.map((f) => (
          <a key={f.file} className={className} href={`/downloads/${f.file}`} download>
            <img src={windows} alt="" width={13} />
            Windows용 다운로드
          </a>
        ))
      )}
    </>
  )
}
