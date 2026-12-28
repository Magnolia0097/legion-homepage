'use client'

import NowStats from '@/components/voice/NowStats'
import TrendChart from '@/components/voice/TrendChart'
import DailyIssueCard, { type DailyIssue } from '@/components/voice/DailyIssueCard'
import ClassBoard from '@/components/voice/ClassBoard'
import LoadError from '@/components/LoadError'
import type { NowData } from '@/app/api/voice/_mock/now'
import { supabase } from '@/lib/supabase'
import { useLoad } from '@/lib/useLoad'
import { kstTime, kstToday, korean, type DayCount } from '@/lib/voiceTrend'

interface LatestDay {
  day: string
  top_issues: DailyIssue[] | null
  updated_at: string
}

async function loadReactions() {
  if (!supabase) return null
  const daily = supabase.from('voice_daily_stats')
  const [now, days, latest] = await Promise.all([
    supabase.from('voice_hourly_stats').select('*')
      .order('hour', { ascending: false }).limit(1).maybeSingle<NowData>().throwOnError(),
    // 월별로 1년을 보여 주기에 넉넉한 날 수
    daily.select('day, total_count, positive_count, negative_count, neutral_count')
      .order('day', { ascending: false }).limit(400).returns<DayCount[]>().throwOnError(),
    daily.select('day, top_issues, updated_at')
      .order('day', { ascending: false }).limit(1).maybeSingle<LatestDay>().throwOnError(),
  ])
  if (!latest.data) return null
  return { now: now.data, days: days.data, latest: latest.data }
}

export default function ReactionsPage() {
  const { status, data, retry } = useLoad(loadReactions)

  if (status === 'loading') {
    return (
      <div className="loading-note flex items-center justify-center min-h-[50vh]">
        <p style={{ color: 'var(--text-muted)' }}>불러오는 중...</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 pb-24">
        <div className="mb-8">
          <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--gold-light)' }}>반응</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>인벤 아이온2 게시판 여론 모니터링</p>
        </div>
        {status === 'error' ? <div className="text-center"><LoadError what="반응 데이터를" onRetry={retry} /></div> : <div style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-dark)',
          borderRadius: '16px',
          padding: '48px 24px',
          textAlign: 'center',
        }}>
          <p style={{ fontSize: '32px', marginBottom: '16px' }}>📭</p>
          <p style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '8px' }}>
            수집된 데이터가 없습니다
          </p>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            데이터베이스가 초기화 되었거나 아직 수집이 시작되지 않았습니다.<br />
            파이프라인 실행 후 자동으로 표시됩니다.
          </p>
        </div>}
      </div>
    )
  }

  const { now, days, latest } = data
  const issues = (latest.top_issues ?? []).slice(0, 5)
  const updated = kstTime(latest.updated_at)

  return (
    <div key="data" className="appear max-w-4xl mx-auto px-4 py-8 pb-24 space-y-8">
      <div>
        <h1 className="text-2xl font-bold mb-1" style={{ color: 'var(--gold-light)' }}>반응</h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          인벤 아이온2 게시판 여론 모니터링
        </p>
        <div className="mt-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs"
            style={{ border: '1px solid var(--border-gold)', color: 'var(--text-sub)' }}>
            마지막 집계 {updated.day} {updated.clock}
          </div>
        </div>
      </div>

      {now && <NowStats data={now} />}
      <TrendChart days={days} updatedAt={latest.updated_at} />
      <ClassBoard />

      <div>
        <h2 className="text-base font-bold mb-1" style={{ color: 'var(--gold-light)' }}>
          {latest.day === kstToday() ? '오늘의' : korean(latest.day)} 주요 이슈 TOP 5
        </h2>
        <p className="text-xs mb-3" style={{ color: 'var(--text-muted)' }}>
          하루 동안 긍정·부정 글에 가장 많이 나온 이슈 · 원문 버튼으로 출처 글 확인
        </p>
        {issues.length > 0 ? (
          <div className="space-y-3">
            {issues.map((issue, i) => (
              <DailyIssueCard key={issue.summary} issue={issue} rank={i + 1} day={latest.day} />
            ))}
          </div>
        ) : (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-dark)',
            borderRadius: '12px',
            padding: '24px',
            textAlign: 'center',
          }}>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              아직 집계된 이슈가 없습니다.<br />
              다음 집계 때 표시됩니다.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
