'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import castle from '@/assets/castle.webp'
import LoadError from '@/components/LoadError'
import PhotoRows from '@/components/v2/PhotoRows'
import ThemeSong from '@/components/v2/ThemeSong'
import { eventApi, galleryApi, getImageUrl, memberApi, noticeApi, siteSettingsApi, type SiteSettings } from '@/lib/api'
import { newestFirst } from '@/lib/photoOrder'
import { usePhotoRatios } from '@/lib/photoRatio'
import { formatServerDate, formatYearMonth, htmlToText } from '@/lib/text'
import { useUiVersion } from '@/lib/uiVersion'
import { useLoad, type Load } from '@/lib/useLoad'
import type { Event, Member, Notice } from '@/types'

// 가입 문의를 받는 직급 (이 순서대로 보여 준다)
const CONTACT_ROLES = ['군단장', '엘리트장교']

const loadSettings = () => siteSettingsApi.get()
const loadModel = () => galleryApi.getFeatured()

async function loadNews() {
  const [notices, events] = await Promise.all([noticeApi.getAll(), eventApi.getAll()])
  const active = events.filter((event) => event.status === 'active')
  return { notices, posters: (active.length ? active : events).slice(0, 2), hasActive: active.length > 0 }
}

async function loadLatestMonth() {
  const [latest] = await galleryApi.getMonths()
  if (!latest) return null
  const photos = newestFirst(await galleryApi.getByMonth(latest.year_month))
  // 이달의 모델은 맨 위 표지에 이미 있으므로 뺀다. 그 사진뿐인 달이면 그대로 둔다.
  const others = photos.filter((photo) => photo.is_featured !== 1)
  return { ...latest, album: photos, photos: (others.length ? others : photos).slice(0, 5) }
}

async function loadContacts() {
  const members = await memberApi.getAll()
  return CONTACT_ROLES.flatMap((role) => members.filter((member) => member.role === role))
}

