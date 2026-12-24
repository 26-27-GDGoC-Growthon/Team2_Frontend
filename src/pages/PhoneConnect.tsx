import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ConnectedCheck from '../components/ConnectedCheck'
import ConfirmEndDialog from '../components/ConfirmEndDialog'
import SwipeUpCover from '../components/SwipeUpCover'
import FlipMotion from '../components/FlipMotion'
import QrScanner from '../components/QrScanner'
import circleCheck from '../assets/icons/circle-check-dark.svg'
import laptop from '../assets/icons/laptop-sm.svg'
import mobileGray from '../assets/icons/mobile-gray.svg'
import playWhite from '../assets/icons/play-white.svg'
import { errorCode, errorMessage } from '../api/client'
import {
  clearPhone,
  confirmPhone,
  getPhone,
  phoneActiveSession,
  phoneStudyPrep,
  phoneStudyPrepState,
  phoneCompleteSession,
  phonePauseSession,
  phoneResumeSession,
  phoneCreateSession,
  phoneDisconnect,
  phoneHeartbeat,
  phoneHiddenBeacon,
  phoneListSessions,
  phoneRealtimeEvents,
  setPhone,
  type PhoneIdentity,
} from '../api/phone'
import { useElapsed } from '../hooks/useElapsed'
import { useFlipSensor } from '../hooks/useFlipSensor'
import { useWakeLock } from '../hooks/useWakeLock'
import type { SensorState, StudySession, StudyType } from '../types'
import { LongPollClient } from '../utils/longPollClient'
import { REALTIME_ENABLED } from '../realtime/bus'
import { defaultGoal, formatClock, formatHMS, studyTypeLabel } from '../utils/format'
import styles from './PhoneConnect.module.css'

type Phase = 'ready' | 'armed' | 'blocked'

interface PermissionApi {
  requestPermission?: () => Promise<'granted' | 'denied'>
}
const orientationApi = (): PermissionApi | undefined =>
  (window as unknown as { DeviceOrientationEvent?: PermissionApi }).DeviceOrientationEvent
/** iOS 13+는 사용자가 누른 뒤에만 센서 권한을 허용할 수 있다. */
const needsPermission = () => typeof orientationApi()?.requestPermission === 'function'
const TYPES = Object.keys(studyTypeLabel) as StudyType[]
const HEARTBEAT_MS = 15_000
/** 이 휴대폰이 직접 시작한 세션 id(탭 단위). 다른 곳(노트북 등)에서 시작된 세션의 타이머는 휴대폰에 띄우지 않는다. */
const STARTED_KEY = 'gg-phone-started'
/** 이 휴대폰에서 센서 권한을 한 번 허용했다는 표시. 있으면 시작하기 덮개 없이 센서를 바로 켠다. */
const SENSOR_OK_KEY = 'gg-phone-sensor-ok'

/** 권한 요청 없이 센서 값이 실제로 들어오는지만 잠깐 확인한다(이미 허용된 기기만 값이 온다). */
function probeOrientation(ms = 1200): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      window.removeEventListener('deviceorientation', onEvt)
      window.clearTimeout(timer)
      resolve(ok)
    }
    const onEvt = (e: DeviceOrientationEvent) => {
      if (e.beta != null && e.gamma != null) done(true)
    }
    const timer = window.setTimeout(() => done(false), ms)
    window.addEventListener('deviceorientation', onEvt)
  })
}
/** "공부를 시작하였습니다."를 보여 주는 시간(노트북과 같다) */
const STARTED_FLASH_MS = 1600
/** 노트북의 뒤집기 팝업 신호를 기다리는 최대 시간 */
const HOLD_MAX_MS = 6000
const ENDED_KEY = 'gg-phone-ended'

/**
 * 휴대폰으로 접속했을 때 보는 화면.
 * 노트북의 기기 연결 화면 QR을 스캔하면 이 휴대폰이 기기로 등록되고(연결 코드), 연결된 뒤에만 뒤집어서 시작할 수 있다.
 * 로그인·코드 직접 입력 없이 QR로만 인증한다. 연결된 뒤에는 수동으로도 시작할 수 있다.
 */
