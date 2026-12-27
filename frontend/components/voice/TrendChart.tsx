'use client'

import { useState } from 'react'
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, Rectangle, ReferenceArea, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { BarShapeProps, DotItemDotProps, TooltipContentProps } from 'recharts'
import { axisTicks, shortfall, trendBuckets, type Bucket, type DayCount, type Period } from '@/lib/voiceTrend'
import { SENTIMENTS } from './sentiment'

const METRICS = { sentiment: '여론', total: '총 게시글 수' }
const PERIODS: Record<Period, string> = { day: '최근 7일', week: '주별', month: '월별' }
const UNITS: Record<Period, string> = { day: '하루 글 수', week: '한 주(월~일) 글 수', month: '한 달 글 수' }

const TICK = { fontSize: 11, fill: 'var(--text-muted)' }
const comma = (n: number) => n.toLocaleString('ko-KR')
const percent = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : '-')
/** 막대 위에 쓰는 짧은 수: 9,036 / 3.1만 */
const short = (n: number) => (n < 10_000 ? comma(n) : `${Number((n / 10_000).toFixed(1))}만`)

/** 글의 감성 추이와 총 게시글 수를 최근 7일·주별·월별로 바꿔 가며 본다. */
export default function TrendChart({ days, updatedAt }: { days: DayCount[]; updatedAt: string }) {
  const [metric, setMetric] = useState<keyof typeof METRICS>('sentiment')
  const [period, setPeriod] = useState<Period>('day')
  const buckets = trendBuckets(days, period, updatedAt)
  const partial = buckets.some((b) => b.collected > 0 && shortfall(b))

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base font-bold" style={{ color: 'var(--gold-light)' }}>추이</h2>
          <Toggle label="추이에서 볼 내용" options={METRICS} value={metric} onChange={setMetric} />
        </div>
        <Toggle label="추이를 볼 기간" options={PERIODS} value={period} onChange={setPeriod} />
      </div>

      <div className="break-keep" style={{ background: 'var(--bg-card)', border: '1px solid var(--border-dark)', borderRadius: '12px', padding: '16px' }}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1" style={{ fontSize: '12px', color: 'var(--text-sub)' }}>
          {metric === 'sentiment' && (
            <span className="flex gap-3.5">
              {SENTIMENTS.map((s) => (
                <span key={s.key} className="inline-flex items-center gap-1.5"><LineKey sentiment={s} />{s.label}</span>
              ))}
            </span>
          )}
          <span style={{ color: 'var(--text-muted)' }}>{UNITS[period]}</span>
        </div>

        <Plot key={metric + period} buckets={buckets} metric={metric} label={`${METRICS[metric]} 추이 그래프, ${PERIODS[period]}`} />

        {partial && (
          <p className="mt-2" style={{ fontSize: '11px', lineHeight: 1.5, color: 'var(--text-muted)' }}>
            속이 빈 {metric === 'total' ? '막대는' : '점은'} 아직 진행 중이거나 일부만 수집된 기간입니다.
          </p>
        )}
        <BucketTable buckets={buckets} />
      </div>
    </div>
  )
}

function Toggle<T extends string>({ label, options, value, onChange }: {
  label: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-full p-0.5" style={{ border: '1px solid var(--border-gold)' }}>
      {(Object.keys(options) as T[]).map((key) => (
        // 보이는 크기는 작게 두고 손가락으로 누르는 자리만 위아래로 넓힌다
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className="relative min-h-6 cursor-pointer whitespace-nowrap rounded-full px-2.5 text-xs font-bold after:absolute after:inset-x-0 after:-inset-y-2 after:content-['']"
          style={key === value
            ? { background: 'var(--gold-light)', color: 'var(--bg-header)' }
            : { color: 'var(--text-sub)' }}
        >
          {options[key]}
        </button>
      ))}
    </div>
  )
}

/** 선 색을 알려 주는 짧은 선. 중립은 그래프에서처럼 점선이다. */
function LineKey({ sentiment }: { sentiment: (typeof SENTIMENTS)[number] }) {
  return <span style={{ width: '14px', borderTop: `2px ${sentiment.key === 'neutral' ? 'dashed' : 'solid'} ${sentiment.color}` }} />
}

