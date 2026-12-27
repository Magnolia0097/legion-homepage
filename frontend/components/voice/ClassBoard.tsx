'use client'

import { useState } from 'react'
import LoadError from '@/components/LoadError'
import { supabase } from '@/lib/supabase'
import { useLoad } from '@/lib/useLoad'
import { addDays, kstDayStart, kstToday } from '@/lib/voiceTrend'
import PostList from './PostList'
import { COUNTED, SENTIMENTS, type Sentiment } from './sentiment'

const CLASS_LIST = [
  { name: '검성',   color: '#e05050' },
  { name: '수호성', color: '#7ec8e3' },
  { name: '살성',   color: '#c084fc' },
  { name: '궁성',   color: '#86efac' },
  { name: '호법성', color: '#fbbf24' },
  { name: '치유성', color: '#34d399' },
  { name: '마도성', color: '#818cf8' },
  { name: '정령성', color: '#f97316' },
]

type ClassStat = Record<Sentiment | 'total', number>

const nameColor = (color: string) => `color-mix(in srgb, var(--text-main) var(--class-ink), ${color})`

/** 오늘까지 7일 동안의 직업별 글 수. 한 번에 1,000건까지만 받을 수 있어 나눠 받는다. */
async function loadStats() {
  const to = kstToday()
  const from = addDays(to, -6)
  const stats: Record<string, ClassStat> = {}
  for (let start = 0; supabase; start += 1000) {
    const { data } = await supabase
      .from('voice_raw_posts')
      .select('board_name, sentiment')
      .in('board_name', CLASS_LIST.map((c) => c.name))
      .in('sentiment', COUNTED)
      .gte('posted_at', kstDayStart(from))
      .order('id')
      .range(start, start + 999)
      .throwOnError()
    for (const row of data) {
      const stat = stats[row.board_name] ??= { total: 0, positive: 0, negative: 0, neutral: 0 }
      stat.total++
      stat[row.sentiment as Sentiment]++
    }
    if (data.length < 1000) break
  }
  return { from, to, stats }
}

export default function ClassBoard() {
  const { status, data, retry } = useLoad(loadStats)
  const [selected, setSelected] = useState<string | null>(null)
  const open = CLASS_LIST.find((c) => c.name === selected)

  return (
    <div>
      <h2 className="text-base font-bold mb-3" style={{ color: 'var(--gold-light)' }}>
        직업별 반응
        <span className="text-xs font-normal ml-2" style={{ color: 'var(--text-muted)' }}>
          최근 7일 · 클릭하면 원문 목록
        </span>
      </h2>

      {status === 'error' ? <LoadError what="직업별 반응을" onRetry={retry} /> : <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {CLASS_LIST.map(cls => {
          const stat = data?.stats[cls.name]
          const isSelected = selected === cls.name
          const border = !stat || stat.positive === stat.negative ? 'var(--border-dark)'
            : `color-mix(in srgb, var(${stat.positive > stat.negative ? '--voice-pos' : '--voice-neg'}) 33%, transparent)`

          return (
            <button
              key={cls.name}
              type="button"
              disabled={!stat}
              aria-expanded={isSelected}
              onClick={() => setSelected(isSelected ? null : cls.name)}
              style={{
                textAlign: 'left',
                minHeight: '107px', // 숫자가 뜰 때 아래 내용이 밀리지 않게 미리 잡아 두는 높이
                background: 'var(--bg-card)',
                border: `1px solid ${isSelected ? cls.color : border}`,
                borderRadius: '12px',
                padding: '14px',
                opacity: stat ? 1 : 0.45,
                cursor: stat ? 'pointer' : 'default',
                boxShadow: isSelected ? `0 0 0 2px ${cls.color}33` : 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <p style={{ fontSize: '13px', fontWeight: 700, color: nameColor(cls.color) }}>{cls.name}</p>
                {stat && (
                  <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{isSelected ? '▲' : '▼'}</span>
                )}
              </div>
              {stat ? (
                <>
                  <p style={{ fontSize: '22px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1 }}>
                    {stat.total}
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 400, marginLeft: '2px' }}>건</span>
                  </p>
                  <div className="flex gap-0.5" style={{ height: '4px', margin: '8px 0 6px' }}>
                    {SENTIMENTS.map((s) => stat[s.key] > 0 && (
                      <div key={s.key} style={{ flex: stat[s.key], borderRadius: '2px', background: s.color }} />
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', fontSize: '11px', color: 'var(--text-sub)' }}>
                    {SENTIMENTS.map((s) => (
                      <span key={s.key} className="inline-flex items-center gap-1">
                        <span className="rounded-full" style={{ width: '6px', height: '6px', background: s.color }} />
                        {s.label[0]} {stat[s.key]}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>{data ? '글 없음' : ''}</p>
              )}
            </button>
          )
        })}
      </div>}

      {data && open && (
        <div style={{
          marginTop: '10px',
          background: 'var(--bg-card)',
          border: `1px solid ${open.color}44`,
          borderRadius: '12px',
          padding: '16px',
        }}>
          <p style={{ fontSize: '13px', fontWeight: 700, color: nameColor(open.color), marginBottom: '10px' }}>
            {open.name} 게시글 ({data.stats[open.name].total}건)
          </p>
          <PostList by="board_name" value={open.name} from={data.from} to={data.to} />
        </div>
      )}
    </div>
  )
}
