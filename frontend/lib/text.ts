/** 에디터가 저장한 HTML에서 글자만 꺼낸다 (브라우저 전용. DOMParser는 스크립트를 실행하지 않는다) */
export function htmlToText(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, '$&\n')
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? ''
  return text.replace(/\*+/g, '').replace(/[^\S\n]+/g, ' ').replace(/ *\n+ */g, '\n').trim()
}

/** DB의 시각은 UTC인데 시간대 표시가 없다("2026-02-27 17:08:07"). 한국 날짜로 바꾼다. */
export function formatServerDate(value: string): string {
  return new Date(`${value.replace(' ', 'T')}Z`).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })
}

/** "2026-03" → "2026년 3월" */
export function formatYearMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-')
  return `${year}년 ${Number(month)}월`
}
