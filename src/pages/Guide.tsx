import { Link } from 'react-router-dom'
import styles from './Guide.module.css'

// 사용법 안내 단계. 첫 사용자가 한 번만 보면 되므로 상수로 둔다
const STEPS = [
  {
    title: '공부를 시작해요',
    desc: '홈에서 "공부 시작"을 누르면 타이머가 켜져요. 공부 유형과 목표는 시작 전에 바꿀 수 있어요.',
  },
  {
    title: '노트북 Helper를 연결해요',
    desc: '노트북에 작은 프로그램(Helper)을 설치하면, 공부하는 동안 쓰는 프로그램을 AI가 공부인지 딴짓인지 나눠서 기록해요. 나중에 연결해도 돼요.',
  },
  {
    title: '딴짓이 길어지면 알려 줘요',
    desc: '딴짓이 설정한 시간(기본 30초)을 넘으면 노트북 알림으로 알려 드려요. 알림 시간은 설정에서 바꿀 수 있어요.',
  },
  {
    title: '끝나면 기록을 봐요',
    desc: '공부를 끝내면 진짜 공부한 시간과 딴짓 구간이 자동으로 저장돼요. 공부 기록과 습관 분석에서 다시 볼 수 있어요.',
  },
]

const FAQ = [
  {
    q: 'Helper 없이도 쓸 수 있나요?',
    a: '네. 타이머와 공부 기록은 그대로 쓸 수 있어요. 다만 공부와 딴짓을 나누지 못하고 타이머 시간만 남아요.',
  },
  {
    q: 'AI는 무엇을 보고 판단하나요?',
    a: '동의한 경우에만 프로그램 이름(브라우저는 사이트)을 AI에 보내 공부인지 딴짓인지 판단해요. 이름만으로 알 수 없는 사이트는 페이지 제목도 한 번 더 보내고, 제목은 저장하지 않아요. 화면과 입력 내용은 수집하지 않아요.',
  },
  {
    q: 'AI가 잘못 판단하면 어떻게 하나요?',
    a: '공부 기록에서 해당 구간을 열어 공부, 딴짓, 휴식으로 직접 고칠 수 있어요.',
  },
  {
    q: '휴대폰은 어떻게 쓰나요?',
    a: '기기 연결에서 휴대폰을 연결하고 공부할 때 뒤집어 두면 타이머가 켜져요.',
  },
]

export default function Guide() {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>사용법</h1>
      <p className={styles.lead}>처음이라면 이 순서대로 해 보세요. 1분이면 충분해요.</p>

      <ol className={styles.steps}>
        {STEPS.map((s, i) => (
          <li key={s.title} className={styles.step}>
            <span className={styles.num}>{i + 1}</span>
            <div>
              <div className={styles.stepTitle}>{s.title}</div>
              <p className={styles.stepDesc}>{s.desc}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className={styles.actions}>
        <Link to="/dashboard" className={styles.primary}>
          홈에서 공부 시작하기
        </Link>
        <Link to="/devices" className={styles.ghost}>
          Helper 연결하기
        </Link>
      </div>

      <h2 className={styles.h2}>자주 묻는 질문</h2>
      <div className={styles.faq}>
        {FAQ.map((f) => (
          <div key={f.q} className={styles.qa}>
            <div className={styles.q}>{f.q}</div>
            <p className={styles.a}>{f.a}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
