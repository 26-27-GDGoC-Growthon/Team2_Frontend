import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { createPairing, listDevices, revokeDevice } from '../api/devices'
import type { Device, DevicePlatform, Pairing } from '../types'
import styles from './DeviceConnect.module.css'

// 플랫폼별 표기(Demo와 동일 라벨)
const PLATFORM: Record<DevicePlatform, string> = {
  MACOS: 'macOS',
  WINDOWS: 'Windows',
  IOS: 'iPhone',
  ANDROID: 'Android',
}

// 남은 시간 "MM:SS" 포맷. 페어링 카운트다운 전용이라 utils로 빼지 않고 로컬에.
function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

// Helper 다운로드 링크(간소판). 실제 배포 주소(/api/downloads 응답 등)가 정해지면 교체.
// 지금은 placeholder라서 href="#".
const HELPER_DOWNLOADS = [
  { label: 'macOS용 받기 (.dmg)', href: '#', platform: 'MACOS' as const },
  { label: 'Windows용 받기 (.exe)', href: '#', platform: 'WINDOWS' as const },
]

// Helper(PC)와 휴대폰을 사용자 계정에 묶는 화면.
// 간소판은 PC Helper 흐름만: 다운로드 -> 코드 발급 -> Helper에 입력 -> 자동으로 기기 목록에 반영.
// 휴대폰 QR / 센서 권한 / 하트비트 폴링은 Step 3.x에서 보강.
export default function DeviceConnect() {
  const [devices, setDevices] = useState<Device[]>([])
  const [pairing, setPairing] = useState<Pairing | null>(null)
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    try {
      setDevices(await listDevices())
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setError('다시 로그인해 주세요.')
      } else {
        setError('기기 목록을 불러올 수 없어요.')
      }
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  // 카운트다운(1초 틱). 코드가 없을 땐 타이머를 돌릴 이유가 없어서 조건부로 설치.
  useEffect(() => {
    if (!pairing) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [pairing])

  const remaining = useMemo(() => {
    if (!pairing) return 0
    return Math.max(0, new Date(pairing.expiresAt).getTime() - now)
  }, [pairing, now])
  const active = remaining > 0

  async function makeCode() {
    setBusy(true)
    setMessage(null)
    try {
      const p = await createPairing('DESKTOP')
      setPairing(p)
      setCopied(false)
      // 코드 발급 직후에 목록도 한 번 다시 읽는다(이미 다른 창에서 연결된 기기가 있을 수 있어서).
      void reload()
    } catch {
      setMessage('코드 발급에 실패했어요. 잠시 뒤 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  async function copyCode() {
    if (!pairing) return
    try {
      await navigator.clipboard.writeText(pairing.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setMessage('복사에 실패했어요. 코드를 길게 눌러 복사해 주세요.')
    }
  }

  async function handleRevoke(d: Device) {
    if (!window.confirm(`${d.deviceName} 연결을 해제할까요?`)) return
    try {
      await revokeDevice(d.id)
      void reload()
    } catch {
      setMessage('연결 해제에 실패했어요.')
    }
  }

  const connectedCount = devices.filter((d) => d.status === 'CONNECTED').length

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>기기 연결</h1>
        <p className={styles.sub}>
          공부 중인 PC에 Helper를 설치하면 사용 중인 프로그램을 자동으로 기록해요.
        </p>
      </header>

      {error && <p className={styles.error}>{error}</p>}

      {/* 1. Helper 내려받기 */}
      <section className={styles.section}>
        <div className={styles.stepHead}>
          <span className={styles.num}>1</span>
          <h2 className={styles.h2}>Helper 내려받기</h2>
        </div>
        <div className={styles.downloads}>
          {HELPER_DOWNLOADS.map((f) => (
            <a key={f.platform} href={f.href} className={styles.dl}>
              {f.label}
            </a>
          ))}
        </div>
        <p className={styles.hint}>
          설치 후 Helper 창에서 "웹에서 연결하기"를 누르면 아래 코드를 입력할 수 있어요.
        </p>
      </section>

      {/* 2. 연결 코드 발급 */}
      <section className={styles.section}>
        <div className={styles.stepHead}>
          <span className={styles.num}>2</span>
          <h2 className={styles.h2}>연결 코드 발급</h2>
        </div>
        {pairing && active ? (
          <>
            <div className={styles.code} aria-live="polite">
              {pairing.code}
            </div>
            <div className={styles.codeMeta}>
              남은 시간 <span className={styles.timer}>{formatCountdown(remaining)}</span>
            </div>
            <div className={styles.row}>
              <button className={styles.btn} onClick={() => void copyCode()}>
                {copied ? '복사했어요' : '코드 복사'}
              </button>
              <button className={styles.btn} disabled={busy} onClick={() => void makeCode()}>
                새 코드 만들기
              </button>
            </div>
          </>
        ) : (
          <>
            {pairing && !active && (
              <p className={styles.hint}>이전 코드가 만료됐어요. 새 코드를 발급해 주세요.</p>
            )}
            <div className={styles.row}>
              <button
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={busy}
                onClick={() => void makeCode()}
              >
                {busy ? '만드는 중…' : '코드로 연결하기'}
              </button>
            </div>
          </>
        )}
        <div aria-live="polite">{message && <p className={styles.msg}>{message}</p>}</div>
      </section>

      {/* 3. 내 기기 */}
      <section className={styles.section}>
        <div className={styles.stepHead}>
          <h2 className={styles.h2}>내 기기</h2>
          <button className={styles.btnMini} onClick={() => void reload()}>
            새로고침
          </button>
        </div>
        {devices.length === 0 ? (
          <p className={styles.hint}>
            아직 연결된 기기가 없어요. 위 코드를 Helper 창에 입력해 주세요.
          </p>
        ) : (
          <ul className={styles.deviceList}>
            {devices.map((d) => (
              <li key={d.id} className={styles.device}>
                <div className={styles.deviceInfo}>
                  <span
                    className={
                      d.status === 'CONNECTED'
                        ? `${styles.dot} ${styles.dotOn}`
                        : styles.dot
                    }
                  />
                  <div>
                    <div className={styles.deviceName}>{d.deviceName}</div>
                    <div className={styles.deviceMeta}>
                      {PLATFORM[d.platform]}
                      {d.helperVersion ? ` + v${d.helperVersion}` : ''}
                      {' + '}
                      {d.status === 'CONNECTED' ? '연결됨' : '연결 끊김'}
                    </div>
                  </div>
                </div>
                <button className={styles.revoke} onClick={() => void handleRevoke(d)}>
                  연결 해제
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.foot}>
        {connectedCount > 0 ? (
          <Link to="/dashboard" className={styles.primaryLink}>
            대시보드로
          </Link>
        ) : (
          <Link to="/dashboard" className={styles.secondaryLink}>
            기기 연결 없이 계속하기
          </Link>
        )}
      </div>
    </div>
  )
}
