/** 글의 감성. 반응 페이지의 그래프와 목록은 모두 여기 있는 순서·이름·색을 쓴다. */
export const SENTIMENTS = [
  { key: 'positive', label: '긍정', color: 'var(--voice-pos)' },
  { key: 'negative', label: '부정', color: 'var(--voice-neg)' },
  { key: 'neutral', label: '중립', color: 'var(--voice-neu)' },
] as const

export type Sentiment = (typeof SENTIMENTS)[number]['key']

/** 화면에 세는 감성. 아직 분류되지 않은 글과 스팸은 여기에 없으므로 이 목록으로 거르면 함께 빠진다. */
export const COUNTED = SENTIMENTS.map((s) => s.key)