export default function HomeV2() {
  // 첫 렌더에는 신·구버전이 함께 있다. 고른 쪽만 API를 부른다.
  const active = useUiVersion() === 'v2'
  const settings = useLoad(loadSettings, active)
  const model = useLoad(loadModel, active)
  const news = useLoad(loadNews, active)
  const latest = useLoad(loadLatestMonth, active)
  const contacts = useLoad(loadContacts, active)

  // 위 칸의 높이가 정해진 다음에 아래 칸을 보여 준다(data-waiting). 불러오기는 모두 함께 시작하므로 더 느려지지는 않는다.
  const posterRatios = usePhotoRatios(news.data?.posters.flatMap((event) => event.thumbnail_key ?? []) ?? [])
  const photoRatios = usePhotoRatios(latest.data?.photos.map((photo) => photo.file_key) ?? [])
  const newsReady = news.status === 'error' || (news.status === 'ok' && posterRatios !== null)
  const photosReady = latest.status === 'error' || (latest.status === 'ok' && photoRatios !== null)

  const pinned = news.data?.notices.find((notice) => notice.is_pinned === 1)

  return (
    <div className="v2 v2-page">
      <section className="v2-hero">
        <div>
          <Sign settings={settings} />
          <h1>빵은 안 드립니다.<br />정을 드립니다.</h1>
          <p>
            겉은 바삭한 전투력, 속은 촉촉한 단합력. 초보도 하드유저도 환영하는 아이온2 친목 레기온입니다.
          </p>
          <div className="v2-hero-links">
            <a href="#join" className="v2-cta">가입 문의하기</a>
            <Link href={pinned ? `/notice?id=${pinned.id}` : '/notice'} className="v2-link">활동 규칙 읽기</Link>
          </div>
        </div>

        {/* 이달의 모델 표지 */}
        {model.status === 'loading' && <div className="v2-skeleton v2-cover-loading" />}
        {model.data && (
          <figure className="v2-cover">
            <Link href={`/gallery?month=${model.data.taken_date.slice(0, 7)}`}>
              <Image
                src={getImageUrl(model.data.file_key)}
                alt={`${formatYearMonth(model.data.taken_date)} 이달의 모델 표지`}
                fill
                loading="eager"
                fetchPriority="high"
              />
            </Link>
            <figcaption>
              <span>
                <strong>{model.data.hero_title || model.data.description || '이달의 모델'}</strong>
                <small>{formatYearMonth(model.data.taken_date)}</small>
              </span>
              <ThemeSong photo={model.data} />
            </figcaption>
          </figure>
        )}
      </section>

      <section className="v2-band">
        <div className="v2-in">
          <h2>갓 구운 소식</h2>
          {news.status === 'error' && <LoadError what="소식을" onRetry={news.retry} />}
          {!newsReady && <div className="v2-skeleton v2-news-loading" aria-busy="true" />}
          {news.data && posterRatios && (
            <>
              <p className="v2-sub">
                {news.data.hasActive
                  ? '지금 진행 중인 이벤트예요.'
                  : news.data.posters.length > 0
                    ? '지금 진행 중인 이벤트가 없어 지난 이벤트를 보여드려요.'
                    : '아직 등록된 이벤트가 없어요.'}
              </p>
              <div className="v2-news">
                {news.data.posters.length > 0 && <Posters events={news.data.posters} ratios={posterRatios} />}
                <Notices notices={news.data.notices} />
              </div>
            </>
          )}
        </div>
      </section>

      {/* 사진이 한 장도 없으면 이 칸은 통째로 감춘다 */}
      {!(latest.status === 'ok' && !latest.data) && (
        <section className="v2-step" data-waiting={!newsReady || undefined}>
          <div className="v2-in">
            <div className="v2-head">
              <h2>{latest.data ? `${Number(latest.data.year_month.slice(5))}월 갤러리` : '갤러리'}</h2>
              {latest.data && (
                <Link href={`/gallery?month=${latest.data.year_month}`} className="v2-link">
                  <span className="v2-pc">사진 </span>{latest.data.count}장 모두 보기
                </Link>
              )}
            </div>
            {latest.status === 'error' && <LoadError what="사진을" onRetry={latest.retry} />}
            {latest.status === 'loading' && <div className="v2-skeleton v2-photos-loading" aria-busy="true" />}
            {latest.data && <PhotoRows photos={latest.data.photos} pattern={[2, 3]} album={latest.data.album} />}
          </div>
        </section>
      )}

      <section id="join" className="v2-band v2-step" data-waiting={!(newsReady && photosReady) || undefined}>
        <div className="v2-in v2-join">
          <div>
            <h2>가입은 귓속말로</h2>
            <p>
              {settings.data?.join_method?.trim() || '게임에서 군단장이나 엘리트장교에게 귓속말을 보내 주세요.'}{' '}
              닉네임을 누르면 복사됩니다.
            </p>
            <Image src={castle} alt="성심당 나니아 서버 깃발이 걸린 성" />
          </div>
          <div>
            {contacts.status === 'error' && <LoadError what="문의받는 사람을" onRetry={contacts.retry} />}
            {contacts.status === 'loading' && <div className="v2-skeleton v2-contacts-loading" aria-busy="true" />}
            {contacts.data && <Contacts members={contacts.data} />}
          </div>
        </div>
      </section>
    </div>
  )
}

/** 헤더에 매달린 모집 간판. 모집 여부는 관리자 화면의 "모집 간판" 스위치, 아랫글은 "가입 조건"에서 온다. */
function Sign({ settings }: { settings: Load<SiteSettings> }) {
  const open = settings.data?.recruit_open === '1'
  const [title, defaultNote] =
    settings.status === 'error' ? ['가입 안내', '귓속말로 문의해 주세요']
      : open ? ['신입 모집 중', '갓 구운 길드원을 찾습니다']
        : ['모집 준비 중', '지금은 신입을 받지 않아요']

  return (
    <div className={`v2-sign${open ? ' is-open' : ''}${settings.status === 'loading' ? ' is-loading' : ''}`}>
      <svg aria-hidden="true" viewBox="0 0 268 52" preserveAspectRatio="none">
        <path d="M44 0V52M224 0V52" stroke="currentColor" strokeWidth="2" />
      </svg>
      <p>
        <strong>{title}</strong>
        <span>{settings.data?.join_conditions?.trim() || defaultNote}</span>
      </p>
    </div>
  )
}

