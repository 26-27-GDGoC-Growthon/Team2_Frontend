import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import check from '../assets/icons/check.svg'
import laptop from '../assets/icons/laptop.svg'
import playWhite from '../assets/icons/play-white.svg'
import plus from '../assets/icons/plus.svg'
import { errorCode, errorMessage } from '../api/client'
import { getNotificationSettings, updateNotificationSettings } from '../api/settings'
import { enterStudyPrep, leaveStudyPrep } from '../api/studyPrep'
import { createSession, getActiveSession, restartSessionClock } from '../api/study'
import ConnectedCheck from '../components/ConnectedCheck'
import FitToViewport from '../components/FitToViewport'
import PhoneFlipDialog from '../components/PhoneFlipDialog'
import flipStyles from '../components/PhoneQrDialog.module.css'
import { holdRemoteSessionStart } from '../hooks/useRemoteSessionStart'
import SetupDevices from '../components/SetupDevices'
import { useDevicePairing } from '../hooks/useDevicePairing'
import ui from '../components/ui.module.css'
import {
  isPhonePlatform,
  type NotificationSettings,
  type StudyType,
} from '../types'
import { defaultGoal, studyTypeLabel } from '../utils/format'
import { isPhoneOpen } from '../utils/phone'
import styles from './StudySetup.module.css'

const TYPES = Object.keys(studyTypeLabel) as StudyType[]
const THRESHOLDS = [
  { seconds: 15, label: '15초' },
  { seconds: 30, label: '30초' },
  { seconds: 60, label: '1분' },
  { seconds: 180, label: '3분' },
]

