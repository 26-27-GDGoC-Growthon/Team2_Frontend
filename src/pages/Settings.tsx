import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { updateAiConsent } from '../api/auth'
import { errorMessage } from '../api/client'
import { listDevices } from '../api/devices'
import { listSessions } from '../api/study'
import { useAuthStore } from '../stores/authStore'
import type { Device } from '../types'
import { downloadText, sessionsToCsv } from '../utils/csv'
import styles from './Settings.module.css'

const THRESHOLDS = [
  { seconds: 15, label: '15초' },
  { seconds: 30, label: '30초' },
  { seconds: 60, label: '1분' },
  { seconds: 180, label: '3분' },
]

export default function Settings() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const clear = useAuthStore((s) => s.clear)
  const navigate = useNavigate()

  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState<'csv' | null>(null)

  // 노트북 Helper 연결 상태: 간단히 데스크톱 기기 중 하나라도 CONNECTED인지로 판단한다
  const [devices, setDevices] = useState<Device[] | null>(null)
  useEffect(() => {
    listDevices()
      .then(setDevices)
      .catch(() => setDevices([]))
  }, [])
  const helperConnected = (devices ?? []).some(
    (d) => d.status === 'CONNECTED' && d.platform !== 'IOS' && d.platform !== 'ANDROID',
  )
  const helperLost =
    (devices ?? []).length > 0 &&
    !helperConnected &&
    (devices ?? []).some((d) => d.platform !== 'IOS' && d.platform !== 'ANDROID')
  const helperLoaded = devices !== null

  // AI 동의 토글: 서버 반영, 실패 시 롤백해서 UI와 서버를 맞춘다
  async function handleConsent(enabled: boolean) {
    if (!user) return
    setSaving(true)
    setMessage(null)
    const prev = user.aiConsent
    setUser({ ...user, aiConsent: enabled })
    try {
      await updateAiConsent(enabled)
    } catch (err) {
      setUser({ ...user, aiConsent: prev })
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setMessage('다시 로그인해 주세요.')
      } else {
        setMessage(`변경에 실패했어요. ${errorMessage(err)}`)
      }
    } finally {
      setSaving(false)
    }
  }

  async function exportCsv() {
    setBusy('csv')
    setMessage(null)
    try {
      const sessions = await listSessions()
      const d = new Date()
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
      downloadText(`study-${stamp}.csv`, sessionsToCsv(sessions))
      setMessage(`공부 기록 ${sessions.length}개를 CSV로 내려받았어요.`)
    } catch (e) {
      setMessage(`내보내지 못했어요. ${errorMessage(e)}`)
    } finally {
      setBusy(null)
    }
  }

  function handleLogout() {
    clear()
    navigate('/login')
  }

  return (
    <>
      <div className={styles.topRow}>
        <span className={styles.date}>
          {new Date().toLocaleDateString('ko-KR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long',
          })}
        </span>
      </div>
      <h1 className={styles.title}>설정</h1>

      <div className={styles.card}>
        <section className={styles.block} aria-label="노트북 Helper">
          <div className={styles.blockLabel}>
            <div className={styles.blockTitle}>노트북 Helper</div>
            <div className={styles.blockDesc}>프로그램 사용 기록</div>
          </div>
          <div className={styles.blockBody}>
            <div className={styles.helperBox}>
              <span>노트북 Helper</span>
              <span className={`${styles.status} ${helperConnected ? styles.statusOn : ''}`}>
                <i aria-hidden="true" />
                {!helperLoaded
                  ? '확인하는 중…'
                  : helperConnected
                    ? '연결됨'
                    : helperLost
                      ? '연결 끊김'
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
              {THRESHOLDS.map((t) => (
                <button
                  key={t.seconds}
                  type="button"
                  role="radio"
                  aria-checked={t.seconds === 15}
                  disabled
                  className={`${styles.segBtn} ${t.seconds === 15 ? styles.segOn : ''}`}
                >
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                role="radio"
                aria-checked={false}
                disabled
                className={styles.segBtn}
              >
                끄기
              </button>
            </div>
            <p className={styles.note}>
              알림 저장은 다음 업데이트에서 세션과 함께 적용돼요.
            </p>
          </div>
        </section>

        <section className={styles.block} aria-label="AI 분류">
          <div className={styles.blockLabel}>
            <div className={styles.blockTitle}>AI 분류</div>
            <div className={styles.blockDesc}>
              끄면 활동이 분류되지 않고 모두 "확인 필요"로 남아요
            </div>
          </div>
          <div className={styles.blockBody}>
            <label className={styles.toggleRow}>
              <span>AI 분류 사용</span>
              <input
                type="checkbox"
                checked={!!user?.aiConsent}
                onChange={(e) => void handleConsent(e.target.checked)}
                disabled={saving}
              />
            </label>
          </div>
        </section>

        <section className={styles.block} aria-label="기록 및 개인정보">
          <div className={styles.blockLabel}>
            <div className={styles.blockTitle}>기록 및 개인정보</div>
            <div className={styles.blockDesc}>보관과 내보내기</div>
          </div>
          <div className={styles.blockBody}>
            <div className={styles.line}>
              <span>기록 보관 기간</span>
              <select className={styles.selectNative} disabled defaultValue={0}>
                <option value={0}>계속 보관</option>
              </select>
            </div>
            <div className={styles.line}>
              <span>공부 기록</span>
              <button
                className={styles.outline}
                disabled={busy !== null}
                onClick={() => void exportCsv()}
              >
                {busy === 'csv' ? '내보내는 중…' : 'CSV로 내보내기'}
              </button>
            </div>
            <div className={styles.line}>
              <span>활동 기록</span>
              <button className={styles.danger} disabled>
                모든 기록 삭제 (준비 중)
              </button>
            </div>
            <div aria-live="polite">
              {message && <p className={styles.msg}>{message}</p>}
            </div>
          </div>
        </section>

        <section className={styles.block} aria-label="계정">
          <div className={styles.blockLabel}>
            <div className={styles.blockTitle}>계정</div>
            <div className={styles.blockDesc}>프로필과 로그아웃</div>
          </div>
          <div className={styles.blockBody}>
            <div className={styles.line}>
              <span>닉네임</span>
              <span className={styles.value}>{user?.nickname ?? '-'}</span>
            </div>
            <div className={styles.line}>
              <span>이메일</span>
              <span className={styles.value}>{user?.email ?? '-'}</span>
            </div>
            <button
              type="button"
              className={styles.danger}
              onClick={handleLogout}
            >
              로그아웃
            </button>
          </div>
        </section>
      </div>
    </>
  )
}
