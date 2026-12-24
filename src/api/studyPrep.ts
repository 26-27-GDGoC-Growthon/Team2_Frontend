import { api } from './client'

/** 노트북이 공부 준비 화면에 있다고 서버에 알린다(휴대폰이 "뒤집으세요"를 보여 줄지 정하는 기준). 몇 초마다 다시 알린다. */
/** flip: "휴대폰을 뒤집어 내려놓아 주세요" 팝업이 지금 떠 있는지(휴대폰이 같은 순간에 화면을 바꾸는 기준) */
export const enterStudyPrep = (flip = false) =>
  api.post('/api/study-prep', null, { params: { flip } }).then(() => undefined)
/** 공부 준비 화면을 떠난다. */
export const leaveStudyPrep = () => api.delete('/api/study-prep').then(() => undefined)