export default function StudySetup() {
  // 기기 연결은 설정이 아니라 공부 준비 과정에서 한다: Helper(연결 코드) → 연결된 뒤 휴대폰(QR).
  const helperPair = useDevicePairing('DESKTOP')
  const phonePair = useDevicePairing('PHONE')
  const helpers = (helperPair.devices ?? []).filter((d) => !isPhonePlatform(d.platform))
  const helper = {
    loaded: helperPair.devices !== null,
    connected: helpers.find((d) => d.status === 'CONNECTED') ?? null,
    lost: helpers.find((d) => d.status !== 'CONNECTED') ?? null,
  }
  // 홈의 "공부 시작"에서 넘어오면 그때의 설정을 채우고 뒤집기 안내를 바로 띄운다.
  const location = useLocation()
  const preset = location.state as { goal: string; studyType: StudyType; flip: boolean } | null
  const [goal, setGoal] = useState(preset?.goal ?? '')
  const [studyType, setStudyType] = useState<StudyType>(preset?.studyType ?? 'PROGRAMMING')
  const wantFlip = useRef(preset?.flip ?? false)
  const [error, setError] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  // 새로고침했을 때 안내가 다시 뜨지 않게, 읽은 값은 방문 기록에서 지운다.
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])
  const [alerts, setAlerts] = useState<NotificationSettings | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  // 노트북이 공부 준비 화면에 있는 동안 서버에 알린다. 휴대폰은 이때만 "휴대폰을 뒤집어 주세요"를 보여 주고 뒤집어서 공부를 시작한다.
  // flip: 뒤집기 팝업이 떠 있는지도 함께 알린다. 휴대폰이 이 신호로 자기 화면을 노트북 팝업과 같은 순간에 바꾼다.
  const flipShownRef = useRef(false)
  useEffect(() => {
    const ping = () => void enterStudyPrep(flipShownRef.current).catch(() => undefined)
    ping()
    const t = window.setInterval(ping, 4000)
    return () => {
      window.clearInterval(t)
      void leaveStudyPrep().catch(() => undefined)
    }
  }, [])
  // 휴대폰에서 공과사 화면이 열려 있으면 "공부 시작하기"를 눌렀을 때 "휴대폰을 뒤집어 주세요"를 보여 준다.
  const [flipOpen, setFlipOpen] = useState(false)
  const [phoneOpen, setPhoneOpen] = useState(false)
  const flipOpenRef = useRef(false)
  useEffect(() => {
    flipOpenRef.current = flipOpen
  }, [flipOpen])
  // QR·연결 완료·연결 해제 팝업이 떠 있는 동안은 뒤집기 팝업을 미루고(겹쳐 뜨지 않게), 그 팝업이 닫히면 보여 준다.
  const [deviceDialog, setDeviceDialog] = useState(false)
  // "공부 시작하기"로 세션을 만든 뒤 "공부를 시작합니다" 화면을 보여 주는 동안의 세션 id
  const [startingId, setStartingId] = useState<number | null>(null)
  const flipVisible = flipOpen && startingId === null && !deviceDialog
  useEffect(() => {
    flipShownRef.current = flipVisible
    void enterStudyPrep(flipVisible).catch(() => undefined) // 팝업이 뜨거나 사라지는 즉시 알린다
  }, [flipVisible])
  useEffect(() => {
    if (startingId === null) return
    let cancelled = false
    const t = window.setTimeout(() => {
      // 보여 주는 동안 흐른 시간이 타이머에 들어가지 않게 시작 시각을 지금으로 맞춘 뒤 이동한다.
      void restartSessionClock(startingId)
        .catch(() => undefined)
        .then(() => !cancelled && navigate(`/study/session/${startingId}`))
    }, 1600)
    return () => {
      cancelled = true
      window.clearTimeout(t)
    }
  }, [startingId, navigate])
  // 이 화면이 직접 이동하므로 "새 공부 따라가기"는 시작 요청을 보내기 전부터 멈춘다(실시간 알림이 응답보다 먼저 와도 먼저 이동하지 않게).
  const holdRef = useRef<(() => void) | null>(null)
  useEffect(
    () => () => {
      holdRef.current?.()
      holdRef.current = null
    },
    [],
  )
  // 휴대폰 화면이 꺼진(잠긴) 시각. 뒤집기 팝업이 열려 있는 동안 잠기면 5초 뒤 자동으로 시작한다.
  const [phoneLockedAt, setPhoneLockedAt] = useState<string | null>(null)
  useEffect(() => {
    const phones = (phonePair.devices ?? []).filter((d) => isPhonePlatform(d.platform))
    const open = phones.some(isPhoneOpen)
    // 다른 휴대폰이 켜져 있으면 잠긴 휴대폰은 무시한다
    const locked = open
      ? null
      : (phones.find((d) => d.hiddenAt && Date.now() - new Date(d.hiddenAt).getTime() < 10 * 60_000)
          ?.hiddenAt ?? null)
    setPhoneLockedAt(locked)
    // 이미 잠겨 있던 휴대폰은 팝업을 띄우지 않는다. 팝업이 열려 있는 동안 잠긴 경우만 유지한다(5초 뒤 자동 시작).
    setPhoneOpen(open || (locked !== null && flipOpenRef.current))
  }, [phonePair.devices])
  useEffect(() => {
    if (!phoneOpen) {
      setFlipOpen(false) // 휴대폰 브라우저가 닫히면 안내도 닫는다
      return
    }
    if (!wantFlip.current) return
    let alive = true
    getActiveSession()
      .catch(() => null)
      .then((s) => {
        if (!alive) return
        wantFlip.current = false
        if (!s) setFlipOpen(true)
      })
    return () => {
      alive = false
    }
  }, [phoneOpen])

  // 공부 화면 코드를 미리 받아 두어 시작 버튼을 누른 뒤 기다리지 않게 한다.
  useEffect(() => {
    void import('./StudySessionPage')
  }, [])

  useEffect(() => {
    getNotificationSettings()
      .then(setAlerts)
      .catch(() => undefined)
  }, [])

  /** 알림 설정은 설정 화면과 같은 값이다. 먼저 화면을 바꾸고 저장이 실패하면 되돌린다. */
  async function changeAlerts(patch: Partial<NotificationSettings>) {
    if (!alerts) return
    const before = alerts
    setAlerts({ ...alerts, ...patch })
    setNotice(null)
    try {
      setAlerts(await updateNotificationSettings(patch))
    } catch (e) {
      setAlerts(before)
      setNotice(`알림 설정을 저장하지 못했어요. ${errorMessage(e)}`)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void requestStart()
  }

  /** 휴대폰이 열려 있으면 뒤집기 안내를 먼저 띄우고, 아니면 바로 시작한다. */
  async function requestStart() {
    wantFlip.current = false
    if (!phoneOpen) return startStudy()
    setLoading(true)
    const active = await getActiveSession().catch(() => null)
    setLoading(false)
    // 이미 진행 중인 공부가 있으면 시작을 시도해 그 안내를 보여 준다.
    if (active) return startStudy()
    setFlipOpen(true)
  }

  async function startStudy() {
    setLoading(true)
    setError(null)
    setActiveId(null)
    holdRef.current ??= holdRemoteSessionStart()
    try {
      const s = await createSession(goal.trim() || defaultGoal(studyType), studyType)
      // 휴대폰으로 시작할 때와 똑같이 체크 표시와 "공부를 시작합니다"를 먼저 보여 준 뒤 공부 화면으로 넘어간다.
      setStartingId(s.id)
    } catch (err) {
      holdRef.current?.()
      holdRef.current = null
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
      {/* 제목은 다른 화면과 같은 크기로 두고, 그 아래 내용만 화면에 맞춰 줄인다 */}
      <h1 className={styles.title}>공부 준비와 시작</h1>
      <FitToViewport>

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
                  placeholder="선택 입력 · 예: Spring Boot REST API 과제 구현"
                />
              </div>
            </section>

            <section className={styles.row}>
              <div className={`${styles.label} ${styles.labelTop}`}>딴짓 알림</div>
              <div>
                <div className={styles.alertRow}>
                  <div
                    className={`${styles.alertLeft} ${alerts?.enabled === false ? styles.dim : ''}`}
                  >
                    알림 기준
                    <div className={styles.segment} role="radiogroup" aria-label="알림 기준 시간">
                      {THRESHOLDS.map((t) => (
                        <button
                          key={t.seconds}
                          type="button"
                          role="radio"
                          aria-checked={alerts?.firstAlertSeconds === t.seconds}
                          disabled={!alerts || !alerts.enabled}
                          className={
                            alerts?.firstAlertSeconds === t.seconds ? styles.on : undefined
                          }
                          onClick={() => void changeAlerts({ firstAlertSeconds: t.seconds })}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className={styles.toggle}>
                    {alerts?.enabled === false ? '꺼짐' : '켜짐'}
                    <button
                      type="button"
                      role="switch"
                      aria-label="딴짓 알림"
                      aria-checked={alerts?.enabled ?? true}
                      disabled={!alerts}
                      className={`${styles.switch} ${alerts?.enabled === false ? styles.switchOff : ''}`}
                      onClick={() => void changeAlerts({ enabled: !(alerts?.enabled ?? true) })}
                    />
                  </div>
                </div>
                {notice && (
                  <p className={styles.hint} role="alert">
                    {notice}
                  </p>
                )}
              </div>
            </section>

            <section className={`${styles.row} ${styles.rowWide}`}>
              <div className={`${styles.label} ${styles.labelTop}`}>기기 연결</div>
              <SetupDevices
                helper={helperPair}
                phone={phonePair}
                quiet={flipVisible}
                onDialogChange={setDeviceDialog}
              />
            </section>
          </div>

          <aside className={styles.panel}>
            <h2 className={styles.panelTitle}>시작 전 확인</h2>
            <div className={styles.device}>
              <img src={laptop} alt="" width={19} />
              <div>
                <div className={styles.deviceName}>
                  {helper.connected ? `${helper.connected.deviceName} 연결됨` : '연결된 기기 없음'}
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
                  {alerts
                    ? alerts.enabled
                      ? `켜짐 · ${THRESHOLDS.find((t) => t.seconds === alerts.firstAlertSeconds)?.label ?? `${alerts.firstAlertSeconds}초`}`
                      : '꺼짐'
                    : '—'}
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
      </FitToViewport>
      {startingId !== null && (
        <div className={flipStyles.flashFull}>
          <ConnectedCheck title="공부를 시작하였습니다." />
        </div>
      )}
      {flipVisible && (
        <PhoneFlipDialog
          lockedAt={phoneLockedAt}
          goal={goal.trim() || defaultGoal(studyType)}
          studyType={studyType}
          onStartNow={() => {
            setFlipOpen(false)
            void startStudy()
          }}
          onClose={() => setFlipOpen(false)}
        />
      )}
    </form>
  )
}