function Posters({ events, ratios }: { events: Event[]; ratios: Record<string, number> }) {
  const ratioOf = (event: Event) => {
    const ratio = event.thumbnail_key ? ratios[event.thumbnail_key] : 1
    return Math.min(Math.max(ratio, 0.6), 1.9)
  }
  const total = events.reduce((sum, event) => sum + ratioOf(event), 0)

  return (
    <div className="v2-posters">
      {events.map((event) => (
        <Link key={event.id} href={`/event?id=${event.id}`} style={{ flex: `${ratioOf(event)} 1 0` }}>
          <span className="v2-poster" style={{ aspectRatio: ratioOf(event) }}>
            {event.thumbnail_key && (
              <Image src={getImageUrl(event.thumbnail_key)} alt={`${event.title.trim()} 포스터`} fill />
            )}
          </span>
          <strong>{event.title}</strong>
          <small>{eventStatus(event)}</small>
        </Link>
      ))}
      {total < 1.5 && <span aria-hidden="true" style={{ flex: `${1.5 - total} 1 0` }} />}
    </div>
  )
}

function eventStatus(event: Event): string {
  if (event.status !== 'active') return '종료'
  if (!event.end_date) return '진행 중'
  const [, month, day] = event.end_date.slice(0, 10).split('-').map(Number)
  return `진행 중, ${month}월 ${day}일까지`
}

function Notices({ notices }: { notices: Notice[] }) {
  // API가 고정 공지, 최신 공지 순서로 준다
  const [first, ...others] = notices
  return (
    <div className="v2-notices">
      {first ? (
        <Link href={`/notice?id=${first.id}`} className="is-first">
          {first.is_pinned === 1 && <em>고정 공지</em>}
          <strong>{first.title}</strong>
          <span>{htmlToText(first.content).replace(/\n/g, ' ').slice(0, 160)}</span>
          <small>{formatServerDate(first.created_at)}</small>
        </Link>
      ) : (
        <p className="v2-sub">아직 등록된 공지가 없어요.</p>
      )}
      {others.slice(0, 2).map((notice) => (
        <Link key={notice.id} href={`/notice?id=${notice.id}`}>
          <strong>{notice.title}</strong>
          <small>{formatServerDate(notice.created_at)}</small>
        </Link>
      ))}
      <p className="v2-more">
        <Link href="/notice" className="v2-link">공지 모두 보기</Link>
        <Link href="/event" className="v2-link">이벤트 모두 보기</Link>
      </p>
    </div>
  )
}

function Contacts({ members }: { members: Member[] }) {
  const [copied, setCopied] = useState<{ nickname: string; ok: boolean } | null>(null)

  async function copy(nickname: string) {
    setCopied({ nickname, ok: await copyText(nickname) })
  }

  return (
    <>
      <ul className="v2-contacts">
        {members.map(({ id, nickname, role, bio }) => (
          <li key={id}>
            <button type="button" onClick={() => copy(nickname)}>
              <span>
                <strong>{nickname}</strong>
                <small>{role}</small>
                <span>{firstPhrase(bio)}</span>
              </span>
              {copied?.nickname === nickname
                ? <b>{copied.ok ? '복사했어요' : '복사 실패'}</b>
                : <b><span className="v2-pc">닉네임 </span>복사</b>}
            </button>
          </li>
        ))}
      </ul>
      {/* 화면 낭독기에 읽어 주는 결과 */}
      <p className="v2-hidden" role="status">
        {copied && `${copied.nickname} 닉네임을 ${copied.ok ? '복사했어요' : '복사하지 못했어요'}`}
      </p>
    </>
  )
}

/** 멤버 소개의 첫 구절. 예) "성심당의 마법소녀, 묵직한 전곤을…" → "성심당의 마법소녀" */
function firstPhrase(bio: string | null): string {
  return bio ? htmlToText(bio).split(/[,.!?\n]/)[0].trim() : ''
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // 카카오톡 같은 앱 안 브라우저는 클립보드 API를 막아 두기도 한다
    const area = document.createElement('textarea')
    area.value = text
    area.style.cssText = 'position:fixed;top:0;opacity:0'
    document.body.append(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  }
}
