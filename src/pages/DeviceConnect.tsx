import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import check from '../assets/icons/check.svg'
import circleExclamation from '../assets/icons/circle-exclamation.svg'
import laptop from '../assets/icons/laptop.svg'
import mobile from '../assets/icons/mobile.svg'
import { createPairing, listDevices, revokeDevice } from '../api/devices'
import HelperDownloads from '../components/HelperDownloads'
import PhoneQrDialog from '../components/PhoneQrDialog'
import { useDownloads } from '../hooks/useDownloads'
import { useDevicePairing } from '../hooks/useDevicePairing'
import type { Device, DevicePlatform, Pairing } from '../types'
import styles from './DeviceConnect.module.css'

const PLATFORM: Record<DevicePlatform, string> = {
  MACOS: 'macOS',
  WINDOWS: 'Windows',
  IOS: 'iPhone',
  ANDROID: 'Android',
}

type State = 'NONE' | 'WAITING' | 'CONNECTED' | 'LOST'
const STATES: { key: State; label: string }[] = [
  { key: 'NONE', label: '미설치' },
  { key: 'WAITING', label: '연결 대기 중' },
  { key: 'CONNECTED', label: '연결 완료' },
  { key: 'LOST', label: '연결 끊김' },
]

// 남은 시간 "MM:SS"
function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

function isPhonePlatform(p: DevicePlatform): boolean {
  return p === 'IOS' || p === 'ANDROID'
}

