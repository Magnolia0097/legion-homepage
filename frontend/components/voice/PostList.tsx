'use client'

import { useCallback } from 'react'
import LoadError from '@/components/LoadError'
import { supabase } from '@/lib/supabase'
import { useLoad } from '@/lib/useLoad'
import { addDays, kstDayStart } from '@/lib/voiceTrend'
import { COUNTED, SENTIMENTS } from './sentiment'

interface Props {
  /** 어느 칸의 값이 value인 글을 보여 줄지 */
  by: 'board_name' | 'issue_summary'
  value: string
  /** 한국 날짜. 두 날을 모두 포함한다. */
  from: string
  to: string
}

/** 펼쳤을 때 불러오는 원문 목록. 숫자를 센 기간의 글을 그대로 찾으므로 건수와 목록이 어긋나지 않는다. */
export default function PostList({ by, value, from, to }: Props) {
  const load = useCallback(async () => {
    if (!supabase) return []
    const { data } = await supabase
      .from('voice_raw_posts')
      .select('id, title, url, sentiment')
      .eq(by, value)
      .in('sentiment', COUNTED)
      .gte('posted_at', kstDayStart(from))
      .lt('posted_at', kstDayStart(addDays(to, 1)))
      .order('posted_at', { ascending: false })
      .throwOnError()
    return data
  }, [by, value, from, to])
  const posts = useLoad(load)

  if (posts.status !== 'ok') {
    return posts.status === 'error'
      ? <LoadError what="원문 목록을" onRetry={posts.retry} />
      : <p className="loading-note" style={{ fontSize: '12px', color: 'var(--text-muted)' }}>불러오는 중...</p>
  }

  return (
    <div className="voice-post-list appear flex flex-col gap-1.5" style={{ maxHeight: '320px', overflowY: 'auto' }}>
      {posts.data.map((post) => {
        const sentiment = SENTIMENTS.find((s) => s.key === post.sentiment) ?? SENTIMENTS[2]
        return (
          <a
            key={post.id}
            href={post.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex shrink-0 items-center gap-2 rounded-lg"
            style={{ padding: '8px 10px', background: 'var(--bg-base)', border: '1px solid var(--border-dark)' }}
          >
            <span className="inline-flex shrink-0 items-center gap-1 rounded" style={{
              padding: '2px 6px',
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--text-sub)',
              background: `color-mix(in srgb, ${sentiment.color} 16%, transparent)`,
            }}>
              <span className="rounded-full" style={{ width: '7px', height: '7px', background: sentiment.color }} />
              {sentiment.label}
            </span>
            <span className="min-w-0 flex-1 truncate" style={{ fontSize: '13px', color: 'var(--text-main)' }}>
              {post.title || '(제목 없음)'}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>↗</span>
          </a>
        )
      })}
    </div>
  )
}
