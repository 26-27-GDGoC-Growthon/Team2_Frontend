import jsQR from 'jsqr'
import { useCallback, useEffect, useRef, useState } from 'react'
import { parseConnectCode } from '../utils/qrCode'
import styles from './QrScanner.module.css'

type Problem = 'DENIED' | 'UNAVAILABLE' | 'INSECURE' | null

/**
 * 휴대폰 카메라로 노트북 화면의 QR을 읽는다(카메라 영상은 이 기기 안에서만 처리하고 어디로도 보내지 않는다).
 * 공과사 연결 QR을 읽으면 onCode로 연결 코드를 넘기고 카메라를 끈다.
 */
export default function QrScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [problem, setProblem] = useState<Problem>(null)
  const [hint, setHint] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const onCodeRef = useRef(onCode)
  useEffect(() => {
    onCodeRef.current = onCode
  })

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | null = null
    let timer = 0
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    async function start() {
      setProblem(null)
      if (!window.isSecureContext) return setProblem('INSECURE')
      if (!navigator.mediaDevices?.getUserMedia) return setProblem('UNAVAILABLE')
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
      } catch (e) {
        const name = (e as DOMException)?.name
        return setProblem(
          name === 'NotAllowedError' || name === 'SecurityError' ? 'DENIED' : 'UNAVAILABLE',
        )
      }
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const v = video.current
      if (!v) return
      v.srcObject = stream
      await v.play().catch(() => undefined)
      let lastHint = 0
      const tick = () => {
        if (stopped) return
        if (ctx && v.videoWidth > 0) {
          const scale = Math.min(1, 640 / v.videoWidth)
          canvas.width = Math.round(v.videoWidth * scale)
          canvas.height = Math.round(v.videoHeight * scale)
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
          const found = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })
          if (found?.data) {
            const code = parseConnectCode(found.data)
            if (code) {
              stopped = true
              stream?.getTracks().forEach((t) => t.stop())
              onCodeRef.current(code)
              return
            }
            if (Date.now() - lastHint > 2000) {
              lastHint = Date.now()
              setHint('공과사 연결 QR이 아니에요. 노트북의 기기 연결 화면 QR을 비춰 주세요.')
            }
          }
        }
        timer = window.setTimeout(tick, 120)
      }
      tick()
    }
    void start()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [attempt])

  const retry = useCallback(() => {
    setHint(null)
    setAttempt((n) => n + 1)
  }, [])

  if (problem) {
    return (
      <div className={styles.problem} role="alert">
        <p>
          {problem === 'DENIED' &&
            '카메라 권한이 꺼져 있어요. 브라우저 주소창 옆의 설정에서 카메라를 허용한 뒤 다시 시도해 주세요.'}
          {problem === 'INSECURE' && '카메라는 보안 연결(HTTPS)에서만 쓸 수 있어요.'}
          {problem === 'UNAVAILABLE' &&
            '이 브라우저에서는 카메라를 쓸 수 없어요. 휴대폰 기본 카메라 앱으로 QR을 찍어 주세요.'}
        </p>
        <button type="button" className={styles.retry} onClick={retry}>
          다시 시도
        </button>
      </div>
    )
  }
  return (
    <div className={styles.wrap}>
      <div className={styles.frame}>
        <video ref={video} className={styles.video} playsInline muted aria-label="QR 스캔 카메라" />
        <span className={styles.guide} aria-hidden="true" />
      </div>
      <p className={styles.hint} aria-live="polite">
        {hint ?? '노트북 화면의 QR 코드를 네모 안에 맞춰 주세요.'}
      </p>
    </div>
  )
}
