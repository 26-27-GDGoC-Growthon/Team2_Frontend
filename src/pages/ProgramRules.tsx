import { useEffect, useState } from 'react'
import axios from 'axios'
import {
  createProgramRule,
  deleteProgramRule,
  listProgramRules,
  type ProgramRule,
} from '../api/programRules'
import type { Classification } from '../types'
import styles from './ProgramRules.module.css'

// 노출 분류: UNKNOWN 제외(Demo 방침과 동일).
const OPTIONS: { value: Classification; label: string }[] = [
  { value: 'STUDY_ESTIMATED', label: '공부' },
  { value: 'DISTRACTION_CANDIDATE', label: '딴짓' },
  { value: 'BREAK', label: '휴식' },
]

const LABEL: Record<Classification, string> = {
  STUDY_ESTIMATED: '공부',
  DISTRACTION_CANDIDATE: '딴짓',
  BREAK: '휴식',
  UNKNOWN: '확인 필요',
}

// 프로그램별 분류 규칙 관리: 조회+추가+삭제 3가지.
// 간소판: 수정은 삭제 후 재추가로 대체.
export default function ProgramRules() {
  const [rules, setRules] = useState<ProgramRule[]>([])
  const [programName, setProgramName] = useState('')
  const [classification, setClassification] =
    useState<Classification>('STUDY_ESTIMATED')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    listProgramRules()
      .then(setRules)
      .catch(() => setError('목록을 불러오지 못했어요.'))
      .finally(() => setLoading(false))
  }, [])

  // 추가 폼: 공백 거르고, 중복 프로그램명 서버 에러도 간단히 안내.
  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    const name = programName.trim()
    if (!name) return
    setSubmitting(true)
    setError(null)
    try {
      const rule = await createProgramRule(name, classification)
      setRules((prev) => [...prev, rule])
      setProgramName('')
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        setError('이미 등록한 프로그램이에요.')
      } else {
        setError('추가에 실패했어요.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteProgramRule(id)
      setRules((prev) => prev.filter((r) => r.id !== id))
    } catch {
      setError('삭제에 실패했어요.')
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>프로그램 규칙</h1>
        <p className={styles.sub}>
          등록한 프로그램은 AI 판정보다 먼저 이 분류로 기록돼요.
        </p>
      </header>

      {/* 추가 폼 */}
      <form className={styles.form} onSubmit={handleAdd}>
        <input
          className={styles.input}
          type="text"
          placeholder="프로그램 이름 (예: Visual Studio Code)"
          value={programName}
          onChange={(e) => setProgramName(e.target.value)}
          disabled={submitting}
        />
        <select
          className={styles.select}
          value={classification}
          onChange={(e) => setClassification(e.target.value as Classification)}
          disabled={submitting}
        >
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <button
          className={styles.add}
          type="submit"
          disabled={submitting || !programName.trim()}
        >
          추가
        </button>
      </form>

      {error && <p className={styles.error}>{error}</p>}

      {/* 목록 */}
      <section className={styles.listWrap}>
        {loading ? (
          <p className={styles.empty}>불러오는 중…</p>
        ) : rules.length === 0 ? (
          <p className={styles.empty}>등록된 프로그램이 없어요.</p>
        ) : (
          <ul className={styles.list}>
            {rules.map((r) => (
              <li key={r.id} className={styles.item}>
                <div className={styles.itemName}>{r.programName}</div>
                <span
                  className={styles.badge}
                  data-cls={r.classification}
                >
                  {LABEL[r.classification]}
                </span>
                <button
                  className={styles.del}
                  onClick={() => handleDelete(r.id)}
                  type="button"
                  aria-label="삭제"
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
