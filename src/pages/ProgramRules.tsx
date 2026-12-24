import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  createProgramRule,
  deleteProgramRule,
  listProgramRules,
  type ProgramRule,
} from '../api/programRules'
import type { Classification } from '../types'
import styles from './ProgramRules.module.css'

// 노출 분류: UNKNOWN 제외(기존 방침과 동일)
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

// 프로그램별 분류 규칙 관리: 조회, 추가, 삭제
// 수정은 삭제 후 재추가로 대체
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

  async function handleAdd(e: FormEvent) {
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

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`"${name}" 규칙을 삭제할까요?`)) return
    try {
      await deleteProgramRule(id)
      setRules((prev) => prev.filter((r) => r.id !== id))
    } catch {
      setError('삭제에 실패했어요.')
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>프로그램 규칙</h1>
          <p className={styles.subtitle}>
            등록한 프로그램은 AI 판정보다 먼저 이 분류로 기록돼요.
          </p>
        </div>
      </div>

      <div className={styles.card}>
        <section className={styles.block} aria-label="규칙 추가">
          <div className={styles.blockLabel}>
            <div className={styles.blockTitle}>규칙 추가</div>
            <div className={styles.blockDesc}>
              프로그램 이름과 분류를 함께 저장해요
            </div>
          </div>
          <form className={styles.blockBody} onSubmit={handleAdd}>
            <input
              className={styles.input}
              type="text"
              placeholder="프로그램 이름, 예: Visual Studio Code"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              disabled={submitting}
              maxLength={120}
            />
            <div className={styles.formRow}>
              <select
                className={styles.selectNative}
                value={classification}
                onChange={(e) =>
                  setClassification(e.target.value as Classification)
                }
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
            </div>
            {error && (
              <p className={styles.msg} role="alert">
                {error}
              </p>
            )}
          </form>
        </section>

        <section className={styles.block} aria-label="등록된 프로그램">
          <div className={styles.blockLabel}>
            <div className={styles.blockTitle}>등록된 프로그램</div>
            <div className={styles.blockDesc}>
              {loading ? '불러오는 중…' : `${rules.length}개`}
            </div>
          </div>
          <div className={styles.blockBody}>
            {loading ? (
              <p className={styles.empty}>불러오는 중…</p>
            ) : rules.length === 0 ? (
              <div className={styles.empty}>
                <div className={styles.emptyTitle}>
                  아직 등록된 프로그램이 없어요
                </div>
                <div className={styles.emptySub}>
                  위에서 규칙을 추가하면 여기에 쌓여요.
                </div>
              </div>
            ) : (
              <ul className={styles.list}>
                {rules.map((r) => (
                  <li key={r.id} className={styles.row}>
                    <span className={styles.rowName}>{r.programName}</span>
                    <span className={styles.badge} data-cls={r.classification}>
                      {LABEL[r.classification]}
                    </span>
                    <button
                      className={styles.del}
                      onClick={() => void handleDelete(r.id, r.programName)}
                      type="button"
                    >
                      삭제
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
