import { useEffect, useState } from 'react'
import { errorMessage } from '../api/client'
import {
  deleteAllActivities,
  getNotificationSettings,
  updateNotificationSettings,
} from '../api/settings'
import laptop from '../assets/icons/laptop.svg'
import mobile from '../assets/icons/mobile.svg'
import { listSessions } from '../api/study'
import AccountBar from '../components/AccountBar'
import AiConsentFields from '../components/AiConsentFields'
import ConnectedCheck from '../components/ConnectedCheck'
import PhoneQrDialog from '../components/PhoneQrDialog'
import flashStyles from '../components/PhoneQrDialog.module.css'
import Sidebar from '../components/Sidebar'
import { Link } from 'react-router-dom'
import { useDevicePairing } from '../hooks/useDevicePairing'
import { useRemoteSessionStart } from '../hooks/useRemoteSessionStart'
import { isPhonePlatform, type NotificationSettings } from '../types'
import { downloadText, sessionsToCsv } from '../utils/csv'
import styles from './Settings.module.css'

const THRESHOLDS = [
  { seconds: 15, label: '15초' },
  { seconds: 30, label: '30초' },
  { seconds: 60, label: '1분' },
  { seconds: 180, label: '3분' },
]

export default function Settings() {
  const [settings, setSettings] = useState<NotificationSettings | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState<'csv' | 'delete' | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  // 기기 목록은 주기적으로 다시 읽어 연결·해제가 화면에 바로 반영된다
  const pair = useDevicePairing('PHONE')
  const [qrOpen, setQrOpen] = useState(false)
  // Helper를 종료한 것이 바로 보이도록 설정 화면에서는 3초마다 확인한다
  const { reload } = pair
  useEffect(() => {
    const t = window.setInterval(() => void reload(), 3000)
    return () => window.clearInterval(t)
  }, [reload])
  const loaded = pair.devices !== null
  const all = pair.devices ?? []
  // 연결된 기기가 있으면 그것을, 없으면 등록만 된 것을 보여 주고 해제할 수 있게 한다
  const pick = (phone: boolean) => {
    const list = all.filter((d) => isPhonePlatform(d.platform) === phone)
    return list.find((d) => d.status === 'CONNECTED') ?? list[0] ?? null
  }
  const helper = pick(false)
  const phone = pick(true)
  const helperOn = helper?.status === 'CONNECTED'
  const phoneOn = phone?.status === 'CONNECTED'
  // 설정은 공통 Layout 밖이라 휴대폰에서 시작한 공부를 여기서 따로 따라간다
  const startingId = useRemoteSessionStart()

  useEffect(() => {
    getNotificationSettings()
      .then(setSettings)
      .catch((e) => setLoadError(errorMessage(e)))
  }, [])

  /** 화면은 먼저 바꾸고, 서버 저장이 실패하면 되돌린다. */
  async function change(patch: Partial<NotificationSettings>) {
    if (!settings) return
    const before = settings
    setSettings({ ...settings, ...patch })
    setMessage(null)
    try {
      setSettings(await updateNotificationSettings(patch))
    } catch (e) {
      setSettings(before)
      setMessage(`저장하지 못했어요. ${errorMessage(e)}`)
    }
  }

  async function exportCsv() {
    setBusy('csv')
    setMessage(null)
    try {
      const sessions = await listSessions()
      const d = new Date()
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
      downloadText(`gonggwasa-study-${stamp}.csv`, sessionsToCsv(sessions))
      setMessage(`공부 기록 ${sessions.length}개를 CSV로 내려받았어요.`)
    } catch (e) {
      setMessage(`내보내지 못했어요. ${errorMessage(e)}`)
    } finally {
      setBusy(null)
    }
  }

  async function removeActivities() {
    if (
      !window.confirm(
        '모든 활동 기록(프로그램 사용 기록)을 삭제할까요?\n공부 기록은 남지만, 삭제한 활동 기록은 되돌릴 수 없어요.',
      )
    )
      return
    setBusy('delete')
    setMessage(null)
    try {
      const { deleted } = await deleteAllActivities()
      setMessage(`활동 기록 ${deleted}개를 삭제했어요.`)
    } catch (e) {
      setMessage(`삭제하지 못했어요. ${errorMessage(e)}`)
    } finally {
      setBusy(null)
    }
  }

  const on = settings?.enabled ?? true

  return (
    <div className={styles.shell}>
      {startingId !== null && (
        <div className={flashStyles.flashFull}>
          <ConnectedCheck title="공부를 시작하였습니다." />
        </div>
      )}
      <Sidebar />
      <main className={styles.main}>
        {/* 다른 화면과 같은 위치·모양: 위 줄에 날짜와 프로필·로그아웃, 그 아래 제목 */}
        <div className={styles.topRow}>
          <span className={styles.date}>
            {new Date().toLocaleDateString('ko-KR', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              weekday: 'long',
            })}
          </span>
          <AccountBar />
        </div>
        <h1 className={styles.title}>설정</h1>
        {loadError && (
          <p className={styles.msg} role="alert">
            {loadError}
          </p>
        )}

        <div className={styles.card}>
          <section className={styles.block} aria-label="기기 연결">
            <div className={styles.blockLabel}>
              <div className={styles.blockTitle}>기기 연결</div>
              <div className={styles.blockDesc}>노트북 Helper와 휴대폰을 여기서 연결하고 관리해요</div>
              <Link to="/devices" className={`${styles.outline} ${styles.manage}`}>
                기기 연결 관리 ›
              </Link>
            </div>
            <div className={styles.blockBody}>
              <div className={styles.device}>
                <img src={laptop} alt="" width={22} />
                <div className={styles.deviceText}>
                  <b>노트북 Helper</b>
                  <span>{helper ? `${helper.deviceName} · ` : ''}딴짓 감지에 필요해요</span>
                </div>
                <span className={`${styles.status} ${helperOn ? styles.statusOn : ''}`}>
                  <i aria-hidden="true" />
                  {!loaded ? '확인하는 중…' : helperOn ? '연결됨' : helper ? '연결 끊김' : '연결 안 됨'}
                </span>
                {helper ? (
                  <button
                    className={styles.outline}
                    disabled={pair.busy}
                    onClick={() => void pair.revoke(helper)}
                  >
                    연결 해제
                  </button>
                ) : (
                  <Link to="/devices" className={styles.outline}>
                    연결하기
                  </Link>
                )}
              </div>
              <div className={styles.device}>
                <img src={mobile} alt="" width={14} />
                <div className={styles.deviceText}>
                  <b>
                    휴대폰 <em>선택</em>
                  </b>
                  <span>{phone ? `${phone.deviceName} · ` : ''}뒤집어서 공부를 시작할 수 있어요</span>
                </div>
                <span className={`${styles.status} ${phoneOn ? styles.statusOn : ''}`}>
                  <i aria-hidden="true" />
                  {!loaded ? '확인하는 중…' : phoneOn ? '연결됨' : phone ? '대기 중' : '연결 안 됨'}
                </span>
                {phone ? (
                  <button
                    className={styles.outline}
                    disabled={pair.busy}
                    onClick={() => void pair.revoke(phone)}
                  >
                    연결 해제
                  </button>
                ) : (
                  <button
                    className={`${styles.outline} ${styles.qrButton}`}
                    disabled={!loaded || pair.busy}
                    onClick={() => {
                      void pair.makeCode()
                      setQrOpen(true)
                    }}
                  >
                    QR 코드 만들기
                  </button>
                )}
              </div>
              {pair.message && (
                <p className={styles.note} role="alert">
                  {pair.message}
                </p>
              )}
              {loaded && !phone && (
                <p className={styles.note}>
                  QR 코드 만들기를 누르면 화면 가운데에 QR이 떠요. 휴대폰 카메라로 찍으면 바로
                  연결돼요.
                </p>
              )}
            </div>
          </section>

          <section className={styles.block} aria-label="딴짓 알림">
            <div className={styles.blockLabel}>
              <div className={styles.blockTitle} id="alert-after">
                딴짓 알림
              </div>
              <div className={styles.blockDesc}>이 시간 넘게 이어지면 알려요</div>
            </div>
            <div className={styles.blockBody}>
              <div className={styles.seg} role="radiogroup" aria-labelledby="alert-after">
                {THRESHOLDS.map((t) => {
                  const sel = on && settings?.firstAlertSeconds === t.seconds
                  return (
                    <button
                      key={t.seconds}
                      role="radio"
                      aria-checked={sel}
                      disabled={!settings}
                      className={`${styles.segBtn} ${sel ? styles.segOn : ''}`}
                      onClick={() => void change({ enabled: true, firstAlertSeconds: t.seconds })}
                    >
                      {t.label}
                    </button>
                  )
                })}
                <button
                  role="radio"
                  aria-checked={!on}
                  disabled={!settings}
                  className={`${styles.segBtn} ${!on ? styles.segOn : ''}`}
                  onClick={() => void change({ enabled: false })}
                >
                  끄기
                </button>
              </div>
              <p className={styles.note}>모든 공부에 적용돼요.</p>
            </div>
          </section>

          <section className={styles.block} aria-label="AI 판단">
            <div className={styles.blockLabel}>
              <div className={styles.blockTitle}>AI 판단</div>
              <div className={styles.blockDesc}>공부와 딴짓 구분</div>
            </div>
            <div className={styles.blockBody}>
              {settings && (
                <AiConsentFields
                  inSettings
                  program={settings.programCheckConsent}
                  content={settings.contentCheckConsent}
                  onProgram={(v) =>
                    void change(
                      v
                        ? { programCheckConsent: true }
                        : { programCheckConsent: false, contentCheckConsent: false },
                    )
                  }
                  onContent={(v) => void change({ contentCheckConsent: v })}
                />
              )}
              {settings && !settings.programCheckConsent && (
                <p className={styles.note}>지금은 딴짓이 자동으로 기록되지 않아요.</p>
              )}
            </div>
          </section>

          <section className={styles.block} aria-label="기록 및 개인정보">
            <div className={styles.blockLabel}>
              <div className={styles.blockTitle}>기록 및 개인정보</div>
              <div className={styles.blockDesc}>보관과 내보내기</div>
            </div>
            <div className={styles.blockBody}>
              <div className={styles.line}>
                <span id="retention-label">기록 보관 기간</span>
                <select
                  id="retention"
                  className={styles.selectNative}
                  aria-labelledby="retention-label"
                  disabled={!settings}
                  value={settings?.retentionMonths ?? 0}
                  onChange={(e) => {
                    const months = Number(e.target.value)
                    if (
                      months > 0 &&
                      !window.confirm(
                        `끝난 공부 기록 중 ${months}개월이 지난 것은 매일 새벽 자동으로 삭제돼요. 삭제한 기록은 되돌릴 수 없어요.\n이렇게 설정할까요?`,
                      )
                    )
                      return
                    void change({ retentionMonths: months })
                  }}
                >
                  <option value={0}>계속 보관</option>
                  <option value={3}>3개월</option>
                  <option value={6}>6개월</option>
                  <option value={12}>12개월</option>
                  <option value={24}>24개월</option>
                </select>
              </div>
              <div className={styles.line}>
                <span>공부 기록</span>
                <button className={styles.outline} disabled={busy !== null} onClick={() => void exportCsv()}>
                  {busy === 'csv' ? '내보내는 중…' : 'CSV로 내보내기'}
                </button>
              </div>
              <div className={styles.line}>
                <span>활동 기록</span>
                <button className={styles.danger} disabled={busy !== null} onClick={() => void removeActivities()}>
                  {busy === 'delete' ? '삭제하는 중…' : '모든 기록 삭제하기'}
                </button>
              </div>
              <div aria-live="polite">{message && <p className={styles.msg}>{message}</p>}</div>
            </div>
          </section>
        </div>
      </main>
      {qrOpen && <PhoneQrDialog phone={pair} onClose={() => setQrOpen(false)} />}
    </div>
  )
}
