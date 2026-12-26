import { useEffect, useState } from 'react'
import { errorMessage } from '../api/client'
import {
  deleteAllActivities,
  getNotificationSettings,
  updateNotificationSettings,
} from '../api/settings'
import { listSessions } from '../api/study'
import AccountBar from '../components/AccountBar'
import AiConsentFields from '../components/AiConsentFields'
import ConnectedCheck from '../components/ConnectedCheck'
import flashStyles from '../components/PhoneQrDialog.module.css'
import Sidebar from '../components/Sidebar'
import { Link } from 'react-router-dom'
import { useHelperStatus } from '../hooks/useHelperStatus'
import { useRemoteSessionStart } from '../hooks/useRemoteSessionStart'
import type { NotificationSettings } from '../types'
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
  const helper = useHelperStatus()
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
              <div className={styles.blockDesc}>노트북 Helper와 휴대폰</div>
            </div>
            <div className={styles.blockBody}>
              <div className={styles.helperBox}>
                <span>노트북 Helper</span>
                <span className={`${styles.status} ${helper.connected ? styles.statusOn : ''}`}>
                  <i aria-hidden="true" />
                  {!helper.loaded ? '확인하는 중…' : helper.connected ? '연결됨' : helper.lost ? '연결 끊김' : '연결 안 됨'}
                </span>
              </div>
              <div className={styles.helperBox}>
                <span>휴대폰</span>
                <span
                  className={`${styles.status} ${helper.phone?.status === 'CONNECTED' ? styles.statusOn : ''}`}
                >
                  <i aria-hidden="true" />
                  {!helper.loaded
                    ? '확인하는 중…'
                    : helper.phone?.status === 'CONNECTED'
                      ? '연결됨'
                      : helper.phone
                        ? '대기 중'
                        : '연결 안 됨'}
                </span>
              </div>
              <Link to="/devices" className={styles.outline}>
                연결 관리
              </Link>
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
    </div>
  )
}
