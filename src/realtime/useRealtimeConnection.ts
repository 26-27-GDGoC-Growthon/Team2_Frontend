import { useEffect } from 'react'
import { realtimeEvents } from '../api/realtime'
import { LongPollClient } from '../utils/longPollClient'
import { CONNECTED, emit, REALTIME_ENABLED, setOnline } from './bus'

let users = 0
let client: LongPollClient | null = null

/**
 * 실시간 알림(롱 폴링)을 앱에서 하나만 열어 bus로 나눠 준다. 쓰는 화면이 하나라도 있으면 유지한다.
 * 받는 쪽은 useRealtime / useRealtimeOnline을 쓴다.
 */
export function useRealtimeConnection(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !REALTIME_ENABLED) return
    users += 1
    if (!client) {
      client = new LongPollClient({
        fetchEvents: realtimeEvents,
        onConnected: () => emit({ type: CONNECTED, sessionId: null }),
        onEvent: emit,
        onStatus: setOnline,
      })
      client.start()
    }
    return () => {
      users -= 1
      if (users === 0) {
        client?.stop()
        client = null
      }
    }
  }, [enabled])
}
