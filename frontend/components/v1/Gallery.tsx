'use client'

import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState, useRef } from 'react'
import { galleryApi, commentApi, likeApi, getImageUrl } from '@/lib/api'
import type { GalleryMonth, Photo } from '@/types'
import { useIsSuperAdmin } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import LoadError from '@/components/LoadError'
import PhotoViewer from '@/components/PhotoViewer'

function SectionTitle({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 mb-6">
      <div className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, transparent, var(--border-gold))' }} />
      <span className="text-xs font-bold tracking-widest uppercase" style={{ color: 'var(--gold-mid)' }}>
        {label}
      </span>
      <div className="flex-1 h-px" style={{ background: 'linear-gradient(90deg, var(--border-gold), transparent)' }} />
    </div>
  )
}

/** 정적 HTML에 들어가는 첫 화면. 데이터가 오기 전까지 보인다. */
export function GalleryV1Loading() {
  return (
    <div className="space-y-8">
      <SectionTitle label="사진첩" />
      <p className="loading-note text-center py-8" style={{ color: 'var(--text-muted)' }}>불러오는 중...</p>
    </div>
  )
}

// ── 최고관리자 전용 섹션 헤더 ──
function SuperSectionHeader({ label }: { label: string }) {
  return (
    <div style={{
      textAlign: 'center',
      padding: '32px 0 28px',
      borderBottom: '1px solid var(--border-gold)',
      marginBottom: '32px',
    }}>
      <div style={{ fontSize: '0.62rem', letterSpacing: '0.3em', color: 'var(--gold-dark)', marginBottom: '6px' }}>✦ ─────── ✦</div>
      <div style={{ fontSize: '0.68rem', letterSpacing: '0.42em', color: 'var(--gold-mid)', marginBottom: '3px' }}>성심당</div>
      <div style={{ fontSize: '0.52rem', letterSpacing: '0.32em', color: 'var(--text-muted)', marginBottom: '18px' }}>A&nbsp;I&nbsp;O&nbsp;N&nbsp;&nbsp;2</div>
      <h1 style={{
        fontSize: '2rem', fontWeight: 800,
        color: 'var(--text-main)', letterSpacing: '0.06em', marginBottom: '6px',
      }}>{label}</h1>
      <div style={{ fontSize: '0.62rem', letterSpacing: '0.3em', color: 'var(--gold-dark)', marginTop: '10px' }}>✦ ─────── ✦</div>
    </div>
  )
}

function formatYearMonth(ym: string): string {
  const [year, month] = ym.split('-')
  return `${year}년 ${parseInt(month)}월`
}

// ─── 이달의 모델 피처드 사진 (2열×3행 스팬, 음악 재생 버튼 포함) ───
function ModelFeaturedPhoto({
  photo,
  onOpen,
}: {
  photo: Photo
  onOpen: (p: Photo, showComments: boolean) => void
}) {
  const [isPlaying, setIsPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const audio = new Audio('/hero-music2.mp3')
    audio.loop = true
    audioRef.current = audio
    return () => { audio.pause(); audio.src = '' }
  }, [])

  function toggleMusic(e: React.MouseEvent) {
    e.stopPropagation()
    const audio = audioRef.current
    if (!audio) return
    if (!isPlaying) {
      audio.play().catch(() => {})
      setIsPlaying(true)
    } else {
      audio.pause()
      setIsPlaying(false)
    }
  }

  return (
    <div
      style={{
        gridColumn: 'span 2',
        gridRow: 'span 3',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '10px',
        border: '1px solid var(--border-gold)',
        background: 'var(--bg-card)',
        cursor: 'pointer',
      }}
      onClick={() => onOpen(photo, false)}
    >
      {/* 이미지 — 잘림 없이 전체 표시 */}
      <img
        src={getImageUrl(photo.file_key)}
        alt={photo.description ?? '이달의 모델'}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      />

      {/* 하단 그라데이션 */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0, height: '45%',
        background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, transparent 100%)',
        pointerEvents: 'none',
      }} />

      {/* 이달의 모델 배지 — 우측 하단 */}
      <div style={{
        position: 'absolute', bottom: 14, right: 14,
        background: 'rgba(255,192,203,0.28)',
        border: '1px solid rgba(255,192,203,0.75)',
        color: '#ffcce0', fontSize: '0.62rem', letterSpacing: '0.22em', fontWeight: 700,
        padding: '5px 14px', borderRadius: '100px',
        backdropFilter: 'blur(8px)',
        boxShadow: '0 2px 12px rgba(255,150,180,0.35)',
        pointerEvents: 'none',
      }}>
        ✦ 이달의 모델
      </div>

      {/* 음악 재생 버튼 */}
      <div
        style={{
          position: 'absolute', bottom: 14, left: 14,
          display: 'flex', alignItems: 'center', gap: '9px',
        }}
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={toggleMusic}
          style={{
            width: 36, height: 36, borderRadius: '50%',
            background: isPlaying ? 'rgba(212,160,23,0.75)' : 'rgba(0,0,0,0.55)',
            border: `1.5px solid ${isPlaying ? 'var(--gold-mid)' : 'rgba(255,255,255,0.35)'}`,
            color: '#fff', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backdropFilter: 'blur(8px)',
            transition: 'all 0.2s',
            flexShrink: 0,
          }}
        >
          {isPlaying ? (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <rect x="5" y="3" width="5" height="18" rx="1" />
              <rect x="14" y="3" width="5" height="18" rx="1" />
            </svg>
          ) : (
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6,3 20,12 6,21" />
            </svg>
          )}
        </button>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontSize: '0.65rem', letterSpacing: '0.12em', color: 'rgba(255,255,255,0.9)', fontWeight: 700 }}>개화(開花)</span>
          <span style={{ fontSize: '0.52rem', letterSpacing: '0.1em', color: 'rgba(255,255,255,0.4)' }}>LEGION THEME</span>
        </div>
      </div>
    </div>
  )
}