function Plot({ buckets, metric, label }: { buckets: Bucket[]; metric: keyof typeof METRICS; label: string }) {
  const isTotal = metric === 'total'
  const Chart = isTotal ? BarChart : LineChart
  const filled = buckets.filter((b) => b.collected > 0)
  const highest = Math.max(...filled.map((b) => (isTotal ? b.total : Math.max(b.positive, b.negative, b.neutral))))

  const ticks = axisTicks(isTotal ? highest * 1.05 : highest) // 막대 위에 숫자를 적을 자리를 남긴다
  // 막대가 많으면 숫자가 옆 막대를 덮으므로 가장 많은 때만 적는다
  const labelled = buckets.length <= 8 ? filled : filled.filter((b) => b.total === highest)
  // 26주는 다섯 주마다 하나씩, 가장 최근 주가 보이게 적는다
  const named = buckets.length > 12 ? buckets.filter((_, i) => (buckets.length - 1 - i) % 5 === 0) : buckets

  // 수집이 멈췄던 기간끼리 이어 붙인다
  const gaps: { from: Bucket; to: Bucket }[] = []
  buckets.forEach((bucket, i) => {
    if (bucket.collected > 0) return
    if (i > 0 && buckets[i - 1].collected === 0) gaps[gaps.length - 1].to = bucket
    else gaps.push({ from: bucket, to: bucket })
  })

  function renderDot(color: string) {
    return function Dot({ cx, cy, index, payload }: DotItemDotProps) {
      const hollow = shortfall(payload as Bucket) !== ''
      const alone = !buckets[index - 1]?.collected && !buckets[index + 1]?.collected
      if (cx == null || cy == null || !(hollow || alone || buckets.length <= 12)) return null
      return hollow
        ? <circle key={index} cx={cx} cy={cy} r={4} fill="var(--bg-card)" stroke={color} strokeWidth={2} />
        : <circle key={index} cx={cx} cy={cy} r={5} fill={color} stroke="var(--bg-card)" strokeWidth={2} />
    }
  }

  return (
    <Chart
      responsive
      data={buckets}
      aria-label={label}
      className="appear"
      style={{ width: '100%', height: '210px' }}
      margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
    >
      <CartesianGrid vertical={false} stroke="var(--border-dark)" />
      <XAxis
        dataKey="tick"
        scale="band"
        ticks={named.map((b) => b.tick)}
        interval="equidistantPreserveEnd"
        minTickGap={3}
        tick={TICK}
        tickLine={false}
        axisLine={{ stroke: 'var(--border-gold)' }}
      />
      <YAxis
        width="auto"
        ticks={ticks}
        domain={[0, ticks.at(-1)!]}
        tick={TICK}
        tickLine={false}
        axisLine={false}
        tickFormatter={(v: number) => (highest >= 10_000 && v > 0 ? `${v / 10_000}만` : comma(v))}
      />
      {gaps.map(({ from, to }) => (
        <ReferenceArea key={from.key} x1={from.tick} x2={to.tick} fill="var(--text-muted)" fillOpacity={0.1} label={GapLabel} />
      ))}
      <Tooltip
        content={BucketTip}
        filterNull={false}
        isAnimationActive={false}
        cursor={isTotal ? { fill: 'var(--text-muted)', fillOpacity: 0.12 } : { stroke: 'var(--text-muted)' }}
      />
      {isTotal ? (
        <Bar
          dataKey={(b: Bucket) => (b.collected ? b.total : null)}
          name="총 게시글 수"
          maxBarSize={24}
          isAnimationActive={false}
          shape={TotalBar}
        >
          <LabelList
            dataKey={(b: unknown) => (labelled.includes(b as Bucket) ? short((b as Bucket).total) : '')}
            position="top"
            fontSize={11}
            fill="var(--text-sub)"
          />
        </Bar>
      ) : SENTIMENTS.map((s) => (
        <Line
          key={s.key}
          type="monotone"
          dataKey={(b: Bucket) => (b.collected ? b[s.key] : null)}
          name={s.label}
          stroke={s.color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={s.key === 'neutral' ? '4 5' : undefined}
          isAnimationActive={false}
          dot={renderDot(s.color)}
          activeDot={{ r: 5, stroke: 'var(--bg-card)', strokeWidth: 2 }}
        />
      ))}
    </Chart>
  )
}

/** 온전히 수집된 기간은 채운 막대, 아직 진행 중이거나 일부만 수집된 기간은 속이 빈 막대 */
function TotalBar({ x, y, width, height, payload }: BarShapeProps) {
  const hollow = shortfall(payload as Bucket) !== ''
  const inset = hollow ? 1 : 0
  return (
    <Rectangle
      x={x + inset}
      y={y + inset}
      width={Math.max(width - inset * 2, 1)}
      height={Math.max(height - inset * 2, 1)}
      radius={[4, 4, 0, 0]}
      fill="var(--gold-mid)"
      fillOpacity={hollow ? 0.18 : 1}
      stroke="var(--gold-mid)"
      strokeWidth={hollow ? 2 : 0}
    />
  )
}

function GapLabel({ viewBox }: { viewBox?: unknown }) {
  const { x, y, width, height } = viewBox as { x: number; y: number; width: number; height: number }
  if (width < 26) return null // 좁은 칸에서는 글자가 옆 선을 덮는다
  const center = x + width / 2
  return (
    <text textAnchor="middle" fontSize={11} fill="var(--text-muted)">
      <tspan x={center} y={y + height / 2 - 3}>수집</tspan>
      <tspan x={center} y={y + height / 2 + 12}>공백</tspan>
    </text>
  )
}

function BucketTip({ active, payload }: TooltipContentProps) {
  const bucket = payload[0]?.payload as Bucket | undefined
  if (!active || !bucket) return null
  const note = shortfall(bucket)
  return (
    <div style={{
      padding: '9px 11px',
      background: 'var(--bg-card)',
      border: '1px solid var(--border-gold)',
      borderRadius: '8px',
      fontSize: '12px',
      lineHeight: 1.6,
      color: 'var(--text-sub)',
      whiteSpace: 'nowrap',
    }}>
      <p style={{ color: 'var(--text-muted)' }}>{bucket.name}</p>
      {bucket.collected > 0 && (
        <>
          <p><strong style={{ fontSize: '14px', color: 'var(--text-main)' }}>{comma(bucket.total)}건</strong> 전체</p>
          {SENTIMENTS.map((s) => (
            <p key={s.key} className="flex items-center gap-1.5">
              <LineKey sentiment={s} />
              <strong style={{ color: 'var(--text-main)' }}>{comma(bucket[s.key])}</strong>
              {s.label} {percent(bucket[s.key], bucket.total)}
            </p>
          ))}
          {bucket.days > 1 && <p>하루 평균 {comma(Math.round(bucket.total / bucket.collected))}건</p>}
        </>
      )}
      {note && <p style={{ color: 'var(--gold-light)' }}>{note}</p>}
    </div>
  )
}

/** 그래프에서 읽기 어려운 정확한 수. 최근 기간부터 보여 준다. */
function BucketTable({ buckets }: { buckets: Bucket[] }) {
  return (
    <details className="mt-3" style={{ fontSize: '12px', color: 'var(--text-sub)' }}>
      <summary className="cursor-pointer select-none" style={{ color: 'var(--text-muted)' }}>표로 보기</summary>
      <div className="voice-post-list mt-2" style={{ maxHeight: '320px', overflowY: 'auto' }}>
        <table className="w-full border-collapse text-right tabular-nums">
          <thead>
            <tr style={{ color: 'var(--text-muted)' }}>
              <th scope="col" className="py-1.5 text-left font-normal">기간</th>
              <th scope="col" className="py-1.5 font-normal">전체</th>
              {SENTIMENTS.map((s) => <th key={s.key} scope="col" className="py-1.5 font-normal">{s.label}</th>)}
            </tr>
          </thead>
          <tbody>
            {buckets.toReversed().map((bucket) => (
              <tr key={bucket.key} className="align-top" style={{ borderTop: '1px solid var(--border-dark)' }}>
                <th scope="row" className="py-1.5 text-left font-normal">
                  {bucket.name}
                  <small className="block" style={{ color: 'var(--text-muted)' }}>{shortfall(bucket)}</small>
                </th>
                {bucket.collected > 0 ? (
                  <>
                    <Cell value={bucket.total} note={bucket.days > 1 ? `하루 ${comma(Math.round(bucket.total / bucket.collected))}` : ''} />
                    {SENTIMENTS.map((s) => <Cell key={s.key} value={bucket[s.key]} note={percent(bucket[s.key], bucket.total)} />)}
                  </>
                ) : <td colSpan={4} className="py-1.5">-</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}

function Cell({ value, note }: { value: number; note: string }) {
  return (
    <td className="py-1.5 pl-1.5" style={{ color: 'var(--text-main)' }}>
      {comma(value)}
      <small className="block" style={{ color: 'var(--text-muted)' }}>{note}</small>
    </td>
  )
}
