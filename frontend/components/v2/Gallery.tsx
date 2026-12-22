'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import LoadError from '@/components/LoadError'
import PhotoRows from '@/components/v2/PhotoRows'
import { galleryApi, getImageUrl } from '@/lib/api'
import { newestFirst } from '@/lib/photoOrder'
import { formatYearMonth } from '@/lib/text'
import { useLoad } from '@/lib/useLoad'
import { useMediaQuery } from '@/lib/useMediaQuery'
import type { GalleryMonth } from '@/types'

const LOADING = '사진을 불러오는 중이에요'
const loadMonths = () => galleryApi.getMonths()

/** 신버전 갤러리: 위에서 달을 고르고 아래에서 그 달의 사진을 본다. 주소는 구버전과 같다(?month=YYYY-MM). */
export default function GalleryV2() {
  const param = useSearchParams().get('month')
  const months = useLoad(loadMonths)
  const selected = param && /^\d{4}-\d{2}$/.test(param) ? param : months.data?.[0]?.year_month

  return (
    <div className="v2 v2-page">
      <GalleryIntro summary={months.data ? summarize(months.data) : months.status === 'loading' ? LOADING : ''}>
        {months.status === 'error' && <div className="v2-in"><LoadError what="사진첩을" onRetry={months.retry} /></div>}
        {months.status === 'loading' && <div className="v2-in"><div className="v2-skeleton v2-months-loading" /></div>}
        {months.data && selected && <MonthPicker months={months.data} selected={selected} />}
      </GalleryIntro>
      {/* 사진은 달 목록과 함께 불러오되, 목록의 높이가 정해진 다음에 보여 줘야 아래로 밀리지 않는다 */}
      {selected && (
        <div className="v2-step" data-waiting={months.status === 'loading' || undefined}>
          <MonthPhotos key={selected} yearMonth={selected} />
        </div>
      )}
    </div>
  )
}

/** 정적 HTML에 들어가는 첫 화면. 데이터가 오기 전까지 보인다. */
export function GalleryV2Loading() {
  return (
    <div className="v2 v2-page">
      <GalleryIntro summary={LOADING}><div className="v2-in"><div className="v2-skeleton v2-months-loading" /></div></GalleryIntro>
    </div>
  )
}

function GalleryIntro({ summary, children }: { summary: string; children: React.ReactNode }) {
  return (
    <section className="v2-band v2-gallery-intro">
      <div className="v2-in">
        <h1>갤러리</h1>
        <p className="v2-sub">{summary}</p>
      </div>
      {children}
    </section>
  )
}

/** 예) "다섯 달 동안 모은 사진 34장" */
function summarize(months: GalleryMonth[]): string {
  if (months.length === 0) return '아직 올라온 사진이 없어요.'
  const words = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두']
  const period = words[months.length] ? `${words[months.length]} 달` : `${months.length}개월`
  const total = months.reduce((sum, month) => sum + month.count, 0)
  return `${period} 동안 모은 사진 ${total}장`
}

function MonthPicker({ months, selected }: { months: GalleryMonth[]; selected: string }) {
  const list = useRef<HTMLElement>(null)

  // 모바일에서는 옆으로 밀어 보는 목록이라, 고른 달이 화면 밖에 있으면 보이는 곳으로 옮긴다
  useEffect(() => {
    const box = list.current
    const current = box?.querySelector<HTMLElement>('[aria-current]')
    if (box && current) box.scrollLeft = current.offsetLeft - (box.clientWidth - current.offsetWidth) / 2
  }, [selected])

  return (
    <nav className="v2-months" aria-label="달 고르기" ref={list}>
      {months.map(({ year_month, count, thumbnail_key, has_featured }) => (
        <Link
          key={year_month}
          href={`/gallery?month=${year_month}`}
          scroll={false}
          aria-current={year_month === selected ? 'true' : undefined}
        >
          <span className="v2-month-cover">
            {thumbnail_key && <Image src={getImageUrl(thumbnail_key)} alt="" fill />}
          </span>
          <strong>{formatYearMonth(year_month)}</strong>
          <small>{count}장{has_featured === 1 && <span className="v2-pc">, 이달의 모델</span>}</small>
        </Link>
      ))}
    </nav>
  )
}

function MonthPhotos({ yearMonth }: { yearMonth: string }) {
  const load = useCallback(async () => newestFirst(await galleryApi.getByMonth(yearMonth)), [yearMonth])
  const photos = useLoad(load)
  const firstCount = useMediaQuery('(min-width: 768px)') ? 12 : 8
  const [showAll, setShowAll] = useState(false)

  const ordered = [...(photos.data ?? [])].sort((a, b) => b.is_featured - a.is_featured)
  const first = ordered.slice(0, firstCount)
  const rest = ordered.slice(firstCount)

  return (
    <section>
      <div className="v2-in">
        <h2>{formatYearMonth(yearMonth)}</h2>
        {photos.status === 'error' && <LoadError what="사진을" onRetry={photos.retry} />}
        {photos.status === 'loading' && <div className="v2-skeleton v2-photos-loading" aria-busy="true" />}
        {photos.data?.length === 0 && <p className="v2-sub">이 달에는 아직 사진이 없어요.</p>}
        {first.length > 0 && <PhotoRows photos={first} pattern={[Math.min(3, first.length)]} album={ordered} lead />}
        {rest.length > 0 && (showAll ? (
          <PhotoRows photos={rest} pattern={[3]} album={ordered} />
        ) : (
          <p className="v2-more-photos">
            <button type="button" className="v2-outline" onClick={() => setShowAll(true)}>
              나머지 {rest.length}장 더 보기
            </button>
          </p>
        ))}
      </div>
    </section>
  )
}