// ─── 사진 그리드 아이템 ───
function PhotoGridItem({
  photo,
  onOpen,
}: {
  photo: Photo
  onOpen: (p: Photo, showComments: boolean) => void
}) {
  const [commentCount, setCommentCount] = useState<number | null>(null)
  const [likeCount, setLikeCount] = useState<number | null>(null)

  useEffect(() => {
    commentApi.getAll('gallery', photo.id)
      .then(list => setCommentCount(list.length))
      .catch(() => setCommentCount(0))
  }, [photo.id])

  useEffect(() => {
    likeApi.get(photo.id)
      .then(({ count }) => setLikeCount(count))
      .catch(() => setLikeCount(0))
  }, [photo.id])

  return (
    <div
      className="relative group rounded-lg overflow-hidden"
      style={{ background: 'var(--bg-card)', border: '1px solid var(--border-dark)', cursor: 'pointer' }}
      onClick={() => onOpen(photo, false)}
    >
      <img
        src={getImageUrl(photo.file_key)}
        alt={photo.description ?? ''}
        className="w-full object-cover"
        style={{ height: '192px', display: 'block' }}
      />
      {photo.description && (
        <p className="text-xs px-2 py-1 truncate" style={{ color: 'var(--text-sub)' }}>
          {photo.description}
        </p>
      )}
      {/* 호버 오버레이 + 좋아요 + 댓글 버튼 */}
      <div
        className="absolute inset-0 flex items-end justify-between p-2 opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.6) 40%, transparent)' }}
      >
        <button
          onClick={e => { e.stopPropagation(); onOpen(photo, false) }}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: 'rgba(0,0,0,0.65)', color: '#fff', border: '1px solid rgba(255,255,255,0.25)', cursor: 'pointer', fontFamily: 'inherit' }}
        >
          ❤️ {likeCount !== null ? likeCount : '…'}
        </button>
        <button
          onClick={e => { e.stopPropagation(); onOpen(photo, true) }}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: 'rgba(0,0,0,0.65)', color: '#fff', border: '1px solid rgba(255,255,255,0.25)', cursor: 'pointer', fontFamily: 'inherit' }}
        >
          💬 {commentCount !== null ? commentCount : '…'}
        </button>
      </div>
    </div>
  )
}

const NO_PHOTOS: Photo[] = []

