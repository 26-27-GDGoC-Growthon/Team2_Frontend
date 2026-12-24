import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { deleteAccount, updateNickname } from '../api/users'
import ui from '../components/ui.module.css'
import { useAuthStore } from '../stores/authStore'
import styles from './MyPage.module.css'

// 마이페이지: 계정 정보, 닉네임 수정, 로그아웃, 수집 범위 안내, 계정 삭제
// Team2 백엔드에는 서버 측 로그아웃 엔드포인트가 없어 클라이언트에서 토큰만 비운다
export default function MyPage() {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const clear = useAuthStore((s) => s.clear)
  const navigate = useNavigate()
  const [nickname, setNickname] = useState(user?.nickname ?? '')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  async function saveNickname(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      setUser(await updateNickname(nickname.trim()))
      setMessage('닉네임을 바꿨어요.')
    } catch (err) {
      setMessage(`저장하지 못했어요. ${errorMessage(err)}`)
    } finally {
      setBusy(false)
    }
  }

  function signOut() {
    clear()
    navigate('/', { replace: true })
  }

  async function removeAccount() {
    setBusy(true)
    setMessage(null)
    try {
      await deleteAccount()
      clear()
      navigate('/', { replace: true })
    } catch (err) {
      setMessage(`삭제하지 못했어요. ${errorMessage(err)}`)
      setBusy(false)
    }
  }

  return (
    <>
      <h1 className={styles.title}>마이페이지</h1>
      <div className={styles.grid}>
        <section aria-label="계정">
          <h2 className={styles.h2}>계정</h2>
          <dl className={styles.kv}>
            <dt>이메일</dt>
            <dd>{user?.email}</dd>
          </dl>
          <form onSubmit={(e) => void saveNickname(e)} className={styles.form}>
            <label htmlFor="mp-nick" className={styles.label}>
              닉네임
            </label>
            <div className={styles.row}>
              <input
                id="mp-nick"
                className={styles.input}
                value={nickname}
                maxLength={50}
                onChange={(e) => setNickname(e.target.value)}
              />
              <button
                className={styles.btn}
                disabled={
                  busy ||
                  !nickname.trim() ||
                  nickname.trim() === user?.nickname
                }
              >
                저장
              </button>
            </div>
          </form>
          {message && (
            <p className={styles.msg} role="status">
              {message}
            </p>
          )}
          <button
            type="button"
            className={styles.btn}
            onClick={() => signOut()}
          >
            로그아웃
          </button>
        </section>

        <section aria-label="개인정보">
          <h2 className={styles.h2}>수집하는 정보</h2>
          <ul className={styles.list}>
            <li>공부 목표, 공부의 시작, 종료 시각</li>
            <li>공부 중 활성 프로그램의 식별자와 이름, 사용 시작, 종료 시각</li>
            <li>AI 판단 동의 여부와 시각, 연결한 기기 정보</li>
            <li>
              동의한 경우: 프로그램 이름과 (애매한 경우) 보고 있는 페이지의
              제목을 AI 판단에 보내요. 제목은 저장하지 않아요.
            </li>
          </ul>
          <p className={styles.note}>
            키보드 입력, 메신저 대화, 문서 본문, 화면 캡처, 비밀번호, 파일
            경로는 수집하지 않아요. 공부가 진행 중일 때만 활동을 기록해요.
          </p>

          <h2 className={styles.h2} style={{ marginTop: 40 }}>
            계정 삭제
          </h2>
          <p className={styles.note}>
            계정을 삭제하면 모든 공부 기록, 활동 기록, 설정, 연결한 기기가 함께
            삭제되고 되돌릴 수 없어요.
          </p>
          <label htmlFor="mp-del" className={styles.label}>
            확인을 위해 <b>삭제</b>라고 입력하세요
          </label>
          <div className={styles.row}>
            <input
              id="mp-del"
              className={styles.input}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
            <button
              type="button"
              className={`${styles.btn} ${styles.danger}`}
              disabled={busy || confirmText.trim() !== '삭제'}
              onClick={() => void removeAccount()}
            >
              계정 삭제
            </button>
          </div>
          {message && message.includes('삭제하지') && (
            <p className={ui.error}>{message}</p>
          )}
        </section>
      </div>
    </>
  )
}
