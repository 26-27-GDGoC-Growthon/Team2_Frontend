import { useEffect, useRef, useState } from 'react'
import { errorMessage } from '../api/client'
import { updateSession } from '../api/study'
import type { StudySession, StudyType } from '../types'
import { studyTypeLabel } from '../utils/format'
import styles from './SessionEditDialog.module.css'

const TYPES = Object.keys(studyTypeLabel) as StudyType[]

interface Props {
  session: StudySession
  onClose: () => void
  onSaved: (s: StudySession) => void
}

// 공부 기록의 목적과 공부 유형을 고친다. 활동 기록과 시간은 바꾸지 않는다
export default function SessionEditDialog({ session, onClose, onSaved }: Props) {
  const [goal, setGoal] = useState(session.goal)
  const [type, setType] = useState<StudyType>(session.studyType)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    inputRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const changed = goal.trim() !== session.goal || type !== session.studyType

  async function save() {
    if (!goal.trim()) return setMessage('공부 목적을 적어 주세요.')
    setBusy(true)
    setMessage(null)
    try {
      onSaved(
        await updateSession(session.id, { goal: goal.trim(), studyType: type }),
      )
      onClose()
    } catch (e) {
      setMessage(`저장하지 못했어요. ${errorMessage(e)}`)
      setBusy(false)
    }
  }

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="se-title"
      >
        <h2 id="se-title" className={styles.title}>
          기록 수정
        </h2>
        <label className={styles.label} htmlFor="se-goal">
          공부 목적
        </label>
        <input
          id="se-goal"
          ref={inputRef}
          className={styles.input}
          value={goal}
          maxLength={255}
          onChange={(e) => setGoal(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && changed && !busy && void save()}
        />
        <span className={styles.label} id="se-type">
          공부 유형
        </span>
        <div className={styles.chips} role="radiogroup" aria-labelledby="se-type">
          {TYPES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              className={`${styles.chip} ${type === t ? styles.chipOn : ''}`}
              onClick={() => setType(t)}
            >
              {studyTypeLabel[t]}
            </button>
          ))}
        </div>
        <p className={styles.hint}>
          활동 기록과 공부 시간은 바뀌지 않아요. 유형을 바꾸면 이후 AI가 판단하는 기준이 달라져요.
        </p>
        {message && (
          <p className={styles.msg} role="alert">
            {message}
          </p>
        )}
        <div className={styles.foot}>
          <button className={styles.btn} onClick={onClose}>
            취소
          </button>
          <button
            className={`${styles.btn} ${styles.primary}`}
            disabled={busy || !changed}
            onClick={() => void save()}
          >
            {busy ? '저장 중…' : '저장'}
          </button>
        </div>
      </div>
    </div>
  )
}
