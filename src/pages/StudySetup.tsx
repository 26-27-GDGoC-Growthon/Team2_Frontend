import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { startSession } from '../api/study'
import { useSessionStore } from '../stores/sessionStore'
import type { ApiError, StudyType } from '../types'
import styles from './StudySetup.module.css'

// 서버에는 StudyType enum 값이 그대로 가고, 화면에는 한국어 레이블만 노출한다.
// 순서는 "자주 쓸 법한 것"부터. CUSTOM은 '직접 설정'이라는 뜻으로 마지막에.
const STUDY_TYPES: { value: StudyType; label: string }[] = [
  { value: 'PROGRAMMING', label: '프로그래밍' },
  { value: 'ONLINE_LECTURE', label: '온라인 강의' },
  { value: 'DOCUMENT_WRITING', label: '문서 작성' },
  { value: 'EXAM_PREPARATION', label: '시험 준비' },
  { value: 'READING', label: '독서' },
  { value: 'CUSTOM', label: '직접 설정' },
]

// 공부 시작 설정 화면. 목표와 유형을 입력받아 세션을 만들고 진행 화면으로 이동한다.
// 이미 진행 중인 세션이 있는지는 아직 검사하지 않는다 — Step 2.7에서 "복구" 흐름을 붙일 때 함께 처리.
export default function StudySetup() {
  const navigate = useNavigate()
  const setSession = useSessionStore((s) => s.setSession)

  const [goal, setGoal] = useState('')
  const [studyType, setStudyType] = useState<StudyType>('PROGRAMMING')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!goal.trim()) {
      setError('오늘의 목표를 입력해 주세요.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const session = await startSession({ goal: goal.trim(), studyType })
      setSession(session)
      // replace: setup 뒤로 가기로 다시 돌아오지 못하게(이미 시작된 세션이 있으므로)
      navigate(`/study/session/${session.id}`, { replace: true })
    } catch (err) {
      if (axios.isAxiosError<ApiError>(err) && err.response?.data?.message) {
        setError(err.response.data.message)
      } else {
        setError('세션을 시작할 수 없어요. 잠시 뒤 다시 시도해 주세요.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>공부 시작</h1>
        <p className={styles.subtitle}>오늘의 목표와 공부 유형을 알려 주세요.</p>
      </header>

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <label className={styles.field}>
          <span className={styles.label}>오늘의 목표</span>
          <input
            className={styles.input}
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="알고리즘 2문제 풀기"
            maxLength={60}
            disabled={submitting}
          />
          <span className={styles.hint}>최대 60자</span>
        </label>

        <div className={styles.field}>
          <span className={styles.label}>공부 유형</span>
          {/* 라디오 카드 그리드. 하나만 선택 가능하고 선택 상태를 시각적으로 강조한다 */}
          <div className={styles.typeGrid} role="radiogroup" aria-label="공부 유형">
            {STUDY_TYPES.map((t) => (
              <label
                key={t.value}
                className={
                  studyType === t.value
                    ? `${styles.typeOption} ${styles.typeOptionActive}`
                    : styles.typeOption
                }
              >
                {/* 실제 radio input은 숨기고 label 전체가 클릭 영역이 되게 한다 */}
                <input
                  type="radio"
                  name="studyType"
                  value={t.value}
                  checked={studyType === t.value}
                  onChange={() => setStudyType(t.value)}
                  disabled={submitting}
                  className={styles.srOnly}
                />
                {t.label}
              </label>
            ))}
          </div>
        </div>

        {error && <p className={styles.error}>{error}</p>}

        <button type="submit" className={styles.submit} disabled={submitting}>
          {submitting ? '시작하는 중…' : '지금 시작하기'}
        </button>
      </form>
    </div>
  )
}
