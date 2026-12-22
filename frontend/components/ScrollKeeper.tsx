'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useLayoutEffect } from 'react'

const WAIT_LIMIT = 2000

// 창에 하나뿐인 값이라 컴포넌트 밖에 둔다
const view = {
  url: '', // 지금 화면의 주소
  top: 0, // 지금 보는 자리
  tops: {} as Record<string, number>, // 주소마다 떠날 때 보던 자리
  backTo: '', // 뒤로 가기로 향하는 주소
}

if (typeof window !== 'undefined') {
  try { view.tops = JSON.parse(sessionStorage.getItem('tops') ?? '{}') } catch { /* 저장소를 막아 둔 브라우저 */ }

  window.addEventListener('scroll', () => { view.top = window.scrollY }, { passive: true })
  // Next는 이 신호를 받자마자 새 화면을 그린다. 그보다 먼저 알아야 하므로 이 파일이 읽힐 때 바로 등록한다.
  window.addEventListener('popstate', () => {
    view.tops[view.url] = view.top
    view.backTo = window.location.href
  })
  // 새로고침해도 이어지게 남긴다. layout.tsx의 스크립트가 화면을 그리기 전에 읽는다.
  window.addEventListener('pagehide', () => {
    view.tops[view.url] = view.top
    try { sessionStorage.setItem('tops', JSON.stringify(view.tops)) } catch { /* 위와 같다 */ }
  })
}

/** 내용이 실제로 끝나는 자리(화면 기준). 자리를 차지하지 않는 껍데기(display: contents)는 그 안을 잰다. */
function contentEnd(parent: Element): number {
  const ends = Array.from(parent.children, (child) =>
    child.getClientRects().length > 0 ? child.getBoundingClientRect().bottom : contentEnd(child),
  )
  return Math.max(0, ...ends)
}

/**
 * 내용을 불러오는 동안에는 페이지가 짧아 보던 자리(top)가 없다. 내용이 채워질 때까지, 길어도 2초 동안 본문 높이를 잡아 둔다.
 */
function holdHeight(top: number) {
  const main = document.querySelector('main')
  if (!main) return
  const limit = performance.now() + WAIT_LIMIT
  const release = () => { main.style.minHeight = '' }
  main.style.minHeight = `${top + window.innerHeight}px`

  let frame = requestAnimationFrame(function check() {
    // 놓아도 스크롤이 밀리지 않을 만큼 찼는지 본다. 100은 내용 아래의 여백이다.
    const blank = main.getBoundingClientRect().bottom - contentEnd(main)
    const spare = document.documentElement.scrollHeight - window.innerHeight - window.scrollY
    if (blank <= spare + 100) return release()
    if (performance.now() < limit) {
      frame = requestAnimationFrame(check)
      return
    }
    release()
    if (window.scrollY < top / 2) window.scrollTo(0, 0) // 자리가 없어졌으면 어중간하게 두지 않는다
  })
  return () => {
    cancelAnimationFrame(frame)
    release()
  }
}

/**
 * 주소가 바뀔 때 스크롤을 어디에 둘지 정한다.
 * - 링크로 옮기면 맨 위. Next는 새 페이지의 첫머리가 화면에 걸쳐 있으면 그대로 두어서, 어중간한 자리에서 시작했다가 튄다.
 * - 뒤로 가거나 새로고침하면 보던 자리. 브라우저도 돌려놓으려 하지만, 그 순간에는 페이지가 짧아 엉뚱한 곳에 멈춘다.
 */
export default function ScrollKeeper() {
  const pathname = usePathname()
  const url = `${pathname}?${useSearchParams()}`

  useLayoutEffect(() => {
    const before = view.url
    if (before === url) return
    view.url = url
    if (!before) { // 처음 들어왔다. 새로고침이면 스크립트가 이미 높이를 잡아 두었다.
      const root = document.documentElement
      const top = parseFloat(root.style.getPropertyValue('--hold'))
      if (!top) return
      const release = holdHeight(top)
      root.style.removeProperty('--hold')
      return release
    }

    const isBack = view.backTo === window.location.href
    view.backTo = ''
    if (isBack) {
      const top = view.tops[url] ?? 0
      const release = holdHeight(top)
      window.scrollTo(0, top)
      return release
    }

    view.tops[before] = view.top
    if (window.location.hash) return // '/#join' 같은 주소는 Next가 그 자리로 보낸다
    // 신버전 갤러리에서 달을 고를 때는 달 목록이 그 자리에 있어야 한다
    const months = before.startsWith(`${pathname}?`) ? document.querySelector('.v2-months') : null
    if (!months || months.getBoundingClientRect().bottom < 0) window.scrollTo(0, 0)
  }, [pathname, url])

  return null
}
