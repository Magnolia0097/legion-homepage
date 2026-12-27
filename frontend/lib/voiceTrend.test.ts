// 실행: npm test
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, axisTicks, kstDayStart, kstTime, kstToday, shortfall, trendBuckets, type DayCount, type Period } from './voiceTrend.ts'

const row = (day: string, total = 100): DayCount => ({
  day, total_count: total, positive_count: total * 0.1, negative_count: total * 0.4, neutral_count: total * 0.5,
})

/** from부터 to까지 하루도 빠짐없이 */
function daily(from: string, to: string, total = 100): DayCount[] {
  const rows: DayCount[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) rows.push(row(day, total))
  return rows
}

/** 실제로 있었던 모양: 6월 중순에 시작했고, 9월 20일부터 11월 7일까지 수집이 멈춰 하루 한두 건만 남았다 */
const HISTORY = [
  ...daily('2026-06-13', '2026-09-19'),
  row('2026-09-25', 1), row('2026-10-13', 2), row('2026-10-30', 8),
  ...daily('2026-11-08', '2026-12-27'),
]
const TODAY = '2026-12-27'
/** 그날 오후 5시에 마지막으로 집계했을 때 */
const buckets = (rows: DayCount[], period: Period, today = TODAY, updated = today) => trendBuckets(rows, period, `${updated}T17:00:00+09:00`, today)
const sum = (rows: { total: number }[]) => rows.reduce((n, r) => n + r.total, 0)

test('최근 7일은 오늘까지 하루씩 보여 준다', () => {
  const days = buckets(HISTORY, 'day')
  assert.deepEqual(days.map((b) => b.tick), ['12/21', '12/22', '12/23', '12/24', '12/25', '12/26', '12/27'])
  assert.equal(days[6].name, '12월 27일 (일)')
  assert.deepEqual(days.map(shortfall), ['', '', '', '', '', '', '진행 중'])
})

test('자정이 지나고 첫 집계가 나오기 전에는 어제까지만, 어제 저녁 글이 빠졌다고 보여 준다', () => {
  const days = buckets(HISTORY, 'day', '2026-12-28', TODAY)
  assert.equal(days.at(-1)?.tick, '12/27')
  assert.deepEqual(days.slice(-2).map(shortfall), ['', '일부만 수집'])
  // 어제가 끝난 뒤에 다시 집계했으면 온전한 하루다
  assert.equal(shortfall(buckets(HISTORY, 'day', '2026-12-28')[6]), '')
  // 그다음 날에도 집계가 없으면 수집이 멈춘 것이므로 빈자리로 보여 준다
  assert.deepEqual(buckets(HISTORY, 'day', '2026-12-29', TODAY).slice(-2).map(shortfall), ['일부만 수집', '수집 공백'])
  // 주별도 같다. 일요일 저녁 글이 빠진 지난주는 아직 온전하지 않다
  assert.deepEqual(buckets(HISTORY, 'week', '2026-12-28', TODAY).slice(-2).map(shortfall), ['', '일부만 수집'])
})

test('오늘은 글이 아직 몇 개 없어도 수집 공백으로 보지 않는다', () => {
  const days = buckets([...daily('2026-12-01', '2026-12-26'), row(TODAY, 2)], 'day')
  assert.equal(shortfall(days[6]), '진행 중')
  assert.equal(days[6].total, 2)
})

test('주별은 월요일부터 일요일까지 더한다', () => {
  const weeks = buckets(HISTORY, 'week')
  const last = weeks.at(-1)!
  assert.equal(last.key, '2026-12-21')
  assert.equal(new Date(`${last.key}T00:00:00Z`).getUTCDay(), 1)
  assert.deepEqual([last.total, last.positive, last.negative, last.neutral], [700, 70, 280, 350])
  assert.equal(last.name, '12월 21일~27일')
  assert.equal(weeks.find((b) => b.key === '2026-11-30')?.name, '11월 30일~12월 6일')
  assert.equal(weeks.length, 26)
  // 월요일에 보면 새 주가 시작된다
  assert.equal(buckets([...HISTORY, row('2026-12-28')], 'week', '2026-12-28').at(-1)?.total, 100)
})

test('월별은 빠진 글 없이 더하고 모자란 달을 알려 준다', () => {
  const months = buckets(HISTORY, 'month')
  assert.deepEqual(months.map((b) => b.tick), ['6월', '7월', '8월', '9월', '10월', '11월', '12월'])
  assert.equal(sum(months), HISTORY.reduce((n, r) => n + r.total_count, 0))
  assert.deepEqual(months.map(shortfall), [
    '30일 중 18일만 수집', '', '', '30일 중 19일만 수집', '수집 공백', '30일 중 23일만 수집', '진행 중',
  ])
  assert.equal(months[6].name, '2026년 12월')
})

test('해가 바뀌어도 순서와 날 수가 맞고, 월별은 1년치만 보여 준다', () => {
  const months = buckets(daily('2026-06-13', '2028-03-01'), 'month', '2028-03-01')
  assert.equal(months.length, 12)
  assert.deepEqual([months[0].name, months.at(-1)?.name], ['2027년 4월', '2028년 3월'])
  assert.equal(months.at(-2)?.days, 29) // 윤년 2월
  assert.equal(months.at(-2)?.total, 2900)
})

test('보는 사람의 시간대가 달라도 결과가 같다', () => {
  const before = process.env.TZ
  const run = () => (['day', 'week', 'month'] as Period[]).map((period) => buckets(HISTORY, period))
  const results = ['Asia/Seoul', 'America/Los_Angeles', 'Pacific/Kiritimati'].map((zone) => { process.env.TZ = zone; return run() })
  if (before === undefined) delete process.env.TZ
  else process.env.TZ = before
  assert.deepEqual(results[1], results[0])
  assert.deepEqual(results[2], results[0])
})

test('한국 날짜는 오전 9시가 아니라 자정에 바뀐다', () => {
  assert.equal(kstToday(Date.parse('2026-12-26T14:59:59Z')), '2026-12-26')
  assert.equal(kstToday(Date.parse('2026-12-26T15:00:00Z')), '2026-12-27')
  assert.equal(kstDayStart('2026-12-27'), '2026-12-26T15:00:00.000Z')
  assert.deepEqual(kstTime('2026-12-26T15:07:30.55+00:00'), { day: '12월 27일', hour: 0, clock: '00:07' })
})

test('집계가 없으면 빈 목록이다', () => {
  assert.deepEqual(buckets([], 'month'), [])
})

test('눈금은 끊어 읽기 좋은 수이고 가장 큰 값을 덮는다', () => {
  assert.deepEqual(axisTicks(436), [0, 100, 200, 300, 400, 500])
  assert.deepEqual(axisTicks(14_765), [0, 5000, 10_000, 15_000])
  assert.deepEqual(axisTicks(30_857), [0, 10_000, 20_000, 30_000, 40_000])
  assert.deepEqual(axisTicks(0), [0, 1])
  for (let highest = 1; highest < 200_000; highest = Math.ceil(highest * 1.07)) {
    const ticks = axisTicks(highest)
    assert.ok(ticks.length <= 6 && ticks.at(-1)! >= highest && ticks.at(-2)! < highest, `${highest}: ${ticks}`)
    assert.ok(ticks.every(Number.isInteger))
  }
})
