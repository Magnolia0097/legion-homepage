'use client'

import { useState } from 'react'
import PostList from './PostList'

export interface DailyIssue {
  summary: string
  count: number
}

interface Props {
  issue: DailyIssue
  rank: number
  /** 이슈를 센 한국 날짜 */
  day: string
}

export default function DailyIssueCard({ issue, rank, day }: Props) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border-dark)',
      borderRadius: '12px',
      padding: '16px',
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <span style={{
          flexShrink: 0,
          width: '24px', height: '24px',
          borderRadius: '50%',
          background: rank <= 3 ? 'rgba(212,160,23,0.15)' : 'var(--bg-base)',
          color: rank <= 3 ? 'var(--gold-mid)' : 'var(--text-muted)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '11px', fontWeight: 700,
        }}>
          {rank}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-main)', lineHeight: 1.4, marginBottom: '6px' }}>
            {issue.summary}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              언급 <strong style={{ color: 'var(--text-sub)' }}>{issue.count}회</strong>
            </p>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
              style={{
                fontSize: '11px',
                color: 'var(--gold-mid)',
                background: 'rgba(212,160,23,0.08)',
                border: '1px solid rgba(212,160,23,0.2)',
                borderRadius: '6px',
                padding: '2px 8px',
                cursor: 'pointer',
              }}
            >
              원문 {issue.count}건 {expanded ? '▲' : '▼'}
            </button>
          </div>
        </div>
      </div>

      {expanded && (
        <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid var(--border-dark)' }}>
          <PostList by="issue_summary" value={issue.summary} from={day} to={day} />
        </div>
      )}
    </div>
  )
}