// 구버전 갤러리
export default function GalleryV1() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const month = searchParams.get('month')

  const isSuperAdmin = useIsSuperAdmin()
  const monthList = useLoad(galleryApi.getMonths)
  const months = monthList.data ?? []
  const photoList = useLoad(useCallback(() => galleryApi.getByMonth(month ?? ''), [month]), !!month)
  const photos = photoList.data ?? NO_PHOTOS
  const [viewerState, setViewerState] = useState<{ index: number; showComments: boolean } | null>(null)
  // 이달의 모델을 맨 앞에 둔다
  const sortedPhotos = useMemo(
    () => [...photos].sort((a, b) => Number(b.is_featured === 1) - Number(a.is_featured === 1)),
    [photos],
  )

  function handleOpen(photo: Photo, showComments: boolean) {
    const index = sortedPhotos.findIndex(p => p.id === photo.id)
    setViewerState({ index: Math.max(0, index), showComments })
  }

  if (month) {
    return (
      <>
        <div className="space-y-6">
          {isSuperAdmin ? (
            /* ── 최고관리자 월별 헤더 ── */
            <div className="flex items-center gap-4 pb-4" style={{ borderBottom: '1px solid var(--border-gold)' }}>
              <button
                onClick={() => router.push('/gallery')}
                className="text-sm transition-colors"
                style={{
                  color: 'var(--gold-mid)', background: 'none',
                  border: '1px solid var(--border-gold)',
                  borderRadius: '100px', cursor: 'pointer',
                  padding: '6px 16px', fontFamily: 'inherit',
                }}
                onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--gold-mid)')}
                onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border-gold)')}
              >
                ← 목록으로
              </button>
              <h1 className="text-2xl font-bold" style={{ color: 'var(--text-main)' }}>
                {formatYearMonth(month)} 사진
              </h1>
            </div>
          ) : (
            /* ── 기존 월별 헤더 ── */
            <div className="flex items-center gap-4 pb-4" style={{ borderBottom: '1px solid var(--border-dark)' }}>
              <button
                onClick={() => router.push('/gallery')}
                className="text-sm transition-colors"
                style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--gold-mid)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--text-muted)')}
              >
                ← 목록으로
              </button>
              <h1 className="text-2xl font-bold" style={{ color: 'var(--text-main)' }}>
                {formatYearMonth(month)} 사진
              </h1>
            </div>
          )}
          {photoList.status === 'loading' ? (
            <p className="loading-note text-center py-8" style={{ color: 'var(--text-muted)' }}>불러오는 중...</p>
          ) : photoList.status === 'error' ? (
            <div className="text-center py-8"><LoadError what="사진을" onRetry={photoList.retry} /></div>
          ) : photos.length === 0 ? (
            <p className="text-center py-8" style={{ color: 'var(--text-muted)' }}>사진이 없습니다.</p>
          ) : (
            /* 이달의 모델 사진 감지: description에 '이달의 모델' 포함 시 2×3 스팬, 항상 첫 번째 배치 */
            <div className="appear" style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gridAutoRows: '192px',
              gap: '16px',
            }}>
              {sortedPhotos.map(photo => {
                const isModel = photo.is_featured === 1
                if (isModel) {
                  return (
                    <ModelFeaturedPhoto
                      key={photo.id}
                      photo={photo}
                      onOpen={handleOpen}
                    />
                  )
                }
                return (
                  <PhotoGridItem
                    key={photo.id}
                    photo={photo}
                    onOpen={handleOpen}
                  />
                )
              })}
            </div>
          )}
        </div>

        {viewerState && (
          <PhotoViewer
            photos={sortedPhotos}
            initialIndex={viewerState.index}
            initialShowComments={viewerState.showComments}
            onClose={() => setViewerState(null)}
          />
        )}
      </>
    )
  }

  // 연도별 그룹핑
  const grouped = months.reduce((acc, m) => {
    const year = m.year_month.split('-')[0]
    if (!acc[year]) acc[year] = []
    acc[year].push(m)
    return acc
  }, {} as Record<string, GalleryMonth[]>)
  const years = Object.keys(grouped).sort((a, b) => parseInt(b) - parseInt(a))

  // ── 최고관리자 월별 목록 뷰 ──
  if (isSuperAdmin) {
    return (
      <div>
        <SuperSectionHeader label="갤러리" />
        {monthList.status === 'loading' ? (
          <p className="loading-note text-center py-8" style={{ color: 'var(--text-muted)' }}>불러오는 중...</p>
        ) : monthList.status === 'error' ? (
          <div className="text-center py-8"><LoadError what="사진첩을" onRetry={monthList.retry} /></div>
        ) : months.length === 0 ? (
          <p className="text-center py-8" style={{ color: 'var(--text-muted)' }}>등록된 사진이 없습니다.</p>
        ) : (
          <div className="appear space-y-8">
            {years.map(year => (
              <div key={year} className="space-y-4">
                <h2
                  className="text-xl font-bold"
                  style={{
                    color: 'var(--gold-mid)',
                    borderBottom: '1px solid var(--border-gold)',
                    paddingBottom: '10px',
                    letterSpacing: '0.08em',
                  }}
                >
                  {year}년
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {grouped[year].map(({ year_month, count, thumbnail_key, has_featured }) => (
                    <Link
                      key={year_month}
                      href={`/gallery?month=${year_month}`}
                      style={{
                        background: 'var(--bg-card)',
                        border: `1px solid ${has_featured ? 'rgba(255,192,203,0.5)' : 'var(--border-gold)'}`,
                        borderRadius: '10px',
                        padding: 0,
                        textDecoration: 'none',
                        display: 'block',
                        transition: 'all 0.15s',
                        overflow: 'hidden',
                      }}
                      onMouseEnter={e => {
                        const el = e.currentTarget as HTMLAnchorElement
                        el.style.background = 'rgba(212,160,23,0.07)'
                        el.style.borderColor = has_featured ? 'rgba(255,192,203,0.8)' : 'var(--gold-mid)'
                      }}
                      onMouseLeave={e => {
                        const el = e.currentTarget as HTMLAnchorElement
                        el.style.background = 'var(--bg-card)'
                        el.style.borderColor = has_featured ? 'rgba(255,192,203,0.5)' : 'var(--border-gold)'
                      }}
                    >
                      {/* ── 이미지 영역 ── */}
                      <div style={{ width: '100%', aspectRatio: '3/4', overflow: 'hidden', position: 'relative', flexShrink: 0 }}>
                        {thumbnail_key ? (
                          <img
                            src={getImageUrl(thumbnail_key)}
                            alt={formatYearMonth(year_month)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.35s' }}
                            onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.06)')}
                            onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
                          />
                        ) : (
                          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-base)' }}>
                            <img src="/images/came.svg" alt="" style={{ width: '40px', height: '40px', opacity: 0.3 }} />
                          </div>
                        )}
                        {/* 이달의 모델 배지 */}
                        {has_featured === 1 && (
                          <div style={{
                            position: 'absolute', top: '10px', right: '10px',
                            background: 'rgba(255,192,203,0.25)',
                            border: '1px solid rgba(255,192,203,0.75)',
                            color: '#ffcce0', fontSize: '0.58rem',
                            letterSpacing: '0.18em', fontWeight: 700,
                            padding: '4px 10px', borderRadius: '100px',
                            backdropFilter: 'blur(8px)',
                            boxShadow: '0 2px 10px rgba(255,150,180,0.3)',
                            pointerEvents: 'none',
                          }}>
                            ✦ 이달의 모델
                          </div>
                        )}
                      </div>
                      {/* ── 정보 바 (이미지 아래, 항상 명확하게) ── */}
                      <div style={{
                        padding: '10px 14px 12px',
                        borderTop: `1px solid ${has_featured ? 'rgba(255,192,203,0.3)' : 'var(--border-gold)'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      }}>
                        <div>
                          <p style={{
                            fontSize: '0.7rem', letterSpacing: '0.1em',
                            color: 'var(--text-muted)', margin: 0, lineHeight: 1.2,
                          }}>
                            {year_month.split('-')[0]}년
                          </p>
                          <p style={{
                            fontSize: '1.05rem', fontWeight: 800, letterSpacing: '0.05em',
                            color: 'var(--text-main)', margin: 0, lineHeight: 1.2,
                          }}>
                            {parseInt(year_month.split('-')[1])}월
                          </p>
                        </div>
                        <span style={{
                          fontSize: '0.72rem', fontWeight: 600,
                          color: 'var(--text-muted)',
                          background: 'var(--bg-base)',
                          border: '1px solid var(--border-gold)',
                          padding: '3px 9px', borderRadius: '100px',
                        }}>
                          {count}장
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── 기존 월별 목록 뷰 ──
  if (monthList.status === 'loading') return <GalleryV1Loading />
  return (
    <div className="space-y-8">
      <SectionTitle label="사진첩" />
      {monthList.status === 'error' ? (
        <div className="text-center py-8"><LoadError what="사진첩을" onRetry={monthList.retry} /></div>
      ) : months.length === 0 ? (
        <p className="text-center py-8" style={{ color: 'var(--text-muted)' }}>등록된 사진이 없습니다.</p>
      ) : (
        years.map(year => (
          <div key={year} className="appear space-y-4">
            <h2
              className="text-xl font-bold"
              style={{ color: 'var(--gold-mid)', borderBottom: '1px solid var(--border-gold)', paddingBottom: '8px' }}
            >
              {year}년
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {grouped[year].map(({ year_month, count }) => (
                <Link
                  key={year_month}
                  href={`/gallery?month=${year_month}`}
                  className="rounded-lg p-6 text-center transition-colors"
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-gold)',
                    textDecoration: 'none',
                    display: 'block',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLAnchorElement
                    el.style.background = 'rgba(212,160,23,0.07)'
                    el.style.borderColor = 'var(--gold-mid)'
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLAnchorElement
                    el.style.background = 'var(--bg-card)'
                    el.style.borderColor = 'var(--border-gold)'
                  }}
                >
                  <img src="/images/came.svg" alt="" style={{ width: '36px', height: '36px', margin: '0 auto' }} />
                  <p className="font-medium mt-2" style={{ color: 'var(--text-main)' }}>
                    {formatYearMonth(year_month)}
                  </p>
                  <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{count}장</p>
                </Link>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  )
}
