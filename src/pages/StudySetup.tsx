import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import check from '../assets/icons/check.svg'
import laptop from '../assets/icons/laptop.svg'
import playWhite from '../assets/icons/play-white.svg'
import plus from '../assets/icons/plus.svg'
import { errorCode, errorMessage } from '../api/client'
import { getActiveSession, startSession } from '../api/study'
import ui from '../components/ui.module.css'
import type { StudyType } from '../types'
import { defaultGoal, studyTypeLabel } from '../utils/format'
import styles from './StudySetup.module.css'

const TYPES = Object.keys(studyTypeLabel) as StudyType[]
const THRESHOLDS = [
  { seconds: 15, label: '15초' },
  { seconds: 30, label: '30초' },
  { seconds: 60, label: '1분' },
  { seconds: 180, label: '3분' },
]

export default function StudySetup() {
  const navigate = useNavigate()
  const [goal, setGoal] = useState('')
  const [studyType, setStudyType] = useState<StudyType>('PROGRAMMING')
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  // 알림 저장과 세션 적용은 백엔드 설정 API가 붙은 뒤에 연결. 지금은 로컬 상태로 표시만
  const [alertsEnabled, setAlertsEnabled] = useState(true)
  const [alertSeconds, setAlertSeconds] = useState(15)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void startStudy()
  }

  async function startStudy() {
    setLoading(true)
    setError(null)
    setActiveId(null)
    try {
      const s = await startSession({
        goal: goal.trim() || defaultGoal(studyType),
        studyType,
      })
      navigate(`/study/session/${s.id}`)
    } catch (err) {
      setError(errorMessage(err))
      if (errorCode(err) === 'ACTIVE_SESSION_ALREADY_EXISTS') {
        setActiveId((await getActiveSession().catch(() => null))?.id ?? null)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h1 className={styles.title}>공부 준비와 시작</h1>
      <div className={styles.layout}>
        <div className={styles.form}>
          <section className={styles.row}>
            <div className={styles.label} id="type-label">
              공부 유형
            </div>
            <div className={styles.chips} role="radiogroup" aria-labelledby="type-label">
              {TYPES.map((t) => {
                const on = t === studyType
                const cls = [
                  styles.chip,
                  on ? styles.chipOn : '',
                  t === 'CUSTOM' && !on ? styles.chipDashed : '',
                ]
                return (
                  <button
                    key={t}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={cls.join(' ')}
                    onClick={() => setStudyType(t)}
                  >
                    {on && <img src={check} alt="" width={11} />}
                    {!on && t === 'CUSTOM' && <img src={plus} alt="" width={11} />}
                    {studyTypeLabel[t]}
                  </button>
                )
              })}
            </div>
          </section>

          <section className={styles.row}>
            <label className={styles.label} htmlFor="goal">
              공부 목적
            </label>
            <div>
              <input
                id="goal"
                className={styles.input}
                value={goal}
                maxLength={255}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="선택 입력, 예: Spring Boot REST API 과제 구현"
              />
            </div>
          </section>

          <section className={styles.row}>
            <div className={`${styles.label} ${styles.labelTop}`}>딴짓 알림</div>
            <div>
              <div className={styles.alertRow}>
                <div
                  className={`${styles.alertLeft} ${!alertsEnabled ? styles.dim : ''}`}
                >
                  알림 기준
                  <div
                    className={styles.segment}
                    role="radiogroup"
                    aria-label="알림 기준 시간"
                  >
                    {THRESHOLDS.map((t) => (
                      <button
                        key={t.seconds}
                        type="button"
                        role="radio"
                        aria-checked={alertSeconds === t.seconds}
                        disabled={!alertsEnabled}
                        className={alertSeconds === t.seconds ? styles.on : undefined}
                        onClick={() => setAlertSeconds(t.seconds)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={styles.toggle}>
                  {alertsEnabled ? '켜짐' : '꺼짐'}
                  <button
                    type="button"
                    role="switch"
                    aria-label="딴짓 알림"
                    aria-checked={alertsEnabled}
                    className={`${styles.switch} ${!alertsEnabled ? styles.switchOff : ''}`}
                    onClick={() => setAlertsEnabled((v) => !v)}
                  />
                </div>
              </div>
              <p className={styles.hint}>
                알림 저장과 세션 적용은 다음 업데이트에서 연결돼요.
              </p>
            </div>
          </section>

          <section className={`${styles.row} ${styles.rowWide}`}>
            <div className={`${styles.label} ${styles.labelTop}`}>기기 연결</div>
            <div className={styles.devicePlaceholder}>
              <img src={laptop} alt="" width={19} />
              <div className={styles.placeholderText}>
                <div className={styles.placeholderTitle}>기기 연결은 좌측 메뉴에서</div>
                <div className={styles.placeholderSub}>
                  '기기 연결' 메뉴에서 Helper 연결 코드와 휴대폰 QR을 확인할 수 있어요.
                </div>
              </div>
              <Link to="/devices" className={styles.placeholderLink}>
                기기 연결 열기
              </Link>
            </div>
          </section>
        </div>

        <aside className={styles.panel}>
          <h2 className={styles.panelTitle}>시작 전 확인</h2>
          <div className={styles.device}>
            <img src={laptop} alt="" width={19} />
            <div>
              <div className={styles.deviceName}>
                기기 연결 상태는 '기기 연결' 메뉴에서 확인
              </div>
            </div>
          </div>
          <div className={styles.summary}>
            <div className={styles.sumRow}>
              <span className={styles.sumKey}>공부 유형</span>
              <span className={styles.sumVal}>{studyTypeLabel[studyType]}</span>
            </div>
            <div className={styles.sumRow}>
              <span className={styles.sumKey}>딴짓 알림</span>
              <span className={styles.sumVal}>
                {alertsEnabled
                  ? `켜짐, ${
                      THRESHOLDS.find((t) => t.seconds === alertSeconds)?.label ??
                      `${alertSeconds}초`
                    }`
                  : '꺼짐'}
              </span>
            </div>
          </div>
          <button className={`${ui.btn} ${styles.start}`} disabled={loading}>
            <img src={playWhite} alt="" width={10} />
            {loading ? '시작 중…' : '공부 시작하기'}
          </button>
          {error && (
            <p className={`${ui.error} ${styles.msg}`} role="alert">
              {error}
            </p>
          )}
          {activeId && (
            <p className={styles.msg}>
              <Link to={`/study/session/${activeId}`} className={styles.link}>
                진행 중인 공부로 이동
              </Link>
            </p>
          )}
        </aside>
      </div>
    </form>
  )
}
