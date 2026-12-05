// 라우터와 실제 화면은 다음 구현 부터. 지금은 브랜드만 구현.
export default function App() {
  return (
    <main style={{ padding: 48, maxWidth: 720, margin: '0 auto' }}>
      <h1 style={{ color: 'var(--brand)', fontSize: 40, lineHeight: 1.2 }}>공과사</h1>
      <p style={{ marginTop: 16, color: 'var(--zinc-600)', fontSize: 18 }}>
        타이머 시간 말고, 진짜 공부 시간.
      </p>
    </main>
  )
}
