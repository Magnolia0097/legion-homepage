// 반응 페이지의 추이: 하루치 집계(voice_daily_stats)를 최근 7일·주별·월별로 묶는다.
// 날짜는 DB와 같은 한국 날짜 글자("2026-12-27")로만 다룬다. 보는 사람의 시간대에 따라 하루가 밀리지 않는다.

export interface DayCount {
  day: string
  total_count: number
  positive_count: number
  negative_count: number
  neutral_count: number
}

export type Period = 'day' | 'week' | 'month'

export interface Bucket {
  /** 기간의 첫날 */
  key: string
  /** 축에 쓰는 짧은 이름: 12/21, 12월 */
  tick: string
  /** 풀어 쓴 이름: 12월 21일~27일, 2026년 12월 */
  name: string
  /** 기간의 날 수와 그중 글이 수집된 날 수. 수집된 날이 없으면 숫자 대신 공백으로 보여 준다. */
  days: number
  collected: number
  /** 오늘이 들어 있어 숫자가 더 늘어날 기간 */
  ongoing: boolean
  /** 기간이 끝나기 전에 마지막으로 집계해서 그 뒤에 올라온 글이 빠져 있다 */
  cut: boolean
  total: number
  positive: number
  negative: number
  neutral: number
}

/** 한 화면에 보여 주는 기간의 수: 7일, 반년, 1년 */
const SHOWN: Record<Period, number> = { day: 7, week: 26, month: 12 }

/** 하루 글 수가 평소(중앙값)의 이 비율에 못 미치면 수집이 멈췄던 날로 본다. 멈춘 동안의 글도 나중에 몇 개씩은 들어온다. */
const COLLECTED_RATIO = 0.1

const DAY_MS = 86_400_000
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`)
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

export const addDays = (day: string, n: number) => toDay(toMs(day) + n * DAY_MS)

const KST_MS = 9 * 3_600_000

/** 지금의 한국 날짜 */
export const kstToday = (now = Date.now()) => toDay(now + KST_MS)

/** 한국 날짜가 시작되는 시각(UTC). 글의 작성 시각과 비교할 때 쓴다. */
export const kstDayStart = (day: string) => new Date(`${day}T00:00:00+09:00`).toISOString()

/** 그날이 속한 기간의 첫날. 한 주는 월요일에 시작한다. */
function firstDay(day: string, period: Period): string {
  if (period === 'month') return `${day.slice(0, 7)}-01`
  if (period === 'week') return addDays(day, -((new Date(toMs(day)).getUTCDay() + 6) % 7))
  return day
}

function nextFirstDay(first: string, period: Period): string {
  if (period === 'month') return firstDay(addDays(first, 31), 'month')
  return addDays(first, period === 'week' ? 7 : 1)
}

/** "2026-12-27" → "12월 27일" */
export const korean = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`

/** DB의 시각을 한국 날짜와 시각으로 나눈다 */
export function kstTime(iso: string) {
  const kst = new Date(Date.parse(iso) + KST_MS).toISOString()
  return { day: korean(kst.slice(0, 10)), hour: Number(kst.slice(11, 13)), clock: kst.slice(11, 16) }
}

function names(first: string, last: string, period: Period): Pick<Bucket, 'tick' | 'name'> {
  const month = Number(first.slice(5, 7))
  if (period === 'month') return { tick: `${month}월`, name: `${first.slice(0, 4)}년 ${month}월` }
  const tick = `${month}/${Number(first.slice(8))}`
  if (period === 'day') return { tick, name: `${korean(first)} (${'일월화수목금토'[new Date(toMs(first)).getUTCDay()]})` }
  const sameMonth = first.slice(0, 7) === last.slice(0, 7)
  return { tick, name: `${korean(first)}~${sameMonth ? `${Number(last.slice(8))}일` : korean(last)}` }
}

/** 하루치 집계를 기간별로 더한다. 오래된 기간부터, 수집이 멈춰 비어 있는 기간도 자리를 두고 돌려준다. */
export function trendBuckets(rows: DayCount[], period: Period, updatedAt: string, today = kstToday()): Bucket[] {
  if (rows.length === 0) return []
  const aggregated = kstToday(Date.parse(updatedAt))
  const byDay = new Map(rows.map((row) => [row.day, row]))
  const days = [...byDay.keys()].sort()
  const totals = [...byDay.values()].map((row) => row.total_count).sort((a, b) => a - b)
  const enough = totals[totals.length >> 1] * COLLECTED_RATIO

  // 자정이 지나 첫 집계가 나오기 전까지는 오늘 자리를 비워 두지 않고 어제까지만 보여 준다
  const last = days[days.length - 1]
  const end = last >= today ? last : addDays(today, -1)

  const buckets: Bucket[] = []
  for (let first = firstDay(end, period); buckets.length < SHOWN[period]; first = firstDay(addDays(first, -1), period)) {
    const next = nextFirstDay(first, period)
    if (next <= days[0]) break
    const bucket: Bucket = {
      key: first, ...names(first, addDays(next, -1), period),
      days: 0, collected: 0, ongoing: first <= today && today < next, cut: aggregated < next,
      total: 0, positive: 0, negative: 0, neutral: 0,
    }
    for (let day = first; day < next; day = addDays(day, 1)) {
      bucket.days += 1
      const row = byDay.get(day)
      if (!row) continue
      if (row.total_count >= enough || day === today) bucket.collected += 1
      bucket.total += row.total_count
      bucket.positive += row.positive_count
      bucket.negative += row.negative_count
      bucket.neutral += row.neutral_count
    }
    buckets.unshift(bucket)
  }
  return buckets
}

/** 숫자를 그대로 비교하면 안 되는 이유. 온전히 수집된 기간이면 빈 글자. */
export function shortfall({ days, collected, ongoing, cut }: Bucket): string {
  if (collected === 0) return '수집 공백'
  if (ongoing) return '진행 중'
  if (collected < days) return `${days}일 중 ${collected}일만 수집`
  return cut ? '일부만 수집' : ''
}

/** 0부터 가장 큰 값을 덮을 때까지의 눈금. 1·2·5 단위로 떨어지고 다섯 칸을 넘지 않는다. */
export function axisTicks(highest: number): number[] {
  const least = Math.max(highest / 5, 1)
  const power = 10 ** Math.floor(Math.log10(least))
  const step = power * [1, 2, 5, 10].find((n) => n * power >= least)!
  return Array.from({ length: Math.max(Math.ceil(highest / step), 1) + 1 }, (_, i) => i * step)
}
