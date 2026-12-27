import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listDownloads, type DownloadItem } from '../api/downloads'
import apple from '../assets/icons/apple-dark.svg'
import windows from '../assets/icons/windows.svg'
import AccountBar from '../components/AccountBar'
import HelperConnectCard from '../components/HelperConnectCard'
import { useAuthStore } from '../stores/authStore'
import styles from './Download.module.css'

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; files: DownloadItem[] }

const MAC_LABEL: Record<string, string> = {
  arm64: 'Apple Silicon (M1 이후)',
  x64: 'Intel',
}

// 설치 스크립트가 배포 주소에서 파일을 받으므로 명령에도 같은 주소를 적는다
const TERMINAL = [
  {
    os: 'macOS',
    where: '터미널에 붙여 넣기',
    command: 'curl -fsSL https://gonggwasa.vercel.app/install.sh | bash',
  },
  {
    os: 'Windows',
    where: 'PowerShell에 붙여 넣기',
    command: 'irm https://gonggwasa.vercel.app/install.ps1 | iex',
  },
]

const mb = (bytes: number) => `${Math.round(bytes / 1048576)}MB`

// Helper 다운로드. 로그인 없이 볼 수 있다
// 서버에 올라온 설치 파일 목록을 읽어서, 파일이 있는 운영체제만 다운로드를 연다
// 백엔드가 /api/downloads를 아직 제공하지 않으면 error 상태에서 재시도 버튼을 노출한다
export default function Download() {
  const [state, setState] = useState<State>({ status: 'loading' })
  const load = useCallback(() => {
    setState({ status: 'loading' })
    listDownloads()
      .then((files) => setState({ status: 'ready', files }))
      .catch(() => setState({ status: 'error' }))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const files = state.status === 'ready' ? state.files : []
  const loggedIn = useAuthStore((s) => !!s.accessToken)

  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <Link to="/" className={styles.logo}>
          공과사
        </Link>
        {/* 로그인한 상태에서는 다른 화면과 같이 프로필/로그아웃을 보여 준다 */}
        {loggedIn ? (
          <AccountBar />
        ) : (
          <Link to="/login" className={styles.link}>
            로그인
          </Link>
        )}
      </header>
      <main className={styles.main}>
        {/* 기기 연결은 로그인해야 열리므로 로그인한 경우에만 보여 준다 */}
        {loggedIn && (
          <Link to="/devices" className={styles.back}>
            ← 기기 연결
          </Link>
        )}
        <h1 className={styles.title}>공과사 Helper 내려받기</h1>
        <p className={styles.lead}>
          Helper는 공부하는 동안 쓰는 <b>프로그램 이름과 사용 시간</b>만
          기록해서 딴짓을 알려 주는 PC 프로그램이에요. 창 제목, 화면, 입력
          내용은 수집하지 않아요. 설치하지 않아도 타이머와 수동 기록은 그대로
          쓸 수 있어요.
        </p>

        <div className={styles.cards}>
          <OsCard
            name="macOS"
            icon={apple}
            sub="Apple Silicon / Intel Mac"
            files={files.filter((f) => f.platform === 'MACOS')}
            loading={state.status === 'loading'}
            labelOf={(f) => MAC_LABEL[f.arch] ?? f.arch}
            hint="내 Mac이 어떤 칩인지 모르겠다면 Apple 메뉴 › 이 Mac에 관하여에서 확인하세요. 칩이 'Apple M…'이면 Apple Silicon, 'Intel'이면 Intel이에요."
          />
          <OsCard
            name="Windows"
            icon={windows}
            sub="Windows 10 이상 / 64비트"
            files={files.filter((f) => f.platform === 'WINDOWS')}
            loading={state.status === 'loading'}
            labelOf={() => '64비트'}
          />
        </div>

        {state.status === 'error' && (
          <p className={styles.note} role="alert">
            설치 파일 목록을 불러오지 못했어요.{' '}
            <button className={styles.retry} onClick={load}>
              다시 시도
            </button>
          </p>
        )}
        {state.status === 'ready' && files.length === 0 && (
          <p className={styles.note}>
            설치 파일을 준비하고 있어요. 조금만 기다려 주세요.
          </p>
        )}

        <section className={styles.terminal} aria-label="터미널로 설치">
          <h2>터미널로 한 번에 설치하기 (선택)</h2>
          <p className={styles.sub}>경고 창 없이 설치하고 바로 실행해요.</p>
          {TERMINAL.map((t) => (
            <TerminalCommand key={t.os} {...t} />
          ))}
        </section>

        <HelperConnectCard loggedIn={loggedIn} />

        <h2 className={styles.h2}>설치 방법</h2>
        <ol className={styles.steps}>
          <li>
            <b>내 운영체제에 맞는 파일을 내려받아요.</b>
          </li>
          <li>
            <b>macOS</b>: 받은 <code>.dmg</code>를 열고 앱을{' '}
            <b>Applications 폴더로 끌어다 놓으면</b> 설치가 끝나요.
            <br />
            <b>Windows</b>: 받은 <code>.exe</code>를 <b>더블클릭하면</b> 바로
            설치되고 실행돼요.
          </li>
          <li>
            <b>처음 실행해요.</b>
            <br />
            <b>macOS</b>: Apple 공증을 받은 앱이에요. &quot;인터넷에서
            다운로드한 앱&quot;이라는 확인 창이 뜨면 <b>열기</b>를 누르세요.
            <br />
            <b>Windows</b>: 아직 코드 서명이 없어 &quot;PC 보호&quot; 창이 뜰 수
            있어요. <b>추가 정보 › 실행</b>을 누르세요.
          </li>
          <li>
            <b>Chrome 제어 허용이 나올 수 있어요(macOS).</b> 사이트 단위로
            기록하려고 Chrome 주소창의 사이트 이름만 읽을 때 &quot;Chrome을
            제어하려고 합니다&quot; 창이 뜨면 <b>허용</b>을 누르세요. 나중에
            바꾸려면{' '}
            <b>시스템 설정 › 개인정보 보호 및 보안 › 자동화</b>에서 할 수
            있어요.
          </li>
          <li>
            <b>알림을 허용해요.</b> macOS는 시스템 설정 › 알림에서 허용해야
            딴짓 알림을 받을 수 있어요. 접근성이나 화면 기록 권한은 필요
            없어요.
          </li>
          <li>
            <b>기기를 연결해요.</b> Helper 창의 <b>웹에서 연결하기</b>를 누르면
            브라우저에 승인 화면이 열려요. Helper 창의 <b>확인 코드</b>와 같은지
            보고 <b>연결</b>을 누르면 끝이에요(코드를 입력할 필요가 없어요).
            코드로 연결하려면 위 <b>Helper 연결 코드</b> 카드를 쓰세요. 휴대폰은{' '}
            <Link to="/devices">기기 연결</Link> 화면의{' '}
            <b>QR 코드를 카메라로 스캔</b>하기만 하면 돼요(선택).
          </li>
          <li>
            <b>계정을 바꾸면 다시 연결해요.</b> Helper는 연결할 때의 계정에
            묶여요. 웹에서 로그아웃해도 연결은 풀리지 않으니, 다른 계정으로
            쓰려면 그 계정으로 로그인한 뒤 다시 연결하세요. 여럿이 쓰는 PC라면
            로그아웃하기 전에 <Link to="/devices">기기 연결</Link> 화면에서
            연결을 해제해 주세요.
          </li>
          <li>
            <b>공부를 시작해요.</b> 웹에서 공부를 시작하면 Helper가 자동으로
            감지하고, 공부를 끝내면 멈춰요. 창을 닫아도 메뉴 막대(트레이)에서
            계속 실행돼요.
          </li>
        </ol>
      </main>
    </div>
  )
}

function TerminalCommand({
  os,
  where,
  command,
}: {
  os: string
  where: string
  command: string
}) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // 복사가 막힌 브라우저에서는 명령을 직접 선택해서 복사한다
    }
  }
  return (
    <div className={styles.command}>
      <p>
        <b>{os}</b> · {where}
      </p>
      <div className={styles.commandRow}>
        <code>{command}</code>
        <button className={styles.copy} onClick={() => void copy()}>
          {copied ? '복사했어요' : '복사'}
        </button>
      </div>
    </div>
  )
}

function OsCard({
  name,
  icon,
  sub,
  files,
  loading,
  labelOf,
  hint,
}: {
  name: string
  icon: string
  sub: string
  files: DownloadItem[]
  loading: boolean
  labelOf: (f: DownloadItem) => string
  hint?: string
}) {
  return (
    <section className={styles.card} aria-label={name}>
      <h2>
        <img src={icon} alt="" width={14} /> {name}
      </h2>
      <p className={styles.sub}>{sub}</p>
      {files.length > 0 ? (
        files.map((f) => (
          <div key={f.file} className={styles.file}>
            <a
              className={`${styles.btn} ${styles.btnLink}`}
              href={`/downloads/${f.file}`}
              download
            >
              {labelOf(f)}용 내려받기{' '}
              <span className={styles.size}>{mb(f.size)}</span>
            </a>
          </div>
        ))
      ) : (
        <button className={styles.btn} disabled>
          {loading ? '불러오는 중…' : `${name}용은 아직 준비 중이에요`}
        </button>
      )}
      {hint && files.length > 0 && <p className={styles.hint}>{hint}</p>}
    </section>
  )
}
