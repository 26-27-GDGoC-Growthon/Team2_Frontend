import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { updateAiConsent } from '../api/auth'
import { useAuthStore } from '../stores/authStore'
import styles from './Settings.module.css'

// 간소판 설정 화면: 프로필 표시 + AI 동의 토글 + 로그아웃.
// 프로필 편집은 Step 3.x로 넘긴다(간소판은 조회만).
export default function Settings() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const clear = useAuthStore((s) => s.clear)
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // AI 동의 토글: 서버 반영 → 실패 시 롤백해서 UI 상태와 서버를 맞춘다.
  async function handleConsent(enabled: boolean) {
    if (!user) return
    setSaving(true)
    setError(null)
    const prev = user.aiConsent
    setUser({ ...user, aiConsent: enabled })
    try {
      await updateAiConsent(enabled)
    } catch (err) {
      setUser({ ...user, aiConsent: prev })
      if (axios.isAxiosError(err) && err.response?.status === 401) {
        setError('다시 로그인해 주세요.')
      } else {
        setError('변경에 실패했어요.')
      }
    } finally {
      setSaving(false)
    }
  }

  function handleLogout() {
    clear()
    navigate('/login')
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.title}>설정</h1>

      {/* 프로필 섹션 */}
      <section className={styles.card}>
        <h2 className={styles.h2}>프로필</h2>
        <div className={styles.row}>
          <span className={styles.label}>닉네임</span>
          <span className={styles.value}>{user?.nickname ?? '-'}</span>
        </div>
        <div className={styles.row}>
          <span className={styles.label}>이메일</span>
          <span className={styles.value}>{user?.email ?? '-'}</span>
        </div>
      </section>

      {/* AI 분류 동의 */}
      <section className={styles.card}>
        <h2 className={styles.h2}>AI 분류</h2>
        <p className={styles.desc}>
          끄면 활동이 분류되지 않고 모두 "확인 필요"로 남아요.
        </p>
        <label className={styles.toggleRow}>
          <span>AI 분류 사용</span>
          <input
            type="checkbox"
            checked={!!user?.aiConsent}
            onChange={(e) => handleConsent(e.target.checked)}
            disabled={saving}
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
      </section>

      {/* 기타 */}
      <section className={styles.card}>
        <button
          className={styles.danger}
          onClick={handleLogout}
          type="button"
        >
          로그아웃
        </button>
      </section>
    </div>
  )
}