// 공부 전에 Helper(PC 프로그램)와 휴대폰을 연결하는 안내 화면
export default function DeviceConnect() {
  const navigate = useNavigate()
  const [devices, setDevices] = useState<Device[]>([])
  const [pairing, setPairing] = useState<Pairing | null>(null)
  const [now, setNow] = useState(Date.now())
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // 휴대폰 연결 코드는 PC Helper와 따로 만들고 따로 만료된다
  const phonePair = useDevicePairing('PHONE')
  const [qrOpen, setQrOpen] = useState(false)
  const downloads = useDownloads()

  const reload = useCallback(async () => {
    try {
      setDevices(await listDevices())
      setError(null)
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

  // 카운트다운(1초 틱)
  useEffect(() => {
    if (!pairing) return
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [pairing])

  // 연결 상태가 바뀌어도 바로 반영되도록 가벼운 폴링
  useEffect(() => {
    const t = window.setInterval(() => void reload(), 5000)
    return () => window.clearInterval(t)
  }, [reload])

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

  const all = devices ?? []
  const list = all.filter((d) => !isPhonePlatform(d.platform))
  const online = list.filter((d) => d.status === 'CONNECTED')
  const latest = online[0] ?? list[0]
  const state: State = online.length
    ? 'CONNECTED'
    : active
      ? 'WAITING'
      : list.length
        ? 'LOST'
        : 'NONE'
  const connected = state === 'CONNECTED'

  // 휴대폰 연결 상태. 등록돼 있지만 공과사를 닫아 둔 휴대폰은 "대기 중"으로 보여 준다
  const phones = (phonePair.devices ?? []).filter((d) => isPhonePlatform(d.platform))
  const phoneOn = phones.find((d) => d.status === 'CONNECTED')
  const phone = phoneOn ?? phones[0]

  return (
    <>
      <div className={styles.head}>
        <div>
          <Link to="/settings" className={styles.back}>
            ← 설정
          </Link>
          <h1 className={styles.title}>기기 연결</h1>
        </div>
        <div className={styles.headBtns}>
          <button className={styles.btn} onClick={() => navigate('/dashboard')}>
            기기 연결 없이 계속하기
          </button>
          <button
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={!connected}
            onClick={() => navigate('/dashboard')}
          >
            <img src={check} alt="" width={11} />
            연결 완료
          </button>
        </div>
      </div>

      {error && <p className={styles.err}>{error}</p>}

      <div className={styles.layout}>
        <section aria-label="Helper">
          <div className={styles.helperHead}>
            <span className={styles.helperName}>
              <img src={laptop} alt="" width={19} />
              Helper
              <span className={styles.helperMeta}>
                {latest
                  ? `${PLATFORM[latest.platform]}${
                      latest.helperVersion ? `, v${latest.helperVersion}` : ''
                    }`
                  : 'macOS, Windows'}
              </span>
            </span>
            <span className={styles.state} role="status">
              <span className={`${styles.dot} ${connected ? styles.dotOn : ''}`} />
              {STATES.find((s) => s.key === state)?.label}
            </span>
          </div>

          <ol className={styles.steps}>
            <li className={styles.step}>
              <span className={styles.num}>1</span>
              <div className={styles.stepBody}>
                <div className={styles.stepTitle}>Helper 내려받기</div>
                <div className={styles.oses}>
                  <HelperDownloads files={downloads} className={styles.os} />
                </div>
                {downloads.length > 0 && (
                  <div className={styles.stepDesc}>
                    <Link to="/download" style={{ textDecoration: 'underline' }}>
                      자세한 설치 방법
                    </Link>
                  </div>
                )}
              </div>
            </li>
            <li className={styles.step}>
              <span className={styles.num}>2</span>
              <div className={styles.stepBody}>
                <div className={styles.stepTitle}>설치 파일 실행하기</div>
              </div>
            </li>
            <li className={styles.step}>
              <span className={`${styles.num} ${connected ? styles.numDone : ''}`}>
                {connected ? <img src={check} alt="" width={11} /> : 3}
              </span>
              <div className={styles.stepBody}>
                <div className={styles.stepTitle}>
                  {pairing && active && !connected
                    ? 'Helper 창에 코드 입력'
                    : "Helper 창에서 '웹에서 연결하기' 누르기"}
                </div>
                {connected && latest && (
                  <div className={styles.stepDesc}>{latest.deviceName} 연결 완료</div>
                )}
                {pairing && active ? (
                  <>
                    <div className={styles.code} aria-live="polite">
                      {pairing.code}
                    </div>
                    <div className={styles.codeMeta}>
                      남은 시간 <span className={styles.timer}>{formatCountdown(remaining)}</span>
                    </div>
                  </>
                ) : (
                  !connected && (
                    <div className={styles.stepDesc}>
                      {pairing ? '코드가 만료됐어요.' : null}
                    </div>
                  )
                )}
                <div className={styles.row}>
                  {pairing && active && (
                    <button className={styles.gen} onClick={() => void copyCode()}>
                      {copied ? '복사했어요' : '코드 복사'}
                    </button>
                  )}
                  <button
                    className={`${styles.gen} ${!pairing || !active ? styles.genPrimary : ''}`}
                    disabled={busy}
                    onClick={() => void makeCode()}
                  >
                    {pairing || connected ? '새 코드 만들기' : '코드로 연결하기'}
                  </button>
                </div>
              </div>
            </li>
          </ol>

          {state === 'LOST' && (
            <div className={styles.lost}>
              <div className={styles.lostLabel}>연결 끊김</div>
              <div className={styles.lostBox}>
                <div>
                  <div className={styles.lostTitle}>
                    <img src={circleExclamation} alt="" width={15} />
                    Helper와 연결이 끊겼어요
                  </div>
                  <p className={styles.lostSub}>
                    Helper가 실행 중인지 확인한 뒤 다시 시도해 주세요.
                  </p>
                </div>
                <button className={styles.retry} onClick={() => void reload()}>
                  다시 시도
                </button>
              </div>
            </div>
          )}

          {list.length > 0 && (
            <div className={styles.myDevices}>
              <div className={styles.myDevicesHead}>내 기기</div>
              <ul className={styles.deviceList}>
                {list.map((d) => (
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
                          {d.helperVersion ? `, v${d.helperVersion}` : ''},{' '}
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
            </div>
          )}

          <div aria-live="polite">{message && <p className={styles.msg}>{message}</p>}</div>
        </section>

        <aside className={styles.aside} aria-label="휴대폰">
          <div className={styles.asideHead}>
            <span>
              <img src={mobile} alt="" width={11} />
              휴대폰
            </span>
            <span className={styles.optional}>선택 사항</span>
          </div>
          <p className={styles.asideDesc}>
            휴대폰을 QR로 연결하면 공과사 웹을 로그인 없이 바로 열 수 있어요.
          </p>
          <div className={styles.kv}>
            <span>연결 상태</span>
            <span className={styles.state} role="status">
              <span className={`${styles.dot} ${phoneOn ? styles.dotOn : ''}`} />
              {phonePair.devices === null
                ? '확인하는 중…'
                : phoneOn
                  ? '연결됨'
                  : phone
                    ? '대기 중'
                    : '연결 안 됨'}
            </span>
          </div>
          {phone && (
            <div className={styles.kv}>
              <span>기기</span>
              <b>{phone.deviceName}</b>
            </div>
          )}
          {phone && !phoneOn && (
            <p className={styles.asideDesc}>휴대폰에서 공과사를 열면 QR 없이 바로 연결돼요.</p>
          )}
          <button
            className={`${styles.gen} ${phoneOn ? '' : styles.genPrimary} ${styles.qrButton}`}
            disabled={phonePair.busy}
            onClick={() => {
              void phonePair.makeCode()
              setQrOpen(true)
            }}
          >
            휴대폰 연결 QR 코드 만들기
          </button>
          {phonePair.message && <p className={styles.msg}>{phonePair.message}</p>}
        </aside>
      </div>
      {qrOpen && <PhoneQrDialog phone={phonePair} onClose={() => setQrOpen(false)} />}
    </>
  )
}