export default function PhoneConnect() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [phone, setPhoneState] = useState<PhoneIdentity | null>(getPhone)
  const [active, setActive] = useState<StudySession | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [laptopOnline, setLaptopOnline] = useState<boolean | null>(null)
  const [goal, setGoal] = useState('')
  const [type, setType] = useState<StudyType>('PROGRAMMING')
  const [phase, setPhase] = useState<Phase>('ready')
  const [sensor, setSensor] = useState<SensorState | null>(null)
  const [probing, setProbing] = useState(false) // 허용 여부를 확인하는 동안은 덮개를 띄우지 않는다
  const [debug, setDebug] = useState<string | null>(null)
  const [armedAt, setArmedAt] = useState<number | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // 연결에 실패하면 카메라를 다시 켜서 새 QR을 바로 스캔할 수 있게 한다.
  const [scanKey, setScanKey] = useState(0)
  // 연결되면(QR 스캔 직후든, 저장된 연결로 다시 열었든) 이 화면에서도 체크 표시와 "연결 완료"를 한 번 보여 준다.
  const [flash, setFlash] = useState(false)
  const flashed = useRef(false)
  // 스와이프를 너무 빨리 해도 노트북의 "뒤집어 내려놓아 주세요" 팝업과 같은 순간에 보이도록, 서버가 알려 주는 신호(flip)가 올 때까지 다음 화면을 가린다.
  const [revealHold, setRevealHold] = useState(false)
  const holdAlive = useRef(true)
  useEffect(
    () => () => {
      holdAlive.current = false
    },
    [],
  )
  function holdForLaptop() {
    const startedAt = Date.now()
    const poll = async () => {
      const r = await phoneStudyPrepState().catch(() => null)
      if (!holdAlive.current) return
      // 노트북 팝업이 떠 있거나, 노트북이 준비 화면을 떠났거나, 신호를 못 받는 채 너무 오래 걸리면 더 기다리지 않는다.
      if (!r || !r.preparing || r.flip || Date.now() - startedAt > HOLD_MAX_MS) {
        setRevealHold(false)
        return
      }
      setRevealHold(true)
      window.setTimeout(() => void poll(), 200)
    }
    void poll()
  }
  useEffect(() => {
    if (!flash) return
    const t = window.setTimeout(() => setFlash(false), 1500) // 노트북 연결 완료 팝업과 같은 길이
    return () => window.clearTimeout(t)
  }, [flash])
  // 진행 중이던 공부가 끝나면(노트북에서 종료했을 때 등) "공부를 종료하였습니다."를 "확인"을 누를 때까지 계속 보여 준다. 연결은 그대로 두어 다음 공부에 QR을 다시 찍지 않는다.
  const [ended, setEndedState] = useState(() => sessionStorage.getItem(ENDED_KEY) === '1')
  const setEnded = (v: boolean) => {
    if (v) sessionStorage.setItem(ENDED_KEY, '1')
    else sessionStorage.removeItem(ENDED_KEY)
    setEndedState(v)
  }
  const prevActive = useRef<number | null>(null)
  useEffect(() => {
    if (loaded && prevActive.current !== null && active === null) {
      setEnded(true)
      // 아직 뒤집어 둔 채일 수 있으니, 종료 화면을 닫기 전에는 뒤집기를 감지하지 않는다.
      setPhase('ready')
      setSensor(null)
      setArmedAt(null)
    }
    prevActive.current = active ? active.id : null
    if (active && sessionStorage.getItem(ENDED_KEY)) {
      sessionStorage.removeItem(ENDED_KEY) // 새 공부가 시작되면 이전 종료 화면은 지운다
      setEndedState(false)
    }
  }, [active, loaded])
  const elapsed = useElapsed(active)
  // 타이머는 이 휴대폰이 뒤집기/수동으로 직접 시작한(또는 뒤집어서 이어받은) 세션에서만 보여 준다.
  const startedHere = !!active && sessionStorage.getItem(STARTED_KEY) === String(active.id)
  // 노트북에서 먼저 시작한 공부가 있고 이 휴대폰은 아직 뒤집지 않았다면, 뒤집는 순간 이 휴대폰의 타이머 화면으로 넘어간다.
  const waitingFlip = !active || !startedHere
  // 노트북이 공부 준비 화면에 있을 때만 뒤집어서 공부를 시작할 수 있다(그 밖의 화면에서는 "공부 준비 중"만 보여 준다).
  const [prep, setPrep] = useState(false)
  useEffect(() => {
    if (!phone || !loaded || active) return
    let alive = true
    const poll = () =>
      phoneStudyPrep()
        .then((v) => alive && setPrep(v))
        .catch(() => undefined)
    poll()
    const t = window.setInterval(poll, 2000)
    return () => {
      alive = false
      window.clearInterval(t)
    }
  }, [phone, loaded, active])
  // 이 휴대폰이 열려 있는 동안 노트북에서 새 공부를 시작하면(뒤집지 않았어도) 수동 시작처럼 이어받아 "타이머 시작됨"으로 동기화한다.
  // 휴대폰을 연 시점에 이미 진행 중이던 공부는 이어받지 않는다(그 경우는 뒤집을 때 이어받는다).
  const sawIdle = useRef(false)
  // 값은 팝업을 보여 줄 남은 시간(ms). 노트북은 세션을 만든 뒤 1.6초 보여 주므로, 서버 시각 기준으로 남은 시간만 보여 줘 두 화면이 거의 동시에 꺼진다.
  const [startedFlash, setStartedFlash] = useState<number | null>(null)
  useEffect(() => {
    if (startedFlash === null) return
    const t = window.setTimeout(() => setStartedFlash(null), startedFlash)
    return () => window.clearTimeout(t)
  }, [startedFlash])
  useEffect(() => {
    if (!loaded || !phone) return
    if (!active) {
      sawIdle.current = true
      return
    }
    if (sawIdle.current && !startedHere) {
      sawIdle.current = false
      sessionStorage.setItem(STARTED_KEY, String(active.id))
      // 노트북에서 수동으로 시작했으니 이 화면에서도 "공부를 시작하였습니다."를 보여 준다(노트북 팝업이 끝날 때까지 남은 시간만큼).
      const age = new Date(active.serverTime).getTime() - new Date(active.startedAt).getTime() || 0
      const left = STARTED_FLASH_MS + 100 - age // 100ms는 노트북이 응답을 받기까지의 왕복 시간
      if (left > 200) setStartedFlash(Math.min(left, STARTED_FLASH_MS + 100))
      setActive({ ...active })
    }
  }, [loaded, phone, active, startedHere])
  const usedCode = useRef<string | null>(null)

  // 휴대폰은 QR로 등록한 기기 토큰으로만 서버와 통신한다(로그인 계정으로는 쓰지 않는다).
  const ops = {
    active: phoneActiveSession,
    list: phoneListSessions,
    create: phoneCreateSession,
  }
  const opsRef = useRef(ops)
  useEffect(() => {
    opsRef.current = ops
  })

  const connect = useCallback(
    async (code: string) => {
      setBusy(true)
      setMessage(null)
      try {
        const p = await confirmPhone(code)
        setPhone(p)
        setPhoneState(p)
        // 브라우저가 저장소를 임의로 지우지 않도록 요청한다(연결 정보가 남아 있어야 다음 공부에 QR을 생략할 수 있다).
        void navigator.storage?.persist?.().catch(() => undefined)
        setMessage(
          p.nickname
            ? `${p.nickname}님 계정으로 연결되었어요. 로그인은 필요 없어요.`
            : '이 휴대폰이 연결되었어요.',
        )
        navigate('/m', { replace: true })
      } catch (e) {
        setMessage(
          errorCode(e) === 'PAIRING_CODE_INVALID'
            ? 'QR이 만료됐거나 이미 사용됐어요. 노트북의 기기 연결 화면에서 새 QR을 만들어 다시 스캔해 주세요.'
            : `연결하지 못했어요. ${errorMessage(e)}`,
        )
        navigate('/m', { replace: true })
      } finally {
        setBusy(false)
        setScanKey((n) => n + 1)
      }
    },
    [navigate],
  )

  // QR로 열린 주소(?code=…)면 연결 코드로 이 휴대폰을 등록한다. 코드는 한 번만 쓸 수 있어 한 번만 보낸다.
  const code = params.get('code')
  useEffect(() => {
    if (code && usedCode.current !== code) {
      usedCode.current = code
      void connect(code)
    }
  }, [code, connect])

  const refresh = useCallback(async () => {
    // 아직 QR로 연결되지 않은 휴대폰은 서버에 묻지 않는다(토큰이 없어 401 오류만 화면에 뜬다).
    if (!getPhone()) {
      setActive(null)
      setLoaded(true)
      return
    }
    try {
      const act = await opsRef.current.active().catch((e) => {
        if (errorCode(e) === 'NOT_FOUND') return null
        throw e
      })
      setActive(act)
    } catch (e) {
      if (getPhone() === null && phone) setPhoneState(null)
      setMessage(errorMessage(e))
    } finally {
      setLoaded(true)
    }
  }, [phone])

  // 실시간 알림(롱 폴링): 노트북·웹에서 공부가 시작되거나 끝나면 서버가 바로 알려 주고, 그때 다시 조회한다.
  // 연결이 끊겨 있는 동안만 아래의 짧은 주기 조회가 대신한다.
  const [rtOnline, setRtOnline] = useState(false)
  const refreshRef = useRef(refresh)
  useEffect(() => {
    refreshRef.current = refresh
  })
  const phoneId = phone?.deviceId ?? null
  useEffect(() => {
    if (phoneId === null || !REALTIME_ENABLED) return
    const client = new LongPollClient({
      fetchEvents: phoneRealtimeEvents,
      onConnected: () => void refreshRef.current(),
      onEvent: (e) => e.type.startsWith('SESSION_') && void refreshRef.current(),
      onStatus: setRtOnline,
    })
    client.start()
    return () => {
      client.stop()
      setRtOnline(false)
    }
  }, [phoneId])

  useEffect(() => {
    void refresh()
    // 공부 중에는 종료를 빨리 알아차리도록 자주 확인한다. 실시간 연결이 있으면 안전망으로만 10초마다 확인한다.
    const t = window.setInterval(
      () => void refresh(),
      rtOnline ? 10_000 : active ? 2_000 : phone ? 500 : 10_000,
    )
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh, active, rtOnline, phone])

  // 연결된 휴대폰은 주기적으로 "살아 있음"과 센서 상태를 알린다. 노트북 화면의 휴대폰 연결 상태가 이것으로 정해진다.
  useEffect(() => {
    if (!phone) return
    let stopped = false
    const beat = () =>
      phoneHeartbeat(phone.deviceId, sensor)
        .then((r) => {
          if (stopped) return
          setLaptopOnline(r.laptopConnected)
          if (!flashed.current) {
            flashed.current = true
            setFlash(true)
          }
        })
        .catch(() => {
          if (!stopped && getPhone() === null) {
            flashed.current = false // 다시 연결하면 연결 완료 팝업을 또 보여 준다
            setPhoneState(null)
            setReleased('laptop')
          }
        })
    void beat()
    const t = window.setInterval(() => void beat(), HEARTBEAT_MS)
    // 화면이 꺼지거나 가려지면 곧 페이지가 멈추므로 그 전에 "가려졌어요"를 알린다(노트북이 잠금을 알아차린다). 다시 보이면 평소 신호로 지운다.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void beat()
      else phoneHiddenBeacon(phone.deviceId)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      window.clearInterval(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [phone, sensor])

  // 공부 목적 기본값: 가장 최근에 공부한 목적(진행 중인 세션이 없을 때만 쓴다).
  useEffect(() => {
    if (!phone) return
    opsRef.current
      .list()
      .then((list) => {
        if (list[0]) {
          setGoal((g) => g || list[0].goal)
          setType(list[0].studyType)
        }
      })
      .catch(() => undefined)
  }, [phone])

  const start = useCallback(
    async (how: 'flip' | 'manual') => {
      setBusy(true)
      setMessage(null)
      try {
        const created = await opsRef.current.create(goal.trim() || defaultGoal(type), type)
        sessionStorage.setItem(STARTED_KEY, String(created.id))
        setActive(created)
        if (how === 'manual') setStartedFlash(STARTED_FLASH_MS) // 휴대폰에서 직접 시작하면 체크 표시와 "공부를 시작하였습니다."를 보여 준다
      } catch (e) {
        if (errorCode(e) === 'ACTIVE_SESSION_ALREADY_EXISTS') await refresh()
        else setMessage(`시작하지 못했어요. ${errorMessage(e)}`)
        if (how === 'flip') setPhase('ready')
      } finally {
        setBusy(false)
      }
    },
    [goal, type, refresh],
  )

  useFlipSensor(
    phase === 'armed' && (active ? waitingFlip : prep),
    () => {
      if (active) {
        // 노트북에서 시작한 공부를 휴대폰 뒤집기로 이어받는다: "타이머 시작됨" 화면으로
        sessionStorage.setItem(STARTED_KEY, String(active.id))
        setActive({ ...active })
        return
      }
      void start('flip')
    },
    () => {
      setDebug('센서 값이 2.5초 동안 들어오지 않음(deviceorientation 이벤트 없음)')
      setSensor('UNSUPPORTED')
      setPhase('blocked')
    },
  )

  /**
   * 센서(뒤집기 감지)를 켠다. auto=true는 사용자가 누르지 않고 화면이 알아서 켜는 경우다:
   * 안드로이드 등 권한 확인이 필요 없는 기기는 그대로 켜지고, iOS처럼 "누른 뒤에만" 허용되는 기기에서
   * 아직 누른 적이 없어 막히면 거부로 처리하지 않고 첫 터치를 기다린다.
   */
  // 공부를 시작하기 전(뒤집기를 기다리는 동안)에는 화면이 꺼지지 않게 한다. 화면이 잠기면 센서가 멈춘다.
  useWakeLock(!!phone && !ended && !startedHere && (active ? phase === 'armed' : prep))

  async function enableSensor(auto = false) {
    if (!phone) {
      if (!auto)
        setMessage('먼저 노트북의 기기 연결 화면에서 QR을 스캔해 이 휴대폰을 연결해 주세요.')
      return
    }
    setMessage(null)
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      setSensor('UNSUPPORTED')
      return setPhase('blocked')
    }
    if (needsPermission()) {
      // 터치 없이 requestPermission을 부르면 iOS가 막으므로, 자동 시도에서는 요청하지 않는다.
      // 전에 허용한 기기는 센서 값이 이미 들어오니 그걸로 확인해 덮개 없이 켜고, 아니면 시작하기 버튼 탭(사용자 동작)에서 요청한다.
      if (auto) {
        if (!localStorage.getItem(SENSOR_OK_KEY)) return
        setProbing(true)
        const ok = await probeOrientation()
        setProbing(false)
        if (!ok) {
          localStorage.removeItem(SENSOR_OK_KEY)
          return
        }
      } else try {
        const result = await orientationApi()!.requestPermission!()
        if (result !== 'granted') {
          localStorage.removeItem(SENSOR_OK_KEY)
          setDebug(`requestPermission 결과: ${result}`)
          // 자동 시도(터치 전)는 iOS가 거부 응답을 돌려줘도 사용자가 거부한 게 아니다: 첫 터치에서 다시 시도한다
          if (auto) return
          setSensor('DENIED')
          return setPhase('blocked')
        }
      } catch (e) {
        localStorage.removeItem(SENSOR_OK_KEY)
        setDebug(`requestPermission 오류: ${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}`)
        if (auto) return // 아직 화면을 누른 적이 없어 iOS가 막았다: 첫 터치에서 다시 시도한다
        setSensor('DENIED')
        return setPhase('blocked')
      }
    }
    localStorage.setItem(SENSOR_OK_KEY, '1')
    setSensor('GRANTED')
    setArmedAt(Date.now())
    setPhase('armed')
  }

  /**
   * 차단 화면의 "권한 허용하기". iOS는 한 번 거부하면 같은 페이지에서는 팝업을 다시 띄우지 않으므로,
   * 눌렀을 때 허용되면 바로 센서를 켜고, 여전히 거부면 페이지를 새로 열어 "시작하기 버튼"부터 다시 하게 한다(연결은 유지된다).
   */
  async function retryPermission() {
    try {
      const result = await orientationApi()!.requestPermission!()
      if (result === 'granted') {
        localStorage.setItem(SENSOR_OK_KEY, '1')
        setSensor('GRANTED')
        setArmedAt(Date.now())
        setPhase('armed')
        return
      }
    } catch {
      // 팝업이 막혔다: 아래에서 새로 연다
    }
    window.location.reload()
  }

  // 연결된 휴대폰은 버튼 없이 센서를 자동으로 켠다(공부 중이 아닐 때, 한 번만). iOS는 사용자가 한 번 터치해야 하므로 첫 터치에서 켠다.
  const autoSensor = useRef(false)
  const enableRef = useRef(enableSensor)
  useEffect(() => {
    enableRef.current = enableSensor
  })
  useEffect(() => {
    if (
      !phone ||
      !loaded ||
      startedHere ||
      ended ||
      sensor !== null ||
      phase !== 'ready' ||
      autoSensor.current
    )
      return
    autoSensor.current = true
    void enableRef.current(true)
  }, [phone, loaded, startedHere, ended, sensor, phase])

  /** 종료 화면의 "확인": 연결은 그대로 두고 다음 공부를 준비하는 화면으로 돌아간다(QR을 다시 찍지 않는다). */
  function dismissEnded() {
    setEnded(false)
    autoSensor.current = false // 센서를 다시 켠다(안드로이드는 자동, iOS는 시작하기 버튼)
  }

  // 종료 화면도 확인을 누르지 않으면 3.2초 뒤 저절로 닫는다("공부를 시작하였습니다."와 같은 1.6초).
  const dismissEndedRef = useRef(dismissEnded)
  useEffect(() => {
    dismissEndedRef.current = dismissEnded
  })
  useEffect(() => {
    if (!ended || !phone) return
    const t = window.setTimeout(() => dismissEndedRef.current(), 1600)
    return () => window.clearTimeout(t)
  }, [ended, phone])

  /** 전화·문자가 오면 휴대폰에서 바로 쉬는 시간으로 기록한다. 노트북 화면도 따라간다. */
  async function toggleBreak() {
    if (!active) return
    setBusy(true)
    setMessage(null)
    try {
      setActive(
        active.status === 'PAUSED'
          ? await phoneResumeSession(active.id)
          : await phonePauseSession(active.id),
      )
    } catch (e) {
      setMessage(`바꾸지 못했어요. ${errorMessage(e)}`)
    } finally {
      setBusy(false)
    }
  }

  /** 휴대폰에서 공부를 끝낸다. 노트북 화면도 따라서 종료 화면으로 넘어간다. */
  // 종료 버튼을 누른 시각(확인 팝업이 떠 있는 동안). 팝업을 띄워 둔 시간은 공부 시간에 넣지 않는다. 노트북과 동기화하지 않는다.
  const [endAsk, setEndAsk] = useState<number | null>(null)
  useEffect(() => {
    if (!active) setEndAsk(null) // 다른 곳에서 먼저 끝났으면 팝업을 닫는다
  }, [active])
  async function finishStudy(tapped: number) {
    if (!active) return
    setBusy(true)
    setMessage(null)
    try {
      await phoneCompleteSession(active.id, Date.now() - tapped)
      setEndAsk(null)
      setActive(null) // 아래 효과가 "공부를 종료하였습니다." 화면을 띄운다
    } catch (e) {
      setMessage(`종료하지 못했어요. ${errorMessage(e)}`)
    } finally {
      setBusy(false)
    }
  }

  async function endConnection() {
    if (!window.confirm('이 휴대폰의 연결을 해제할까요?\n공부는 끝나지 않고 노트북에서 계속돼요.'))
      return
    if (phone) {
      await phoneDisconnect(phone.deviceId).catch(() => undefined)
      clearPhone()
      setPhoneState(null)
      setSensor(null)
      setPhase('ready')
      // 같은 페이지에서 QR을 다시 찍으면 이미 허용된 센서를 다시 확인해, "시작하기"와 권한 팝업 없이 바로 켠다.
      autoSensor.current = false
      flashed.current = false // 다시 연결하면 연결 완료 팝업을 또 보여 준다
      setScanKey((n) => n + 1)
      setReleased('self')
    }
  }

  const [coverLeaving, setCoverLeaving] = useState(false)
  // 연결이 해제되면(이 휴대폰에서 누르거나 노트북에서 해제) 체크 표시와 "연결이 해제되었어요"를 먼저 보여 주고, 확인하면 QR 스캔 화면으로 간다.
  const [released, setReleased] = useState<'self' | 'laptop' | null>(null)
  // 확인을 누르지 않아도 다른 팝업과 같이 3.2초 뒤 저절로 닫는다.
  useEffect(() => {
    if (!released) return
    const t = window.setTimeout(() => setReleased(null), 3200)
    return () => window.clearTimeout(t)
  }, [released])
  // iOS는 사용자가 직접 만져야 센서를 허용할 수 있어, 자동으로 켜지지 않았을 때 "시작하기 버튼" 덮개로 유도한다.
  const swipeNeeded =
    !!phone &&
    loaded &&
    !startedHere &&
    sensor === null &&
    !probing &&
    phase === 'ready' &&
    needsPermission() &&
    (prep || !!active) &&
    !ended &&
    !flash
  // 덮개·"노트북을 기다리는 중" 오버레이가 가리는 동안은 뒤집기 모션을 앞면에서 멈춰 두고, 보이는 순간 앞면부터 시작한다.
  const flipVisible = !(swipeNeeded || coverLeaving || revealHold || flash || startedFlash !== null)
  const paused = active?.status === 'PAUSED'
  // 타이머는 이 휴대폰이 뒤집기/수동으로 직접 시작한 세션에서만 보여 준다(QR로 연결만 했을 때는 시작된 것처럼 보이면 안 된다).
  const secure = typeof window !== 'undefined' && window.isSecureContext
  const noAccess = !phone
  const blockedBecauseDenied = sensor === 'DENIED'
  const pill =
    laptopOnline === null
      ? '확인하는 중'
      : laptopOnline
        ? '노트북과 연결되었어요'
        : phone
          ? '노트북을 기다리는 중'
          : '연결된 휴대폰이 아니에요'

  return (
    <div className={styles.page}>
      {endAsk !== null && active && (
        <ConfirmEndDialog
          busy={busy}
          onCancel={() => setEndAsk(null)}
          onConfirm={() => void finishStudy(endAsk)}
        />
      )}
      {startedFlash !== null && phone && (
        <div className={styles.flash} onClick={() => setStartedFlash(null)}>
          <ConnectedCheck title="공부를 시작하였습니다." />
        </div>
      )}
      {flash && phone && (
        <div className={styles.flash} onClick={() => setFlash(false)}>
          <ConnectedCheck subtitle={phone.nickname ? `${phone.nickname}님 계정` : phone.name} />
        </div>
      )}
      {revealHold && phone && (
        <div className={styles.hold} role="status">
          노트북을 기다리는 중이에요
        </div>
      )}
      {(swipeNeeded || coverLeaving) && (
        <SwipeUpCover
          onUnlock={() => {
            // 덮개는 (1) 위로 끝까지 올라가고 (2) iOS 센서 권한 창에서 사용자가 답할 때까지 치우지 않는다.
            // 권한 창이 떠 있는 동안 덮개를 먼저 치우면 센서가 아직 꺼져 있어 덮개가 다시 나타났다가, 허용하는 순간 사라져 화면이 새로고침되는 것처럼 보인다.
            setCoverLeaving(true)
            holdForLaptop()
            void Promise.all([
              enableSensor(false),
              new Promise((r) => window.setTimeout(r, 420)),
            ]).then(() => setCoverLeaving(false))
          }}
        />
      )}
      {released && !phone && (
        <div className={styles.flash}>
          <ConnectedCheck
            floating
            title="연결이 해제되었어요"
            subtitle={
              released === 'laptop'
                ? '노트북에서 연결을 해제했어요'
                : '다시 연결하려면 노트북의 QR을 스캔하세요'
            }
          >
            <button type="button" className={styles.endBtn} onClick={() => setReleased(null)}>
              확인
            </button>
          </ConnectedCheck>
        </div>
      )}
      {ended && phone && !flash && (
        <div className={styles.flash}>
          <ConnectedCheck floating title="공부를 종료하였습니다.">
            <button type="button" className={styles.endBtn} onClick={dismissEnded}>
              확인
            </button>
          </ConnectedCheck>
        </div>
      )}
      <div className={styles.screen}>
        <header className={styles.top}>
          <span className={styles.logo}>
            공과사
            {phone?.nickname && (
              <span
                style={{ marginLeft: 8, fontSize: 13, fontWeight: 500, color: 'var(--zinc-500)' }}
              >
                {phone.nickname}님
              </span>
            )}
          </span>
          <span className={styles.pill}>
            <span className={`${styles.dot} ${laptopOnline ? '' : styles.dotOff}`} />
            {noAccess ? 'QR 스캔 필요' : pill}
          </span>
        </header>

        {noAccess ? (
          <>
            <main className={`${styles.main} ${styles.left}`}>
              <img src={mobileGray} alt="" width={23} />
              <h1 className={styles.title}>QR 코드를 스캔해 주세요</h1>
              <p className={styles.desc}>
                노트북의 기기 연결 화면에 있는 QR 코드를 이 화면의 카메라로 스캔하면 바로 연결돼요.
                로그인이나 코드 입력은 필요 없어요.
              </p>
              <div className={styles.scanArea}>
                {busy ? (
                  <p className={styles.desc}>연결하는 중…</p>
                ) : released ? null /* 해제 안내(확인 전)가 덮고 있는 동안은 카메라를 켜지 않는다 */ : (
                  <QrScanner key={scanKey} onCode={(c) => void connect(c)} />
                )}
              </div>
            </main>
            {/* 안내가 없을 때는 빈 아래 칸(흰 박스처럼 보임)을 만들지 않는다 */}
            {message && (
              <footer className={styles.foot}>
                <p className={styles.msg} role="alert">
                  {message}
                </p>
              </footer>
            )}
          </>
        ) : !loaded ? (
          <p className={styles.loading}>불러오는 중…</p>
        ) : (
          <>
            <section className={styles.plan} aria-label="현재 공부 계획">
              <div className={styles.planLabel}>
                현재 공부 목적 ·
                <select
                  className={styles.typeSelect}
                  value={active?.studyType ?? type}
                  disabled={!!active}
                  onChange={(e) => setType(e.target.value as StudyType)}
                  aria-label="공부 유형"
                >
                  {TYPES.map((t) => (
                    <option key={t} value={t}>
                      {studyTypeLabel[t]}
                    </option>
                  ))}
                </select>
              </div>
              <input
                className={styles.goal}
                value={active?.goal ?? goal}
                disabled={!!active}
                maxLength={255}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="공부 목적 (선택)"
                aria-label="공부 목적"
              />
            </section>

            {active && !startedHere ? (
              <>
                <main className={styles.main}>
                  {phase === 'armed' ? (
                    <>
                      <FlipMotion waiting fit playing={flipVisible} />
                      <h1 className={styles.title}>
                        휴대폰을 뒤집어
                        <br />
                        내려놓아 주세요
                      </h1>
                    </>
                  ) : (
                    <>
                      <img src={laptop} alt="" width={28} />
                      <h1 className={styles.title}>
                        노트북에서
                        <br />
                        {paused ? '쉬는 중이에요' : '공부 중이에요'}
                      </h1>
                    </>
                  )}
                </main>
                <footer className={styles.foot}>
                  {message && (
                    <p className={styles.msg} role="alert">
                      {message}
                    </p>
                  )}
                  {active && (
                    <button
                      className={styles.breakBtn}
                      disabled={busy}
                      onClick={() => void toggleBreak()}
                    >
                      {paused ? '다시 시작' : '휴식 시작'}
                    </button>
                  )}
                  {active && (
                    <button
                      className={styles.outline}
                      disabled={busy}
                      onClick={() => setEndAsk(Date.now())}
                    >
                      공부 종료
                    </button>
                  )}
                  {phone && (
                    <button className={styles.textBtn} onClick={() => void endConnection()}>
                      연결 해제
                    </button>
                  )}
                </footer>
              </>
            ) : active ? (
              <>
                <main className={`${styles.main} ${styles.left}`} style={{ paddingTop: 8 }}>
                  <div className={styles.steps}>
                    {armedAt && (
                      <div className={styles.step}>
                        <span className={styles.stepL}>
                          <img src={circleCheck} alt="" width={15} />
                          준비 완료
                        </span>
                        <span className={styles.stepTime}>{formatHMS(armedAt)}</span>
                      </div>
                    )}
                    <div className={styles.step}>
                      <span className={styles.stepL}>
                        <img src={circleCheck} alt="" width={15} />
                        <b>타이머 시작됨</b>
                      </span>
                      <span className={styles.stepTime}>
                        {formatHMS(new Date(active.startedAt).getTime())}
                      </span>
                    </div>
                  </div>
                  <div className={styles.running}>
                    <div className={styles.runLabel}>{paused ? '휴식 중' : '공부 진행 중'}</div>
                    <div className={styles.clock} role="timer" aria-label="공부 시간">
                      {formatClock(elapsed.studySeconds)}
                    </div>
                    <div className={styles.hintRow}>
                      <img src={laptop} alt="" width={16} />
                      노트북 화면에서 이어서 확인하세요
                    </div>
                  </div>
                </main>
                <footer className={styles.foot}>
                  {message && (
                    <p className={styles.msg} role="alert">
                      {message}
                    </p>
                  )}
                  {active && (
                    <button
                      className={styles.breakBtn}
                      disabled={busy}
                      onClick={() => void toggleBreak()}
                    >
                      {paused ? '다시 시작' : '휴식 시작'}
                    </button>
                  )}
                  {active && (
                    <button
                      className={styles.outline}
                      disabled={busy}
                      onClick={() => setEndAsk(Date.now())}
                    >
                      공부 종료
                    </button>
                  )}
                  {phone && (
                    <button className={styles.textBtn} onClick={() => void endConnection()}>
                      연결 해제
                    </button>
                  )}
                </footer>
              </>
            ) : phase === 'blocked' ? (
              <>
                <main className={`${styles.main} ${styles.left}`}>
                  <img src={mobileGray} alt="" width={23} />
                  <h1 className={styles.title}>
                    수동으로 시작할 수<br />
                    있어요
                  </h1>
                  <p className={styles.desc}>
                    {blockedBecauseDenied
                      ? '센서 권한이 허용되지 않았어요. 아래 버튼으로 다시 요청하거나, Safari에서 열어 보세요.'
                      : '이 기기·브라우저에서는 뒤집기 감지 값이 들어오지 않아요. Safari에서 열어 보세요.'}
                    {!blockedBecauseDenied &&
                      !secure &&
                      ' 센서는 보안 연결(HTTPS)에서만 쓸 수 있어요.'}
                  </p>
                  {debug && <p style={{ marginTop: 8, fontSize: 12, color: '#a1a1aa' }}>사유: {debug}</p>}
                  {needsPermission() && (
                    <button className={styles.small} onClick={() => void retryPermission()}>
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 13 13"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M11 6.5A4.5 4.5 0 1 1 9.7 3.3M11 1.5v2.5H8.5"
                          stroke="currentColor"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      권한 허용하기
                    </button>
                  )}
                </main>
                <footer className={styles.foot}>
                  {message && (
                    <p className={styles.msg} role="alert">
                      {message}
                    </p>
                  )}
                  <button
                    className={styles.primary}
                    disabled={busy}
                    onClick={() => void start('manual')}
                  >
                    <img src={playWhite} alt="" width={10} />
                    수동으로 시작하기
                  </button>
                  {phone && (
                    <button className={styles.textBtn} onClick={() => void endConnection()}>
                      연결 해제
                    </button>
                  )}
                </footer>
              </>
            ) : (
              <>
                <main className={styles.main}>
                  {prep ? (
                    <>
                      <FlipMotion waiting={phase === 'armed'} fit playing={flipVisible} />
                      <h1 className={styles.title}>
                        휴대폰을 뒤집어
                        <br />
                        내려놓아 주세요
                      </h1>
                      <p className={styles.desc}>
                        {phase === 'armed'
                          ? '뒤집기를 기다리고 있어요. 화면이 아래로 향하게 내려놓으면 타이머가 시작돼요.'
                          : '뒤집는 순간 노트북 타이머가 시작돼요.'}
                      </p>
                    </>
                  ) : (
                    <>
                      <img src={laptop} alt="" width={28} />
                      <h1 className={styles.title}>공부 준비 중</h1>
                      <p className={styles.desc}>
                        노트북에서 공부 준비와 시작 화면을 열면 휴대폰을 뒤집어 시작할 수 있어요.
                      </p>
                    </>
                  )}
                </main>
                <footer className={styles.foot}>
                  {message && (
                    <p className={styles.msg} role="alert">
                      {message}
                    </p>
                  )}
                  <button
                    className={styles.textBtn}
                    disabled={busy}
                    onClick={() => void start('manual')}
                  >
                    수동으로 시작하기
                  </button>
                  {phone && (
                    <button className={styles.textBtn} onClick={() => void endConnection()}>
                      연결 해제
                    </button>
                  )}
                </footer>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
