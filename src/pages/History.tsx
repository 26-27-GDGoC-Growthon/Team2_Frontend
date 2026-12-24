import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { listSessions } from '../api/study'
import type { StudySession } from '../types'
import { formatHM, formatKoreanDuration, studyTypeText } from '../utils/format'
import styles from './History.module.css'

// 공부 기록 목록. 간소판: 서버가 내려준 최신 세션들을 카드 형태로 세로 나열.
// 날짜 그룹핑(오늘/이번 주/이번 달), 필터, 정렬 토글은 Step 3.x에서.
export default function History() {
  const [sessions, setSessions] = useState<StudySession[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listSessions({ limit: 50 })
      .then(setSessions)
      .catch((err) => {
        if (axios.isAxiosError(err) && err.response?.status === 401) {
          setError('다시 로그인해 주세요.')
        } else {
          setError('기록을 불러올 수 없어요.')
        }
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className={styles.page}>
        <p>불러오는 중…</p>
      </div>
    )
  }
  if (error) {
    return (
      <div className={styles.page}>
        <p className={styles.error}>{error}</p>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>공부 기록</h1>
        <p className={styles.sub}>
          지난 세션들을 모아 봤어요. 카드를 눌러 상세를 볼 수 있어요.
        </p>
      </header>

      {sessions.length === 0 ? (
        <div className={styles.empty}>
          <p>아직 기록된 세션이 없어요.</p>
          <Link to="/study/setup" className={styles.cta}>
            공부 시작하기 →
          </Link>
        </div>
      ) : (
        <ul className={styles.list}>
          {sessions.map((s) => (
            <li key={s.id}>
              <SessionCard session={s} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// 카드 1개. props만 받고 가공은 상위 컴포넌트가 진행.
// 상세 지표(공부 시간+비율)는 SessionDetail에서 activities를 돌려 계산하므로
// 목록에서는 서버가 돌려준 세션 필드(시작/종료/유형/목표)만 쓴다.
function SessionCard({ session }: { session: StudySession }) {
  const start = new Date(session.startedAt)
  const end = session.endedAt ? new Date(session.endedAt) : null
  const totalSec = end
    ? Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000))
    : 0
  const dateLabel = `${start.getFullYear()}.${String(start.getMonth() + 1).padStart(
    2,
    '0',
  )}.${String(start.getDate()).padStart(2, '0')}`

  return (
    <Link to={`/history/${session.id}`} className={styles.card}>
      <div className={styles.cardHead}>
        <span className={styles.date}>{dateLabel}</span>
        <span className={styles.time}>{formatHM(start.getTime())}</span>
      </div>
      <h2 className={styles.goal}>{session.goal}</h2>
      <div className={styles.meta}>
        <span className={styles.type}>{studyTypeText(session.studyType)}</span>
        <span className={styles.sep}>+</span>
        <span className={styles.length}>
          {end ? formatKoreanDuration(totalSec) : '진행 중'}
        </span>
        {session.status !== 'COMPLETED' && <span className={styles.active}>진행 중</span>}
      </div>
    </Link>
  )
}
