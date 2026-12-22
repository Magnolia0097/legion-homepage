/** 에디터가 저장한 HTML에서 글자만 꺼낸다 (브라우저 전용. DOMParser는 스크립트를 실행하지 않는다) */
export function htmlToText(html: string): string {
  const withBreaks = html.replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, '$&\n')
  const text = new DOMParser().parseFromString(withBreaks, 'text/html').body.textContent ?? ''
  return text.replace(/\*+/g, '').replace(/[^\S\n]+/g, ' ').replace(/ *\n+ */g, '\n').trim()
}

/** DB의 시각은 UTC인데 시간대 표시가 없다("2026-02-27 17:08:07"). 서버가 방금 만든 시각에는 끝에 Z가 붙어 있다. */
function parseServerTime(value: string): Date {
  return new Date(value.endsWith('Z') ? value : `${value.replace(' ', 'T')}Z`)
}

/** 서버의 시각을 한국 날짜로 바꾼다. */
export function formatServerDate(value: string): string {
  return parseServerTime(value).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })
}

/** 서버의 시각이 얼마나 지났는지. 30일이 넘으면 한국 날짜로 보여 준다. */
export function timeAgo(value: string): string {
  const minutes = Math.floor((Date.now() - parseServerTime(value).getTime()) / 60000)
  if (minutes < 1) return '방금 전'
  if (minutes < 60) return `${minutes}분 전`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}시간 전`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}일 전`
  return formatServerDate(value)
}

/** "2026-03" → "2026년 3월" */
export function formatYearMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split('-')
  return `${year}년 ${Number(month)}월`
}
